// jest-expo automocks expo-crypto (randomUUID → undefined); use Node's real UUID v4.
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual<typeof import('node:crypto')>('node:crypto').randomUUID(),
}));

// Data-hook tests run the real useLiveQuery over better-sqlite3 (mock '@/data/db' with createTestDb()).
// shortcut: change notifications never fire here, so hooks see data as of mount — re-render to re-read.
jest.mock('expo-sqlite', () => ({
  addDatabaseChangeListener: () => ({ remove: () => {} }),
}));
