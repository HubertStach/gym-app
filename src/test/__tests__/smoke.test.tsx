import { render, screen } from '@testing-library/react-native';

import Index from '@/app/(tabs)/index';
import { pl } from '@/i18n/pl';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

test('home ("Dziś") screen renders', async () => {
  await render(<Index />);
  expect(await screen.findByText(pl.today.startHeader)).toBeTruthy();
});
