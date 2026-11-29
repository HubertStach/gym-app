import { screen } from '@testing-library/react-native';

import Index from '@/app/(tabs)/index';
import { pl } from '@/i18n/pl';
import { renderWithSafeArea } from '@/test/render';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

test('home ("Dziś") screen renders', async () => {
  await renderWithSafeArea(<Index />);
  expect(await screen.findByText(pl.today.todayCard)).toBeTruthy();
});
