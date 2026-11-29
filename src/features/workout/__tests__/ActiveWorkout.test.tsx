import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';
import { Alert, type AlertButton } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises, workoutSessions } from '@/data/schema';
import { pl } from '@/i18n/pl';
import { seedStagnantBench } from '@/test/factories';
import { usePickerStore } from '@/stores/pickerStore';
import { useWorkoutUiStore } from '@/stores/workoutUiStore';

import { ActiveWorkout } from '../ActiveWorkout';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), ImpactFeedbackStyle: {} }));
let focus: (() => void) | undefined;
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useFocusEffect: (cb: () => void) => {
    focus = cb;
  },
}));

const t = pl.workout;
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const renderScreen = () =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ActiveWorkout />
    </SafeAreaProvider>,
  );
const ex = (key: string) => db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;
const lastAlert = () => jest.mocked(Alert.alert).mock.lastCall!;
const pressAlert = (label: string) =>
  (lastAlert()[2] as AlertButton[]).find((b) => b.text === label)!.onPress!();

function startPlan(keys: string[], now = new Date(2026, 10, 25, 18)) {
  const planId = planRepo.create(db, { name: 'Push', color: 'red' });
  planRepo.addExercises(db, planId, keys.map(ex));
  return sessionRepo.start(db, { planId, now });
}
const full = (id: string) => sessionRepo.getFull(db, id);

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  db.delete(workoutSessions).run();
  usePickerStore.setState({ result: null, createdId: null });
  useWorkoutUiStore.setState({ restEndsAt: null, restTotalSec: 0, focus: null });
});

test('no active session → empty state', async () => {
  await renderScreen();
  expect(await screen.findByText(t.noActiveTitle)).toBeTruthy();
});

test('cards, targets, previous values (same index only) and prefill', async () => {
  const first = startPlan(['bench_press'], new Date(2026, 10, 20, 18));
  const set = full(first)!.exercises[0]!.sets[0]!;
  sessionRepo.updateSet(db, set.id, { weightKg: 80, reps: 5 });
  sessionRepo.completeSet(db, set.id, new Date(2026, 10, 20, 18, 5));
  sessionRepo.finish(db, first, new Date(2026, 10, 20, 19));
  sessionRepo.start(db, {
    planId: full(first)!.planId,
    now: new Date(2026, 10, 25, 18),
  });

  await renderScreen();
  expect(await screen.findByText('Push')).toBeTruthy();
  expect(screen.getByText(t.repsTarget('8–12'))).toBeTruthy();
  expect(screen.getAllByText('80 × 5')).toHaveLength(1);
  expect(screen.getAllByText('—')).toHaveLength(2);
  expect(screen.getByTestId('set-2-weight')).toHaveDisplayValue('80');
});

test('finish warns about unfinished sets and opens the summary', async () => {
  const id = startPlan(['bench_press']);
  const [a] = full(id)!.exercises[0]!.sets;
  sessionRepo.completeSet(db, a!.id, new Date());
  await renderScreen();
  await fireEvent.press(await screen.findByTestId('workout-finish'));
  expect(lastAlert()[0]).toBe(t.finishTitle);
  expect(lastAlert()[1]).toBe(t.finishIncomplete(2));
  expect(lastAlert()[1]).toBe('Masz 2 nieukończone serie — zostaną usunięte.');
  await act(() => pressAlert(t.finish));
  expect(full(id)!.finishedAt).not.toBeNull();
  expect(full(id)!.exercises[0]!.sets).toHaveLength(1);
  expect(router.replace).toHaveBeenCalledWith({
    pathname: '/workout/summary/[id]',
    params: { id },
  });
});

test('finish without completed sets discards the session', async () => {
  const id = startPlan(['bench_press']);
  await renderScreen();
  await fireEvent.press(await screen.findByTestId('workout-finish'));
  await act(() => pressAlert(t.finish));
  expect(full(id)).toBeNull();
  expect(Alert.alert).toHaveBeenLastCalledWith(t.discardedTitle, t.discardedMessage);
  expect(router.back).toHaveBeenCalled();
});

