import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { exercises } from '@/data/schema';
import { pl } from '@/i18n/pl';
import { usePickerStore } from '@/stores/pickerStore';
import { planColorKeys } from '@/ui';

import { PlanEditor } from '../PlanEditor';
import { PlanExerciseConfig } from '../PlanExerciseConfig';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
let focus: (() => void) | undefined;
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  useFocusEffect: (cb: () => void) => {
    focus = cb;
  },
}));

const t = pl.plans;
const ex = (key: string) => db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;
const keys = (planId: string) => planRepo.get(db, planId)!.exercises.map((e) => e.exercise.seedKey);

function makePlan(exerciseKeys: string[]) {
  const id = planRepo.create(db, { name: 'Push', color: planColorKeys[0]! });
  planRepo.addExercises(db, id, exerciseKeys.map(ex));
  return id;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  usePickerStore.setState({ result: null, createdId: null });
});

describe('PlanEditor', () => {
  test('shows exercises with targets and sets per muscle', async () => {
    const id = makePlan(['bench_press', 'dips']);
    await render(<PlanEditor id={id} />);
    expect(await screen.findByText('Wyciskanie sztangi na ławce płaskiej')).toBeTruthy();
    expect(screen.getAllByText('3 × 8–12 · 2:00')).toHaveLength(2);
    // bench: chest 1, triceps 0.5; dips: chest 1, triceps 1 → × 3 sets
    expect(screen.getByTestId('plan-muscle-chest')).toHaveTextContent('6');
    expect(screen.getByTestId('plan-muscle-triceps')).toHaveTextContent('4,5');
    const label = String(screen.getByTestId('plan-muscle-map').props.accessibilityLabel);
    expect(label).toContain('Klatka piersiowa');
    expect(label).toContain('Triceps');
  });

  test('name, color and description save to the DB; empty name is rejected', async () => {
    const id = makePlan([]);
    await render(<PlanEditor id={id} />);
    const name = await screen.findByTestId('plan-name-input');

    await fireEvent.changeText(name, 'Push A');
    await fireEvent(name, 'blur');
    expect(planRepo.get(db, id)!.name).toBe('Push A');

    await fireEvent.changeText(name, '   ');
    await fireEvent(name, 'blur');
    expect(screen.getByText(t.errors.nameLength)).toBeTruthy();
    expect(planRepo.get(db, id)!.name).toBe('Push A');

    await fireEvent.press(screen.getByTestId('plan-color-3'));
    expect(planRepo.get(db, id)!.color).toBe(planColorKeys[3]!);

    const desc = screen.getByTestId('plan-description-input');
    await fireEvent.changeText(desc, 'Klatka i barki');
    await fireEvent(desc, 'blur');
    expect(planRepo.get(db, id)!.description).toBe('Klatka i barki');
  });

  test('reorder, remove and add from the picker', async () => {
    const id = makePlan(['bench_press', 'dips', 'plank']);
    await render(<PlanEditor id={id} />);
    await screen.findByText('Deska (plank)');

    await fireEvent.press(
      screen.getByLabelText(t.moveDown('Wyciskanie sztangi na ławce płaskiej')),
    );
    expect(keys(id)).toEqual(['dips', 'bench_press', 'plank']);

    await fireEvent.press(screen.getByLabelText(t.removeExercise('Deska (plank)')));
    expect(keys(id)).toEqual(['dips', 'bench_press']);

    await fireEvent.press(screen.getByTestId('plan-add-exercises'));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/exercises/picker',
      params: { mode: 'multi', context: 'plan' },
    });
    usePickerStore.getState().setResult([ex('back_squat'), ex('deadlift')]);
    await act(() => focus!());
    expect(keys(id)).toEqual(['dips', 'bench_press', 'back_squat', 'deadlift']);
  });

  test('tapping an exercise opens its config', async () => {
    const id = makePlan(['bench_press']);
    const peId = planRepo.get(db, id)!.exercises[0]!.id;
    await render(<PlanEditor id={id} />);
    await fireEvent.press(await screen.findByTestId('plan-exercise-bench_press'));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/plans/exercise-config',
      params: { planExerciseId: peId },
    });
  });
});

