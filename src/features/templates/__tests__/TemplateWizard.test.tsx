import { fireEvent, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { scheduleRepo } from '@/data/repositories/scheduleRepo';
import { exercises, scheduleRules, workoutPlans } from '@/data/schema';
import { pl } from '@/i18n/pl';
import { renderWithSafeArea } from '@/test/render';

import { TemplateWizard } from '../TemplateWizard';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));

const t = pl.templates;
const items = () => screen.queryAllByTestId('template-preview-item').map((n) => n.props.children);

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 12), doNotFake: ['setTimeout', 'clearTimeout'] }); // Wed
  db.delete(scheduleRules).run();
  db.delete(workoutPlans).run();
  db.update(exercises).set({ isArchived: false }).run();
});
afterEach(() => jest.useRealTimers());

test('nothing is configurable until a program is picked', async () => {
  await renderWithSafeArea(<TemplateWizard />);
  expect(screen.getByTestId('template-fbw')).toBeTruthy();
  expect(screen.getByTestId('template-upper_lower')).toBeTruthy();
  expect(screen.getByTestId('template-ppl')).toBeTruthy();
  expect(screen.queryByTestId('template-create')).toBeNull();
});

test('picking PPL: default Mon/Wed/Fri and a preview of the 6 nearest workouts in rotation', async () => {
  await renderWithSafeArea(<TemplateWizard />);
  await fireEvent.press(screen.getByTestId('template-ppl'));
  expect(items()).toEqual([
    expect.stringContaining('Push'), // Wed 2.12 (start = today)
    expect.stringContaining('Pull'), // Fri 4.12
    expect.stringContaining('Legs'), // Mon 7.12
    expect.stringContaining('Push'),
    expect.stringContaining('Pull'),
    expect.stringContaining('Legs'),
  ]);
  expect(items()).toHaveLength(6);
});

test('changing the days and the start date updates the preview', async () => {
  await renderWithSafeArea(<TemplateWizard />);
  await fireEvent.press(screen.getByTestId('template-fbw'));
  await fireEvent.press(screen.getByTestId('template-day-1')); // drop Monday
  await fireEvent.press(screen.getByTestId('template-day-2')); // add Tuesday
  // Wed 2.12 FBW A, Fri 4.12 FBW B, Tue 8.12 FBW A …
  expect(items()[0]).toContain('FBW A');
  expect(items()[2]).toContain('FBW A');
  await fireEvent.changeText(screen.getByTestId('template-start'), '14.12.2026');
  expect(items()[0]).toContain('FBW A'); // the first training day after the start date
  expect(items()[0]).toContain('15'); // Tuesday 15.12: first training day on or after the start
  await fireEvent.changeText(screen.getByTestId('template-start'), 'nonsense');
  expect(items()).toHaveLength(0);
});

test('create: plans + rotation rule are saved and the wizard closes', async () => {
  await renderWithSafeArea(<TemplateWizard />);
  await fireEvent.press(screen.getByTestId('template-ppl'));
  await fireEvent.press(screen.getByTestId('template-create'));
  expect(planRepo.list(db).map((p) => p.name)).toEqual(['Push', 'Pull', 'Legs']);
  const [rule] = scheduleRepo.listRules(db);
  expect(rule).toMatchObject({ kind: 'rotation', weekdays: [1, 3, 5], startDate: '2026-12-02' });
  expect(router.back).toHaveBeenCalled();
  expect(Alert.alert).not.toHaveBeenCalled();
});

test('an invalid start date blocks creation with a message', async () => {
  await renderWithSafeArea(<TemplateWizard />);
  await fireEvent.press(screen.getByTestId('template-ppl'));
  await fireEvent.changeText(screen.getByTestId('template-start'), '31.02.2026');
  await fireEvent.press(screen.getByTestId('template-create'));
  expect(screen.getByTestId('template-error')).toHaveTextContent(t.invalidDate);
  expect(planRepo.list(db)).toHaveLength(0);
  expect(router.back).not.toHaveBeenCalled();
});

test('no training day selected → the repository error is shown, nothing is created', async () => {
  await renderWithSafeArea(<TemplateWizard />);
  await fireEvent.press(screen.getByTestId('template-fbw'));
  for (const d of [1, 3, 5]) await fireEvent.press(screen.getByTestId(`template-day-${d}`));
  await fireEvent.press(screen.getByTestId('template-create'));
  expect(screen.getByTestId('template-error')).toBeTruthy();
  expect(planRepo.list(db)).toHaveLength(0);
});

test('hidden exercises are reported after creating', async () => {
  db.update(exercises).set({ isArchived: true }).where(eq(exercises.seedKey, 'plank')).run();
  await renderWithSafeArea(<TemplateWizard />);
  await fireEvent.press(screen.getByTestId('template-fbw'));
  await fireEvent.press(screen.getByTestId('template-create'));
  expect(Alert.alert).toHaveBeenCalledWith(t.skippedTitle, t.skippedMessage('plank'));
  expect(router.back).toHaveBeenCalled();
});