test('discard after confirmation', async () => {
  const id = startPlan(['bench_press']);
  await renderScreen();
  await fireEvent.press(await screen.findByTestId('workout-discard'));
  expect(full(id)).not.toBeNull();
  await act(() => pressAlert(t.discard));
  expect(full(id)).toBeNull();
});

test('add exercise and swap through the picker', async () => {
  const id = startPlan(['bench_press']);
  await renderScreen();
  await fireEvent.press(await screen.findByTestId('workout-add-exercise'));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: '/exercises/picker',
    params: { mode: 'single', context: 'workout' },
  });
  usePickerStore.getState().setResult([ex('deadlift')]);
  await act(() => focus!());
  expect(full(id)!.exercises.map((e) => e.exercise.seedKey)).toEqual(['bench_press', 'deadlift']);

  await fireEvent.press(screen.getByTestId('exercise-menu-bench_press'));
  await act(() => pressAlert(t.swap));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: '/exercises/picker',
    params: { mode: 'single', context: 'swap' },
  });
  usePickerStore.getState().setResult([ex('db_bench_press')]);
  await act(() => focus!());
  expect(full(id)!.exercises.map((e) => e.exercise.seedKey)).toEqual([
    'db_bench_press',
    'deadlift',
  ]);
});

test('swap is blocked once a set is completed; remove after confirmation', async () => {
  const id = startPlan(['bench_press']);
  sessionRepo.completeSet(db, full(id)!.exercises[0]!.sets[0]!.id, new Date());
  await renderScreen();
  await fireEvent.press(await screen.findByTestId('exercise-menu-bench_press'));
  await act(() => pressAlert(t.swap));
  expect(Alert.alert).toHaveBeenLastCalledWith(t.swapBlocked);
  expect(router.push).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByTestId('exercise-menu-bench_press'));
  await act(() => pressAlert(t.removeExercise));
  expect(lastAlert()[0]).toBe(t.removeExerciseTitle);
  await act(() => pressAlert(pl.common.delete));
  expect(full(id)!.exercises).toEqual([]);
});

test('+ set, warm-up toggle and delete set', async () => {
  const id = startPlan(['bench_press']);
  await renderScreen();
  await fireEvent.press(await screen.findByTestId('add-set-bench_press'));
  expect(full(id)!.exercises[0]!.sets).toHaveLength(4);

  await fireEvent(screen.getByTestId('set-0-menu'), 'longPress');
  await act(() => pressAlert(t.markWarmup));
  expect(full(id)!.exercises[0]!.sets[0]!.kind).toBe('warmup');

  await fireEvent(screen.getByTestId('set-1-menu'), 'longPress');
  await act(() => pressAlert(t.deleteSet));
  expect(full(id)!.exercises[0]!.sets.map((s) => s.setIndex)).toEqual([0, 1, 2]);
});

test('progression banner: suggestion from history, apply writes the weight into unfinished sets', async () => {
  const planId = planRepo.create(db, { name: 'Push', color: 'red' });
  planRepo.addExercises(db, planId, [ex('bench_press')]);
  for (const day of [1, 3]) {
    const id = sessionRepo.start(db, { planId, now: new Date(2026, 10, day, 18) });
    for (const s of full(id)!.exercises[0]!.sets) {
      sessionRepo.updateSet(db, s.id, { weightKg: 60, reps: 12 });
      sessionRepo.completeSet(db, s.id, new Date(2026, 10, day, 18, 5));
    }
    sessionRepo.finish(db, id, new Date(2026, 10, day, 19));
  }
  const active = sessionRepo.start(db, { planId, now: new Date(2026, 10, 5, 18) });

  await renderScreen();
  const banner = await screen.findByTestId('suggestion-bench_press');
  expect(banner).toHaveTextContent(t.suggestion.increase('62,5 kg', '3 × 12'), { exact: false });
  await fireEvent.press(screen.getByTestId('suggestion-apply-bench_press'));
  expect(full(active)!.exercises[0]!.sets.map((s) => s.weightKg)).toEqual([62.5, 62.5, 62.5]);
});