describe('PlanExerciseConfig', () => {
  const pe = (id: string) => planRepo.get(db, id)!.exercises[0]!;

  test('weight × reps: sets stepper, reps range in either order, weight, rest', async () => {
    const id = makePlan(['bench_press']);
    await render(<PlanExerciseConfig id={pe(id).id} />);
    await screen.findByTestId('config-sets');
    expect(screen.queryByTestId('config-duration')).toBeNull();

    await fireEvent.press(screen.getByTestId('config-sets-inc'));
    expect(pe(id).targetSets).toBe(4);

    // 8–12 → 15–20: min first is rejected until max follows
    await fireEvent.changeText(screen.getByTestId('config-reps-min'), '15');
    await fireEvent(screen.getByTestId('config-reps-min'), 'blur');
    expect(screen.getByText(t.errors.repsOrder)).toBeTruthy();
    expect(pe(id).repsMin).toBe(8);
    await fireEvent.changeText(screen.getByTestId('config-reps-max'), '20');
    await fireEvent(screen.getByTestId('config-reps-max'), 'blur');
    expect(pe(id)).toMatchObject({ repsMin: 15, repsMax: 20 });
    expect(screen.queryByText(t.errors.repsOrder)).toBeNull();

    await fireEvent.changeText(screen.getByTestId('config-weight'), '82,5');
    await fireEvent(screen.getByTestId('config-weight'), 'blur');
    expect(pe(id).targetWeightKg).toBe(82.5);

    await fireEvent.press(screen.getByTestId('config-rest-90'));
    expect(pe(id).restSec).toBe(90);
    await fireEvent.changeText(screen.getByTestId('config-rest-custom'), '1000');
    await fireEvent(screen.getByTestId('config-rest-custom'), 'blur');
    expect(screen.getByText(t.errors.restRange)).toBeTruthy();
    expect(pe(id).restSec).toBe(90);
  });

  test('duration exercise shows time instead of reps; notes save on blur', async () => {
    const id = makePlan(['plank']);
    await render(<PlanExerciseConfig id={pe(id).id} />);
    await screen.findByTestId('config-duration');
    expect(screen.queryByTestId('config-reps-min')).toBeNull();
    expect(screen.queryByTestId('config-weight')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('config-duration'), '45');
    await fireEvent(screen.getByTestId('config-duration'), 'blur');
    expect(pe(id).targetDurationSec).toBe(45);

    await fireEvent.changeText(screen.getByTestId('config-notes'), 'Łokcie pod barkami');
    await fireEvent(screen.getByTestId('config-notes'), 'blur');
    expect(pe(id).notes).toBe('Łokcie pod barkami');
  });
});

describe('PlanEditor supersets', () => {
  const groups = (planId: string) =>
    planRepo.get(db, planId)!.exercises.map((e) => e.supersetGroup);

  test('long-press selects, tapping adds, "Połącz" creates the superset', async () => {
    const id = makePlan(['bench_press', 'barbell_row', 'plank']);
    await render(<PlanEditor id={id} />);
    await fireEvent(await screen.findByTestId('plan-exercise-bench_press'), 'longPress');
    expect(screen.getByTestId('plan-select-bar')).toBeTruthy();
    expect(screen.getByTestId('plan-join-superset')).toBeDisabled();
    // while selecting a tap toggles instead of opening the exercise
    await fireEvent.press(screen.getByTestId('plan-exercise-barbell_row'));
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByTestId('plan-join-superset')).toBeEnabled();

    await fireEvent.press(screen.getByTestId('plan-join-superset'));
    expect(groups(id)).toEqual(['A', 'A', null]);
    expect(screen.queryByTestId('plan-select-bar')).toBeNull();
  });

  test('non-adjacent selection → message, nothing changes', async () => {
    const id = makePlan(['bench_press', 'barbell_row', 'plank']);
    await render(<PlanEditor id={id} />);
    await fireEvent(await screen.findByTestId('plan-exercise-bench_press'), 'longPress');
    await fireEvent.press(screen.getByTestId('plan-exercise-plank'));
    await fireEvent.press(screen.getByTestId('plan-join-superset'));
    expect(Alert.alert).toHaveBeenCalledWith(t.supersetNeedsNeighbours);
    expect(groups(id)).toEqual([null, null, null]);
    expect(screen.getByTestId('plan-select-bar')).toBeTruthy(); // still selecting
  });

  test('cancel leaves selection mode; deselecting the last row does too', async () => {
    const id = makePlan(['bench_press', 'barbell_row']);
    await render(<PlanEditor id={id} />);
    await fireEvent(await screen.findByTestId('plan-exercise-bench_press'), 'longPress');
    await fireEvent.press(screen.getByText(t.cancelSelection));
    expect(screen.queryByTestId('plan-select-bar')).toBeNull();
    await fireEvent(screen.getByTestId('plan-exercise-bench_press'), 'longPress');
    await fireEvent.press(screen.getByTestId('plan-exercise-bench_press'));
    expect(screen.queryByTestId('plan-select-bar')).toBeNull();
  });

  test('an existing superset shows A1 / A2 labels and can be split', async () => {
    const id = makePlan(['bench_press', 'barbell_row', 'plank']);
    const [a, b] = planRepo.get(db, id)!.exercises;
    planRepo.joinSuperset(db, id, [a!.id, b!.id]);
    await render(<PlanEditor id={id} />);
    expect(await screen.findByTestId('plan-superset-label-bench_press')).toHaveTextContent(
      t.supersetBadge('A1'),
    );
    expect(screen.getByTestId('plan-superset-label-barbell_row')).toHaveTextContent(
      t.supersetBadge('A2'),
    );
    expect(screen.queryByTestId('plan-superset-label-plank')).toBeNull();
    expect(screen.queryByTestId('plan-split-superset-barbell_row')).toBeNull(); // only on the first

    await fireEvent.press(screen.getByTestId('plan-split-superset-bench_press'));
    expect(groups(id)).toEqual([null, null, null]);
  });
});
