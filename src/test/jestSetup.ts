// jest-expo automocks expo-crypto (randomUUID → undefined); use Node's real UUID v4.
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual<typeof import('node:crypto')>('node:crypto').randomUUID(),
}));
