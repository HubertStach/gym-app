import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { db } from '@/data/db';
import { bodyRepo } from '@/data/repositories/bodyRepo';
import { profileRepo } from '@/data/repositories/profileRepo';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import { toDateKey } from '@/domain/dates';
import { pl } from '@/i18n/pl';

import { Onboarding } from '../Onboarding';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));

const e = pl.profile.errors;

test('invalid data blocks "Dalej"; a full pass saves profile, weight and unit', async () => {
  await render(<Onboarding />);

  // Step 1: empty name blocks.
  await fireEvent.press(screen.getByTestId('onboarding-next'));
  expect(await screen.findByText(e.nameRequired)).toBeTruthy();
  expect(screen.getByText(pl.onboarding.stepOf(1, 3))).toBeTruthy();

  await fireEvent.changeText(screen.getByTestId('onboarding-name'), 'Ala');
  await fireEvent.press(screen.getByTestId('onboarding-next'));
  expect(await screen.findByText(pl.onboarding.stepOf(2, 3))).toBeTruthy();

  // Step 2: out-of-range height blocks, decimal comma accepted for weight.
  await fireEvent.changeText(screen.getByTestId('onboarding-height'), '99');
  await fireEvent.changeText(screen.getByTestId('onboarding-weight'), '62,5');
  await fireEvent.press(screen.getByTestId('onboarding-next'));
  expect(await screen.findByText(e.heightRange)).toBeTruthy();
  expect(screen.getByText(pl.onboarding.stepOf(2, 3))).toBeTruthy();

  await fireEvent.changeText(screen.getByTestId('onboarding-height'), '170');
  await fireEvent.press(screen.getByTestId('onboarding-next'));
  expect(await screen.findByText(pl.onboarding.stepOf(3, 3))).toBeTruthy();

  // Step 3: pick lb and finish.
  await fireEvent.press(screen.getByText(pl.profile.unitOptions.lb));
  await fireEvent.press(screen.getByTestId('onboarding-finish'));

  await waitFor(() => expect(profileRepo.get(db)?.name).toBe('Ala'));
  expect(profileRepo.get(db)?.heightCm).toBe(170);
  expect(bodyRepo.getByDate(db, toDateKey(new Date()))?.weightKg).toBe(62.5);
  expect(settingsRepo.get(db, 'weightUnit', 'kg')).toBe('lb');
});
