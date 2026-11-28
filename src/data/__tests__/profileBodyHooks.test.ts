import { renderHook, waitFor } from '@testing-library/react-native';

import { db } from '@/data/db';
import { useLatestMeasurement, useMeasurements } from '@/data/hooks/useMeasurements';
import { useProfile } from '@/data/hooks/useProfile';
import { bodyRepo } from '@/data/repositories/bodyRepo';
import { profileRepo } from '@/data/repositories/profileRepo';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));

test('useProfile: loading, then null without a profile', async () => {
  const { result } = await renderHook(() => useProfile());
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.data).toBeNull();
});

test('useProfile / measurement hooks return stored rows', async () => {
  profileRepo.upsert(db, { name: 'Ola', heightCm: 165 });
  bodyRepo.upsertMeasurement(db, { date: '2026-11-01', weightKg: 60 });
  bodyRepo.upsertMeasurement(db, { date: '2026-11-20', weightKg: 59 });

  const profile = await renderHook(() => useProfile());
  const latest = await renderHook(() => useLatestMeasurement());
  const range = await renderHook(() => useMeasurements({ from: '2026-11-01', to: '2026-11-30' }));

  await waitFor(() => expect(profile.result.current.data?.name).toBe('Ola'));
  await waitFor(() => expect(latest.result.current.data?.weightKg).toBe(59));
  await waitFor(() => expect(range.result.current.data).toHaveLength(2));
});
