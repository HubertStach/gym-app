import { appSettings } from '@/data/schema';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import { createTestDb } from '@/test/createTestDb';

test('get returns fallback when missing', () => {
  const db = createTestDb();
  expect(settingsRepo.get(db, 'weightUnit', 'kg')).toBe('kg');
  expect(settingsRepo.get(db, 'defaultRestSec', 90)).toBe(90);
});

test('set then get round-trips typed values', () => {
  const db = createTestDb();
  settingsRepo.set(db, 'weightUnit', 'lb');
  settingsRepo.set(db, 'defaultRestSec', 150);
  settingsRepo.set(db, 'weekStartsOn', 7);
  settingsRepo.set(db, 'theme', 'dark');
  expect(settingsRepo.get(db, 'weightUnit', 'kg')).toBe('lb');
  expect(settingsRepo.get(db, 'defaultRestSec', 90)).toBe(150);
  expect(settingsRepo.get(db, 'weekStartsOn', 1)).toBe(7);
  expect(settingsRepo.get(db, 'theme', 'system')).toBe('dark');
});

test('set overwrites without duplicating', () => {
  const db = createTestDb();
  settingsRepo.set(db, 'defaultRestSec', 60);
  settingsRepo.set(db, 'defaultRestSec', 120);
  expect(settingsRepo.get(db, 'defaultRestSec', 90)).toBe(120);
  const rows = db.select().from(appSettings).all();
  expect(rows.filter((r) => r.key === 'defaultRestSec')).toHaveLength(1);
});

test('corrupt JSON falls back instead of throwing', () => {
  const db = createTestDb();
  db.insert(appSettings).values({ key: 'theme', value: '{not json' }).run();
  expect(settingsRepo.get(db, 'theme', 'system')).toBe('system');
});

test('seed version is readable through the repo', () => {
  const db = createTestDb();
  expect(settingsRepo.get(db, 'seedVersion', 0)).toBeGreaterThanOrEqual(1);
});
