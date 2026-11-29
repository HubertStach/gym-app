import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert, type AlertButton } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { scheduleRepo } from '@/data/repositories/scheduleRepo';
import { scheduleRules, workoutPlans } from '@/data/schema';
import { pl } from '@/i18n/pl';

import { RuleEdit } from '../RuleEdit';
import { RuleList } from '../RuleList';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));

const t = pl.schedule;
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
let ids: Record<'A' | 'B' | 'C', string>;

beforeEach(() => {
  jest.clearAllMocks();
  // only Date is faked: "today" = Monday 30.11.2026
  jest.useFakeTimers({
    now: new Date(2026, 10, 30, 12),
    doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'],
  });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  db.delete(scheduleRules).run();
  db.delete(workoutPlans).run();
  ids = {
    A: planRepo.create(db, { name: 'A', color: '#EF4444' }),
    B: planRepo.create(db, { name: 'B', color: '#3B82F6' }),
    C: planRepo.create(db, { name: 'C', color: '#22C55E' }),
  };
});
afterEach(() => jest.useRealTimers());

const previewTexts = () =>
  screen.queryAllByTestId('rule-preview-item').map((n) => String(n.props.children));

test('AC: rotation A/B/C on Mon/Wed/Fri shows the right preview and saves', async () => {
  await render(<RuleEdit />);
  await fireEvent.press(await screen.findByTestId('rule-kind-rotation'));
  for (const p of ['A', 'B', 'C']) await fireEvent.press(screen.getByTestId(`rule-plan-${p}`));
  for (const d of [1, 3, 5]) await fireEvent.press(screen.getByTestId(`rule-day-${d}`));

  expect(previewTexts()).toEqual([
    'poniedziałek, 30 listopada — A',
    'środa, 2 grudnia — B',
    'piątek, 4 grudnia — C',
    'poniedziałek, 7 grudnia — A',
    'środa, 9 grudnia — B',
    'piątek, 11 grudnia — C',
  ]);

  await fireEvent.press(screen.getByLabelText(t.moveUp('B'))); // B, A, C
  expect(previewTexts()[0]).toBe('poniedziałek, 30 listopada — B');

  await fireEvent.press(screen.getByTestId('rule-save'));
  expect(scheduleRepo.listRules(db)).toMatchObject([
    {
      kind: 'rotation',
      planIds: [ids.B, ids.A, ids.C],
      weekdays: [1, 3, 5],
      startDate: '2026-11-30',
      endDate: null,
      isActive: true,
    },
  ]);
  expect(router.back).toHaveBeenCalled();
});

test('validation errors in Polish; nothing saved', async () => {
  await render(<RuleEdit />);
  await fireEvent.press(await screen.findByTestId('rule-kind-rotation'));
  await fireEvent.press(screen.getByTestId('rule-plan-A'));
  await fireEvent.changeText(screen.getByTestId('rule-end'), '01.11.2026');
  await fireEvent.press(screen.getByTestId('rule-save'));
  expect(screen.getByText(t.errors.rotationPlans)).toBeTruthy();
  expect(screen.getByText(t.errors.weekdaysRequired)).toBeTruthy();
  expect(screen.getByText(t.errors.endBeforeStart)).toBeTruthy();
  expect(scheduleRepo.listRules(db)).toEqual([]);
});

test('edit an existing weekly rule', async () => {
  const id = scheduleRepo.createRule(db, {
    kind: 'weekly',
    planIds: [ids.A],
    weekdays: [2],
    startDate: '2026-12-01',
    endDate: null,
    isActive: true,
  });
  await render(<RuleEdit id={id} />);
  expect(await screen.findByDisplayValue('01.12.2026')).toBeTruthy();
  expect(previewTexts()[0]).toBe('wtorek, 1 grudnia — A');
  await fireEvent.press(screen.getByTestId('rule-plan-C'));
  await fireEvent.press(screen.getByTestId('rule-day-4'));
  await fireEvent.press(screen.getByTestId('rule-save'));
  expect(scheduleRepo.getRule(db, id)).toMatchObject({ planIds: [ids.C], weekdays: [2, 4] });
});

test('rule list: description, active toggle and delete', async () => {
  const id = scheduleRepo.createRule(db, {
    kind: 'weekly',
    planIds: [ids.A],
    weekdays: [1, 4],
    startDate: '2026-12-01',
    endDate: null,
    isActive: true,
  });
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <RuleList />
    </SafeAreaProvider>,
  );
  expect(await screen.findByText('A · pn, czw · od 01.12.2026')).toBeTruthy();

  await fireEvent(screen.getByTestId(`rule-active-${id}`), 'valueChange', false);
  expect(scheduleRepo.getRule(db, id)!.isActive).toBe(false);

  await fireEvent.press(screen.getByTestId(`rule-row-${id}`));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/schedule/rule-edit', params: { id } });

  await fireEvent.press(screen.getByTestId(`rule-delete-${id}`));
  const buttons = jest.mocked(Alert.alert).mock.lastCall![2] as AlertButton[];
  await act(() => buttons.find((b) => b.text === pl.common.delete)!.onPress!());
  expect(scheduleRepo.listRules(db)).toEqual([]);
});
