import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';
import { Alert, type AlertButton } from 'react-native';

import { db } from '@/data/db';
import { buildHistory } from '@/data/hooks/useSession';
import { bodyRepo } from '@/data/repositories/bodyRepo';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { statsRepo } from '@/data/repositories/statsRepo';
import { exercises, workoutPlans, workoutSessions } from '@/data/schema';
import { pl } from '@/i18n/pl';

import { SessionDetails } from '../SessionDetails';
import { SessionHistory, withMonthHeaders } from '../SessionHistory';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
}));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), ImpactFeedbackStyle: {} }));

const t = pl.sessions;
const ex = (key: string) => db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;
const history = () =>
  buildHistory(
    sessionRepo.historyQuery(db, 1000).all(),
    statsRepo.finishedSetsQuery(db).all(),
    new Map(planRepo.list(db, { includeArchived: true }).map((p) => [p.id, p.color])),
  );

let planId: string;
/** Finished session on day `d` of a month: bench `kg` × 5 on all 3 sets. */
function log(month: number, d: number, kg: number) {
  const id = sessionRepo.start(db, { planId, now: new Date(2026, month, d, 18) });
  for (const s of sessionRepo.getFull(db, id)!.exercises[0]!.sets) {
    sessionRepo.updateSet(db, s.id, { weightKg: kg, reps: 5 });
    sessionRepo.completeSet(db, s.id, new Date(2026, month, d, 18, 10));
  }
  sessionRepo.finish(db, id, new Date(2026, month, d, 19));
  return id;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  db.delete(workoutSessions).run();
  db.delete(workoutPlans).run();
  planId = planRepo.create(db, { name: 'Push', color: 'teal' });
  planRepo.addExercises(db, planId, [ex('bench_press')]);
});

test('history items: newest first, counted sets, volume, PR flag, plan color', () => {
  const a = log(9, 28, 75);
  const b = log(10, 3, 80);
  const c = log(10, 10, 70);
  sessionRepo.start(db, { planId, now: new Date(2026, 10, 12) }); // in progress — not listed
  const items = history();
  expect(items.map((i) => [i.id, i.setCount, i.volumeKg, i.hasRecord, i.planColor])).toEqual([
    [c, 3, 1050, false, 'teal'],
    [b, 3, 1200, true, 'teal'],
    [a, 3, 1125, false, 'teal'],
  ]);
  expect(items[0]!.durationSec).toBe(3600);
  expect(withMonthHeaders(items).map((r) => (r.type === 'month' ? r.title : r.key))).toEqual([
    'listopad 2026',
    c,
    b,
    'październik 2026',
    a,
  ]);
});

test('deleting the plan keeps history (snapshot name, no color)', () => {
  const a = log(10, 3, 80);
  planRepo.delete(db, planId);
  expect(history()[0]).toMatchObject({ id: a, planNameSnapshot: 'Push', planColor: null });
});

test('list renders rows with the PR icon and opens details', async () => {
  log(10, 3, 75);
  const b = log(10, 5, 80);
  await render(<SessionHistory />);
  expect(await screen.findByText('listopad 2026')).toBeTruthy();
  expect(screen.getByTestId(`session-record-${b}`)).toBeTruthy();
  expect(screen.getAllByText(`1:00:00 · ${t.setCount(3)} · ${'1200 kg'}`)).toHaveLength(1);
  await fireEvent.press(screen.getByTestId(`session-row-${b}`));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/sessions/[id]', params: { id: b } });
});

test('empty history', async () => {
  await render(<SessionHistory />);
  expect(await screen.findByText(t.emptyTitle)).toBeTruthy();
});

test('details: preview, edit changes records at once, add set, delete', async () => {
  bodyRepo.upsertMeasurement(db, { date: '2026-11-01', weightKg: 80 });
  log(10, 3, 75);
  const b = log(10, 5, 80);
  expect(history()[0]!.hasRecord).toBe(true);

  await render(<SessionDetails id={b} />);
  expect(await screen.findByText(`1. 80 × 5`)).toBeTruthy();
  expect(screen.getByTestId('session-stats')).toHaveTextContent(
    `1:00:00 · ${t.setCount(3)} · ${'1200 kg'}`,
  );

  await fireEvent.press(screen.getByTestId('session-edit'));
  for (const i of [0, 1, 2]) {
    await fireEvent.changeText(screen.getByTestId(`set-${i}-weight`), '70');
    await fireEvent(screen.getByTestId(`set-${i}-weight`), 'blur');
  }
  // the next live refresh shows it: history no longer flags a record
  expect(history().find((h) => h.id === b)!.hasRecord).toBe(false);

  await fireEvent.press(screen.getByTestId('history-add-set-bench_press'));
  expect(sessionRepo.getFull(db, b)!.exercises[0]!.sets).toHaveLength(4);

  await fireEvent.press(screen.getByTestId('session-delete'));
  const buttons = jest.mocked(Alert.alert).mock.lastCall![2] as AlertButton[];
  await act(() => buttons.find((x) => x.text === pl.common.delete)!.onPress!());
  expect(sessionRepo.getFull(db, b)).toBeNull();
  expect(router.back).toHaveBeenCalled();
});

test('details show superset labels (A1 · …, A2 · …) for grouped exercises only', async () => {
  const plan = planRepo.create(db, { name: 'Super', color: 'red' });
  const [a, b] = planRepo.addExercises(db, plan, [
    ex('bench_press'),
    ex('barbell_row'),
    ex('plank'),
  ]);
  planRepo.joinSuperset(db, plan, [a!, b!]);
  const id = sessionRepo.start(db, { planId: plan, now: new Date(2026, 10, 3, 18) });
  // finishing drops exercises without a completed set, so complete one in each
  for (const e of sessionRepo.getFull(db, id)!.exercises) {
    sessionRepo.updateSet(db, e.sets[0]!.id, { weightKg: 60, reps: 5, durationSec: 30 });
    sessionRepo.completeSet(db, e.sets[0]!.id, new Date(2026, 10, 3, 18, 5));
  }
  sessionRepo.finish(db, id, new Date(2026, 10, 3, 19));
  await render(<SessionDetails id={id} />);
  expect(await screen.findByTestId('session-title-bench_press')).toHaveTextContent(/^A1 · /);
  expect(screen.getByTestId('session-title-barbell_row')).toHaveTextContent(/^A2 · /);
  expect(screen.getByTestId('session-title-plank')).not.toHaveTextContent(/·/);
});
