import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { db } from '@/data/db';
import { bodyRepo } from '@/data/repositories/bodyRepo';
import { bodyMeasurements } from '@/data/schema';
import { formatDisplayDate, toDateKey } from '@/domain/dates';
import { pl } from '@/i18n/pl';

import { MeasurementEdit } from '../MeasurementEdit';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));

const today = toDateKey(new Date());

beforeEach(() => {
  db.delete(bodyMeasurements).run();
  jest.clearAllMocks();
});

test('empty form shows the "at least one value" error and saves nothing', async () => {
  await render(<MeasurementEdit />);
  await fireEvent.press(screen.getByTestId('measurement-save'));
  expect(await screen.findByText(pl.body.errors.atLeastOne)).toBeTruthy();
  expect(bodyRepo.listAll(db)).toHaveLength(0);
});

test('new entry defaults to today and saves comma decimals', async () => {
  await render(<MeasurementEdit />);
  expect(screen.getByTestId('measurement-date').props.value).toBe(formatDisplayDate(today));
  await fireEvent.changeText(screen.getByTestId('measurement-weightKg'), '81,4');
  await fireEvent.changeText(screen.getByTestId('measurement-waistCm'), '84');
  await fireEvent.press(screen.getByTestId('measurement-save'));
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  expect(bodyRepo.getByDate(db, today)).toMatchObject({ weightKg: 81.4, waistCm: 84 });
});

test('editing an existing date loads its values, locks the date and updates in place', async () => {
  bodyRepo.upsertMeasurement(db, { date: '2026-11-01', weightKg: 85, armCm: 38 });
  await render(<MeasurementEdit date="2026-11-01" />);
  const weight = await screen.findByTestId('measurement-weightKg');
  expect(weight.props.value).toBe('85');
  expect(screen.getByTestId('measurement-date').props.editable).toBe(false);

  await fireEvent.changeText(weight, '84,5');
  await fireEvent.changeText(screen.getByTestId('measurement-armCm'), '');
  await fireEvent.press(screen.getByTestId('measurement-save'));
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  expect(bodyRepo.listAll(db)).toHaveLength(1);
  expect(bodyRepo.getByDate(db, '2026-11-01')).toMatchObject({ weightKg: 84.5, armCm: null });
});

test('new entry on a day that already has one asks before replacing', async () => {
  bodyRepo.upsertMeasurement(db, { date: today, weightKg: 90 });
  const alert = jest.spyOn(Alert, 'alert');
  await render(<MeasurementEdit />);
  await fireEvent.changeText(screen.getByTestId('measurement-weightKg'), '80');
  await fireEvent.press(screen.getByTestId('measurement-save'));

  await waitFor(() => expect(alert).toHaveBeenCalled());
  expect(bodyRepo.getByDate(db, today)?.weightKg).toBe(90); // nothing written yet
  const confirm = alert.mock.calls[0]![2]!.find((b) => b.text === pl.body.replace)!;
  confirm.onPress!();
  expect(bodyRepo.getByDate(db, today)?.weightKg).toBe(80);
});

test('delete removes an existing entry after confirmation', async () => {
  bodyRepo.upsertMeasurement(db, { date: '2026-11-01', weightKg: 85 });
  const alert = jest.spyOn(Alert, 'alert');
  await render(<MeasurementEdit date="2026-11-01" />);
  await fireEvent.press(await screen.findByTestId('measurement-delete'));
  alert.mock.calls[0]![2]!.find((b) => b.text === pl.common.delete)!.onPress!();
  expect(bodyRepo.listAll(db)).toHaveLength(0);
  expect(router.back).toHaveBeenCalled();
});