test('no history → no banner', async () => {
  startPlan(['bench_press']);
  await renderScreen();
  await screen.findByTestId('workout-exercise-bench_press');
  expect(screen.queryByTestId('suggestion-bench_press')).toBeNull();
});

test('menu → add warm-up: ramp inserted before the working sets and renumbered; offered once', async () => {
  const id = startPlan(['bench_press']);
  for (const s of full(id)!.exercises[0]!.sets)
    sessionRepo.updateSet(db, s.id, { weightKg: 100, reps: 8 });
  await renderScreen();
  await fireEvent.press(await screen.findByTestId('exercise-menu-bench_press'));
  await act(() => pressAlert(t.addWarmup));

  const sets = full(id)!.exercises[0]!.sets;
  expect(sets.map((s) => [s.kind, s.weightKg, s.reps])).toEqual([
    ['warmup', 20, 10],
    ['warmup', 40, 5],
    ['warmup', 60, 3],
    ['warmup', 80, 2],
    ['working', 100, 8],
    ['working', 100, 8],
    ['working', 100, 8],
  ]);
  expect(sets.map((s) => s.setIndex)).toEqual([0, 1, 2, 3, 4, 5, 6]);
});

test('with a warm-up: labels R1…, working sets numbered from 1, rest after a warm-up ≤ 60 s, no second offer', async () => {
  const id = startPlan(['bench_press']);
  for (const s of full(id)!.exercises[0]!.sets)
    sessionRepo.updateSet(db, s.id, { weightKg: 100, reps: 8 });
  sessionRepo.addWarmup(db, full(id)!.exercises[0]!.id);
  await renderScreen();
  expect(within(await screen.findByTestId('set-row-0')).getByText('R1')).toBeTruthy();
  expect(within(screen.getByTestId('set-row-3')).getByText('R4')).toBeTruthy();
  expect(within(screen.getByTestId('set-row-4')).getByText('1')).toBeTruthy();

  await fireEvent.press(screen.getByTestId('set-0-check'));
  expect(useWorkoutUiStore.getState().restTotalSec).toBe(60);
  await fireEvent.press(screen.getByTestId('set-4-check'));
  expect(useWorkoutUiStore.getState().restTotalSec).toBe(120);

  await fireEvent.press(screen.getByTestId('exercise-menu-bench_press'));
  expect((lastAlert()[2] as AlertButton[]).some((b) => b.text === t.addWarmup)).toBe(false);
});

test('warm-up is not offered without a weight', async () => {
  startPlan(['bench_press']); // sets have no weight yet (no history)
  await renderScreen();
  await fireEvent.press(await screen.findByTestId('exercise-menu-bench_press'));
  expect((lastAlert()[2] as AlertButton[]).some((b) => b.text === t.addWarmup)).toBe(false);
});

test('plate calculator is offered for barbell exercises only (set menu and exercise menu)', async () => {
  const planId = planRepo.create(db, { name: 'Mix', color: 'red' });
  planRepo.addExercises(db, planId, [ex('bench_press'), ex('db_fly')]);
  sessionRepo.start(db, { planId, now: new Date(2026, 10, 25, 18) });
  await renderScreen();
  const offers = () => (lastAlert()[2] as AlertButton[]).some((b) => b.text === t.plateCalculator);

  await fireEvent.press(await screen.findByTestId('exercise-menu-bench_press'));
  expect(offers()).toBe(true);
  await fireEvent.press(screen.getByTestId('exercise-menu-db_fly'));
  expect(offers()).toBe(false);

  const rows = screen.getAllByTestId('set-0-menu'); // bench first, fly second
  await fireEvent(rows[0]!, 'longPress');
  expect(offers()).toBe(true);
  await fireEvent(rows[1]!, 'longPress');
  expect(offers()).toBe(false);
});

