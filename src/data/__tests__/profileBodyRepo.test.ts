import { bodyMeasurements } from '@/data/schema';
import { bodyRepo, EmptyMeasurementError } from '@/data/repositories/bodyRepo';
import { profileRepo } from '@/data/repositories/profileRepo';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import { createTestDb } from '@/test/createTestDb';

const t0 = new Date(2026, 10, 1, 10);
const t1 = new Date(2026, 10, 2, 10);

describe('profileRepo', () => {
  test('get returns null before onboarding', () => {
    expect(profileRepo.get(createTestDb())).toBeNull();
  });

  test('upsert creates once, then updates the same row', () => {
    const db = createTestDb();
    const created = profileRepo.upsert(db, { name: 'Ala', heightCm: 170, sex: 'female' }, t0);
    expect(created).toMatchObject({ name: 'Ala', heightCm: 170, createdAt: t0, updatedAt: t0 });

    const updated = profileRepo.upsert(db, { name: 'Ala K.', heightCm: 171, goal: 'strength' }, t1);
    expect(updated.id).toBe(created.id);
    expect(updated).toMatchObject({
      name: 'Ala K.',
      heightCm: 171,
      goal: 'strength',
      sex: 'female', // not in patch → kept
      createdAt: t0,
      updatedAt: t1,
    });
    expect(profileRepo.get(db)?.name).toBe('Ala K.');
  });
});

describe('profileRepo.completeOnboarding', () => {
  test('saves profile, today measurement and unit together', () => {
    const db = createTestDb();
    const now = new Date(2026, 10, 28, 23, 30); // late evening: date key must stay local
    profileRepo.completeOnboarding(
      db,
      { profile: { name: 'Jan', heightCm: 180 }, weightKg: 82.5, weightUnit: 'lb' },
      now,
    );
    expect(profileRepo.get(db)?.name).toBe('Jan');
    expect(bodyRepo.getByDate(db, '2026-11-28')?.weightKg).toBe(82.5);
    expect(settingsRepo.get(db, 'weightUnit', 'kg')).toBe('lb');
  });

  test('rolls back everything when a step fails', () => {
    const db = createTestDb();
    expect(() =>
      profileRepo.completeOnboarding(
        db,
        // NaN weight → SQLite stores NULL → measurement guard throws inside the transaction
        { profile: { name: 'Jan', heightCm: 180 }, weightKg: Number.NaN, weightUnit: 'kg' },
        new Date(2026, 10, 28),
      ),
    ).toThrow();
    expect(profileRepo.get(db)).toBeNull();
  });
});

describe('bodyRepo', () => {
  test('upsert on the same date updates instead of duplicating', () => {
    const db = createTestDb();
    const a = bodyRepo.upsertMeasurement(db, { date: '2026-11-28', weightKg: 82 }, t0);
    const b = bodyRepo.upsertMeasurement(
      db,
      { date: '2026-11-28', weightKg: 81.5, waistCm: 85 },
      t1,
    );
    expect(b.id).toBe(a.id);
    expect(b).toMatchObject({ weightKg: 81.5, waistCm: 85, createdAt: t0 });
    expect(db.select().from(bodyMeasurements).all()).toHaveLength(1);
  });

  test('upsert replaces values: omitted fields are cleared', () => {
    const db = createTestDb();
    bodyRepo.upsertMeasurement(db, { date: '2026-11-28', weightKg: 82, waistCm: 85, note: 'x' });
    const b = bodyRepo.upsertMeasurement(db, { date: '2026-11-28', waistCm: 84 });
    expect(b).toMatchObject({ weightKg: null, waistCm: 84, note: null });
  });

  test('rejects an entry with no values and a malformed date', () => {
    const db = createTestDb();
    expect(() => bodyRepo.upsertMeasurement(db, { date: '2026-11-28', note: 'hi' })).toThrow(
      EmptyMeasurementError,
    );
    expect(() => bodyRepo.upsertMeasurement(db, { date: '28.11.2026', weightKg: 80 })).toThrow();
    expect(db.select().from(bodyMeasurements).all()).toHaveLength(0);
  });

  test('listRange is inclusive and sorted; latest is the newest date', () => {
    const db = createTestDb();
    for (const [date, w] of [
      ['2026-11-15', 83],
      ['2026-11-01', 85],
      ['2026-11-28', 81],
      ['2026-10-31', 86],
    ] as const) {
      bodyRepo.upsertMeasurement(db, { date, weightKg: w });
    }
    expect(bodyRepo.listRange(db, '2026-11-01', '2026-11-28').map((m) => m.date)).toEqual([
      '2026-11-01',
      '2026-11-15',
      '2026-11-28',
    ]);
    expect(bodyRepo.latest(db)?.date).toBe('2026-11-28');
    expect(bodyRepo.getByDate(db, '2026-11-15')?.weightKg).toBe(83);
    expect(bodyRepo.getByDate(db, '2026-11-16')).toBeNull();
  });

  test('latestWeight skips newer entries without weight; listAll is newest first', () => {
    const db = createTestDb();
    bodyRepo.upsertMeasurement(db, { date: '2026-11-20', weightKg: 82 });
    bodyRepo.upsertMeasurement(db, { date: '2026-11-28', waistCm: 84 });
    expect(bodyRepo.latest(db)?.date).toBe('2026-11-28');
    expect(bodyRepo.latestWeight(db)?.date).toBe('2026-11-20');
    expect(bodyRepo.listAll(db).map((m) => m.date)).toEqual(['2026-11-28', '2026-11-20']);
  });

  test('NaN values count as empty', () => {
    const db = createTestDb();
    expect(() =>
      bodyRepo.upsertMeasurement(db, { date: '2026-11-28', weightKg: Number.NaN }),
    ).toThrow(EmptyMeasurementError);
  });

  test('delete removes the entry', () => {
    const db = createTestDb();
    const m = bodyRepo.upsertMeasurement(db, { date: '2026-11-28', weightKg: 82 });
    bodyRepo.delete(db, m.id);
    expect(bodyRepo.latest(db)).toBeNull();
  });
});
