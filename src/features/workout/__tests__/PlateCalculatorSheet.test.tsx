import { fireEvent, screen } from '@testing-library/react-native';

import { db } from '@/data/db';
import { DEFAULT_PLATES, settingsRepo } from '@/data/repositories/settingsRepo';
import { pl } from '@/i18n/pl';
import { renderWithSafeArea } from '@/test/render';

import { PlateCalculatorSheet } from '../PlateCalculatorSheet';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));

const t = pl.workout.plates;
const open = (initialKg: number | null) =>
  renderWithSafeArea(<PlateCalculatorSheet visible initialKg={initialKg} onClose={() => {}} />);

beforeEach(() => {
  settingsRepo.set(db, 'weightUnit', 'kg');
  settingsRepo.set(db, 'barWeightKg', 20);
  settingsRepo.set(db, 'plateInventory', [...DEFAULT_PLATES]);
});

test('100 kg → "Na stronę: 25 + 15 = 40 kg" and the drawing lists the plates', async () => {
  await open(100);
  expect(screen.getByTestId('plates-summary')).toHaveTextContent(t.perSide('25 + 15', '40 kg'));
  // hidden from screen readers (the summary says it all)
  expect(screen.getByTestId('plates-drawing', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryByTestId('plates-remainder')).toBeNull();
});

test('editing the target recalculates; the bar alone; below the bar', async () => {
  await open(100);
  await fireEvent.changeText(screen.getByTestId('plates-target'), '62,5');
  expect(screen.getByTestId('plates-summary')).toHaveTextContent(
    t.perSide('20 + 1,25', '21,25 kg'),
  );
  await fireEvent.changeText(screen.getByTestId('plates-target'), '20');
  expect(screen.getByTestId('plates-summary')).toHaveTextContent(t.barOnly);
  await fireEvent.changeText(screen.getByTestId('plates-target'), '15');
  expect(screen.getByTestId('plates-below-bar')).toHaveTextContent(t.belowBar('20 kg'));
});

test('not exactly loadable → the closest weight is shown', async () => {
  await open(61);
  expect(screen.getByTestId('plates-remainder')).toHaveTextContent(t.closest('60 kg'));
});

test('uses the plates and bar from settings; empty target asks for a weight', async () => {
  settingsRepo.set(db, 'barWeightKg', 15);
  settingsRepo.set(db, 'plateInventory', [{ weightKg: 10, pairs: 1 }]);
  await open(35);
  expect(screen.getByTestId('plates-summary')).toHaveTextContent(t.perSide('10', '10 kg'));
  await fireEvent.changeText(screen.getByTestId('plates-target'), '');
  expect(screen.getByText(t.enterTarget)).toBeTruthy();
});

test('pounds: target in lb, bar and plates shown in lb', async () => {
  settingsRepo.set(db, 'weightUnit', 'lb');
  await open(100); // 100 kg = 220,46 lb
  expect(screen.getByTestId('plates-summary')).toHaveTextContent(
    'Na stronę: 55,12 + 33,07 = 88,18 lb',
  );
});