describe('superset in a workout', () => {
  /** bench (rest 90) + row (rest 150) as superset A, then plank; 3 sets each, weights filled in. */
  function startSuperset() {
    const planId = planRepo.create(db, { name: 'Push', color: 'red' });
    const [bench, row] = planRepo.addExercises(db, planId, [
      ex('bench_press'),
      ex('barbell_row'),
      ex('plank'),
    ]);
    planRepo.updatePlanExercise(db, bench!, { restSec: 90 });
    planRepo.updatePlanExercise(db, row!, { restSec: 150 });
    planRepo.joinSuperset(db, planId, [bench!, row!]);
    const id = sessionRepo.start(db, { planId, now: new Date(2026, 10, 25, 18) });
    for (const e of full(id)!.exercises)
      for (const s of e.sets)
        sessionRepo.updateSet(db, s.id, { weightKg: 50, reps: 8, durationSec: 30 });
    return id;
  }

  test('the group is framed with A1 / A2 labels; the plank stays outside', async () => {
    startSuperset();
    await renderScreen();
    const frame = await screen.findByTestId('superset-A');
    expect(within(frame).getByText(`A1 · ${'Wyciskanie sztangi na ławce płaskiej'}`)).toBeTruthy();
    expect(within(frame).getByTestId('workout-exercise-barbell_row')).toBeTruthy();
    expect(within(frame).queryByTestId('workout-exercise-plank')).toBeNull();
    expect(screen.getByTestId('workout-exercise-plank')).toBeTruthy();
  });

  test('first exercise of a round: no rest, the keyboard goes to the next exercise', async () => {
    const id = startSuperset();
    // the target SetRow consumes the focus request, so watch the requests themselves
    const requestFocus = jest.spyOn(useWorkoutUiStore.getState(), 'setFocus');
    await renderScreen();
    await fireEvent.press(
      within(await screen.findByTestId('workout-exercise-bench_press')).getByTestId('set-0-check'),
    );
    expect(useWorkoutUiStore.getState().restEndsAt).toBeNull();
    const rowId = full(id)!.exercises[1]!.id;
    expect(requestFocus).toHaveBeenCalledWith({ sessionExerciseId: rowId, setIndex: 0 });
  });

  test('last exercise of a round: rest = the longest in the group, focus on the next round', async () => {
    const id = startSuperset();
    const [bench, row] = full(id)!.exercises;
    sessionRepo.completeSet(db, bench!.sets[0]!.id, new Date(2026, 10, 25, 18, 5)); // A1 done
    const requestFocus = jest.spyOn(useWorkoutUiStore.getState(), 'setFocus');
    await renderScreen();
    await fireEvent.press(
      within(await screen.findByTestId('workout-exercise-barbell_row')).getByTestId('set-0-check'),
    );
    expect(useWorkoutUiStore.getState().restTotalSec).toBe(150); // max(90, 150)
    expect(requestFocus).toHaveBeenCalledWith({ sessionExerciseId: bench!.id, setIndex: 1 });
    expect(row!.id).not.toBe(bench!.id);
  });

  test('a normal exercise still rests after each set and does not steal the focus', async () => {
    startSuperset();
    const requestFocus = jest.spyOn(useWorkoutUiStore.getState(), 'setFocus');
    await renderScreen();
    await fireEvent.press(
      within(await screen.findByTestId('workout-exercise-plank')).getByTestId('set-0-check'),
    );
    expect(useWorkoutUiStore.getState().restEndsAt).not.toBeNull();
    expect(requestFocus).not.toHaveBeenCalled();
  });
});

test('stagnation chip on an exercise with no progress for weeks (only that one)', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 2, 12), doNotFake: ['setTimeout', 'clearTimeout'] });
  try {
    seedStagnantBench(db);
    const planId = planRepo.create(db, { name: 'Mix', color: 'red' });
    planRepo.addExercises(db, planId, [ex('bench_press'), ex('plank')]);
    sessionRepo.start(db, { planId, now: new Date(2026, 11, 2, 18) });
    await renderScreen();
    expect(await screen.findByTestId('stagnation-chip-bench_press')).toBeTruthy();
    expect(screen.queryByTestId('stagnation-chip-plank')).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});
