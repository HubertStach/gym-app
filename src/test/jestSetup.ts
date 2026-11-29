// jest-expo automocks expo-crypto (randomUUID → undefined); use Node's real UUID v4.
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual<typeof import('node:crypto')>('node:crypto').randomUUID(),
}));

// Data-hook tests run the real useLiveQuery over better-sqlite3 (mock '@/data/db' with createTestDb()).
// shortcut: change notifications never fire here, so hooks see data as of mount — re-render to re-read.
jest.mock('expo-sqlite', () => ({
  addDatabaseChangeListener: () => ({ remove: () => {} }),
}));

// Native notifications are unavailable in Jest; tests assert on these mocks.
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  getAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve([])),
  AndroidImportance: { HIGH: 4, DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

// Native lock-screen notification module: modules/workout-live/__mocks__ in every test.
jest.mock('@modules/workout-live');
