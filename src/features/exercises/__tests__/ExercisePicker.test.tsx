import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { exercises } from '@/data/schema';
import { pl } from '@/i18n/pl';
import { usePickerStore } from '@/stores/pickerStore';

import { ExercisePicker, type PickerMode } from '../ExercisePicker';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
let focus: (() => void) | undefined;
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
  // captured so a test can simulate the picker regaining focus
  useFocusEffect: (cb: () => void) => {
    focus = cb;
  },
}));

const t = pl.exercisePicker;
const id = (key: string) => db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const renderPicker = async (mode: PickerMode = 'multi') => {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ExercisePicker mode={mode} />
    </SafeAreaProvider>,
  );
  await screen.findByTestId('exercise-row-bench_press');
};

beforeEach(() => {
  jest.clearAllMocks();
  usePickerStore.setState({ result: null, createdId: null });
});

test('multi: three exercises go to a plan in one pass, in tap order', async () => {
  await renderPicker();
  expect(screen.getByText(t.addCount(0))).toBeTruthy();
  for (const key of ['back_squat', 'bench_press', 'deadlift', 'lateral_raise']) {
    await fireEvent.press(screen.getByTestId(`exercise-row-${key}`));
  }
  await fireEvent.press(screen.getByTestId('exercise-row-lateral_raise')); // untoggle
  await fireEvent.press(screen.getByText(t.addCount(3)));

  expect(router.back).toHaveBeenCalled();
  const ids = usePickerStore.getState().consume()!;
  expect(ids).toEqual([id('back_squat'), id('bench_press'), id('deadlift')]);

  const planId = planRepo.create(db, { name: 'A', color: '#EF4444' });
  planRepo.addExercises(db, planId, ids);
  expect(planRepo.get(db, planId)!.exercises.map((e) => e.exercise.seedKey)).toEqual([
    'back_squat',
    'bench_press',
    'deadlift',
  ]);
});

test('closing without confirming leaves no result', async () => {
  await renderPicker();
  await fireEvent.press(screen.getByTestId('exercise-row-back_squat'));
  await screen.unmount();
  expect(usePickerStore.getState().consume()).toBeNull();
});

test('single: tapping returns that exercise', async () => {
  await renderPicker('single');
  expect(screen.queryByTestId('picker-confirm')).toBeNull();
  await fireEvent.press(screen.getByTestId('exercise-row-deadlift'));
  expect(usePickerStore.getState().consume()).toEqual([id('deadlift')]);
  expect(router.back).toHaveBeenCalled();
});

test('exercise created from the picker is preselected on return', async () => {
  await renderPicker();
  await fireEvent.press(screen.getByTestId('picker-new-exercise'));
  expect(router.push).toHaveBeenCalledWith('/exercises/edit');

  usePickerStore.getState().setCreated(id('back_squat')); // what ExerciseEdit does after create
  await act(() => focus!());
  expect(screen.getByText(t.addCount(1))).toBeTruthy();
});
