import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { db } from '@/data/db';
import { backupService } from '@/data/backup/backupService';
import { planRepo } from '@/data/repositories/planRepo';
import { workoutPlans } from '@/data/schema';
import { pl } from '@/i18n/pl';

import { pickJsonText, shareJsonFile } from '../backupFiles';
import { BackupSection } from '../BackupSection';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('../backupFiles', () => ({
  shareJsonFile: jest.fn(() => Promise.resolve(true)),
  pickJsonText: jest.fn(),
}));

const t = pl.settings;
const plans = () => planRepo.list(db, { includeArchived: true }).map((p) => p.name);
const lastAlert = () => jest.mocked(Alert.alert).mock.lastCall!;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  db.delete(workoutPlans).run();
});

test('export shares a dated JSON file with all data', async () => {
  planRepo.create(db, { name: 'Push', color: '#EF4444' });
  await render(<BackupSection />);
  await fireEvent.press(screen.getByTestId('backup-export'));
  const [name, content] = jest.mocked(shareJsonFile).mock.lastCall!;
  expect(name).toMatch(/^gymapp-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const parsed = backupService.parseBackup(content);
  expect(parsed.data.workout_plans!.map((p) => p.name)).toEqual(['Push']);
});

test('broken file: message, data untouched', async () => {
  planRepo.create(db, { name: 'Push', color: '#EF4444' });
  jest.mocked(pickJsonText).mockResolvedValue('{"app":"gymapp"');
  await render(<BackupSection />);
  await fireEvent.press(screen.getByTestId('backup-import'));
  expect(Alert.alert).toHaveBeenLastCalledWith(t.importInvalid);
  expect(plans()).toEqual(['Push']);
});

test('valid file: confirm, then all data is replaced', async () => {
  planRepo.create(db, { name: 'Stary', color: '#EF4444' });
  const backup = backupService.exportAll(db, new Date(2026, 10, 20, 12));
  db.delete(workoutPlans).run();
  planRepo.create(db, { name: 'Nowy', color: '#EF4444' });
  jest.mocked(pickJsonText).mockResolvedValue(JSON.stringify(backup));

  await render(<BackupSection />);
  await fireEvent.press(screen.getByTestId('backup-import'));
  expect(lastAlert()[0]).toBe(t.importTitle);
  expect(lastAlert()[1]).toBe(t.importMessage('20.11.2026'));
  expect(plans()).toEqual(['Nowy']); // not before confirming
  const buttons = lastAlert()[2] as AlertButton[];
  await act(() => buttons.find((b) => b.text === t.importConfirm)!.onPress!());
  expect(plans()).toEqual(['Stary']);
  expect(Alert.alert).toHaveBeenLastCalledWith(t.importDone);
});

test('cancelled picker does nothing', async () => {
  jest.mocked(pickJsonText).mockResolvedValue(null);
  await render(<BackupSection />);
  await fireEvent.press(screen.getByTestId('backup-import'));
  expect(Alert.alert).not.toHaveBeenCalled();
});
