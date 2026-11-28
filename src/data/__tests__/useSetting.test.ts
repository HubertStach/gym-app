import { renderHook, waitFor } from '@testing-library/react-native';

import { db } from '@/data/db';
import { useSetting } from '@/data/hooks/useSetting';
import { settingsRepo } from '@/data/repositories/settingsRepo';

// Real useLiveQuery over an in-memory better-sqlite3 DB instead of expo-sqlite.
jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));

test('returns fallback when the setting is missing', async () => {
  const { result } = await renderHook(() => useSetting('defaultRestSec', 90));
  expect(result.current).toBe(90);
});

test('returns the stored value', async () => {
  settingsRepo.set(db, 'weightUnit', 'lb');
  const { result } = await renderHook(() => useSetting('weightUnit', 'kg'));
  await waitFor(() => expect(result.current).toBe('lb'));
});
