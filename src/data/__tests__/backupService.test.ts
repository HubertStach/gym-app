import { eq } from 'drizzle-orm';

import { BackupInvalidError, backupService, type BackupFile } from '@/data/backup/backupService';
import { bodyRepo } from '@/data/repositories/bodyRepo';
import { planRepo } from '@/data/repositories/planRepo';
import { profileRepo } from '@/data/repositories/profileRepo';
import { scheduleRepo } from '@/data/repositories/scheduleRepo';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import { exercises, workoutSessions } from '@/data/schema';
import type { AppDb } from '@/data/types';
import { createTestDb } from '@/test/createTestDb';
import { seedHistory } from '@/test/factories';

const now = new Date(2026, 10, 29, 12);

function fullDb(): AppDb {
  const db = createTestDb();
  profileRepo.upsert(db, {
    name: 'Hubert',
    sex: 'male',
    birthDate: '1993-01-01',
    heightCm: 180,
    goal: 'strength',
  });
  settingsRepo.set(db, 'defaultRestSec', 90);
  bodyRepo.upsertMeasurement(db, { date: '2026-11-01', weightKg: 82.5, waistCm: 85 });
  const bench = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!;
  const planId = planRepo.create(db, { name: 'Push', color: '#EF4444', description: 'opis' });
  planRepo.addExercises(db, planId, [bench.id]);
  scheduleRepo.createRule(db, {
    kind: 'rotation',
    planIds: [planId, planId],
    weekdays: [1, 4],
    startDate: '2026-11-30',
    endDate: null,
    isActive: true,
  });
  seedHistory(db, { count: 5, startDate: '2026-11-01' });
  return db;
}

test('AC: round trip — export → empty DB → import → identical data', () => {
  const source = fullDb();
  const backup = backupService.exportAll(source, now);
  expect(backup).toMatchObject({ app: 'gymapp', schemaVersion: 2 });
  expect(backup.data.set_entries).toHaveLength(5 * 5 * 4);

  // through JSON text, as on the device
  const target = createTestDb({ seed: false });
  backupService.importAll(target, backupService.parseBackup(JSON.stringify(backup)));
  expect(backupService.exportAll(target, now)).toEqual(backup);

  // typed reads work after import (timestamps, booleans, JSON columns)
  expect(profileRepo.get(target)!.name).toBe('Hubert');
  expect(scheduleRepo.listRules(target)[0]!.weekdays).toEqual([1, 4]);
  expect(target.select().from(workoutSessions).all()[0]!.startedAt).toBeInstanceOf(Date);
});

test('import replaces existing data', () => {
  const backup = backupService.exportAll(createTestDb(), now); // seed only, no sessions
  const target = fullDb();
  backupService.importAll(target, backup);
  expect(target.select().from(workoutSessions).all()).toEqual([]);
  expect(profileRepo.get(target)).toBeNull();
});

describe('AC: a broken file gives an error and leaves the DB intact', () => {
  const valid = () => backupService.exportAll(fullDb(), now);
  const expectRejected = (db: AppDb, run: () => void) => {
    const before = backupService.exportAll(db, now);
    expect(run).toThrow(BackupInvalidError);
    expect(backupService.exportAll(db, now)).toEqual(before);
  };

  test.each([
    ['not JSON', '{oops'],
    ['other app', JSON.stringify({ app: 'other', schemaVersion: 2, exportedAt: 'x', data: {} })],
    [
      'bad cell',
      JSON.stringify({
        app: 'gymapp',
        schemaVersion: 2,
        exportedAt: 'x',
        data: { user_profile: [{ name: {} }] },
      }),
    ],
  ])('%s', (_, text) => {
    const db = fullDb();
    expectRejected(db, () => backupService.importAll(db, backupService.parseBackup(text)));
  });

  test('unknown table / column / schema version', () => {
    const db = fullDb();
    const b = valid();
    const mutate = (fn: (x: BackupFile) => void) => {
      const copy = structuredClone(b);
      fn(copy);
      return copy;
    };
    expectRejected(db, () =>
      backupService.importAll(
        db,
        mutate((x) => (x.data.hacks = [])),
      ),
    );
    expectRejected(db, () =>
      backupService.importAll(
        db,
        mutate((x) => (x.data.user_profile![0]!.evil = 1)),
      ),
    );
    expectRejected(db, () =>
      backupService.importAll(
        db,
        mutate((x) => (x.schemaVersion = 99)),
      ),
    );
  });

  test('FK violation mid-import rolls back everything', () => {
    const db = fullDb();
    const broken = structuredClone(valid());
    broken.data.set_entries![0]!.session_exercise_id = 'missing';
    expectRejected(db, () => backupService.importAll(db, broken));
  });
});

test('file name', () => {
  expect(backupService.backupFileName('2026-11-29')).toBe('gymapp-backup-2026-11-29.json');
});

test('deleteAll wipes user data and restores the catalog', () => {
  const db = fullDb();
  backupService.deleteAll(db, now);
  const fresh = backupService.exportAll(createTestDb(), now).data;
  const after = backupService.exportAll(db, now).data;
  expect(after.workout_sessions).toEqual([]);
  expect(after.user_profile).toEqual([]);
  expect(after.exercises!.length).toBe(fresh.exercises!.length);
  expect(after.muscle_groups!.length).toBe(fresh.muscle_groups!.length);
});
