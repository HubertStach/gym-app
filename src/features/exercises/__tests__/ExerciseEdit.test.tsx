import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { db } from '@/data/db';
import { exerciseRepo } from '@/data/repositories/exerciseRepo';
import { exercises, sessionExercises, workoutSessions } from '@/data/schema';
import { pl } from '@/i18n/pl';

import { ExerciseDetails } from '../ExerciseDetails';
import { ExerciseEdit } from '../ExerciseEdit';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));

const e = pl.exercises.errors;
const now = new Date(2026, 10, 28);
let n = 0;

function createCustom(name = `Własne ${++n}`) {
  return exerciseRepo.create(db, {
    name,
    trackingType: 'weight_reps',
    equipment: 'machine',
    primary: ['quads'],
    secondary: [],
  });
}

function logInSession(exerciseId: string) {
  const sid = `s${++n}`;
  db.insert(workoutSessions)
    .values({ id: sid, date: '2026-11-28', startedAt: now, finishedAt: now })
    .run();
  db.insert(sessionExercises)
    .values({ id: `se${n}`, sessionId: sid, exerciseId, sortOrder: 0 })
    .run();
}

beforeEach(() => jest.clearAllMocks());

describe('ExerciseEdit', () => {
  test('invalid input shows Polish messages and creates nothing', async () => {
    const before = exerciseRepo.list(db, { includeArchived: true }).length;
    await render(<ExerciseEdit />);
    await fireEvent.changeText(await screen.findByTestId('exercise-name-input'), 'A');
    await fireEvent.press(screen.getByTestId('exercise-save'));
    expect(await screen.findByText(e.nameLength)).toBeTruthy();
    expect(screen.getByText(e.primaryRequired)).toBeTruthy();
    expect(exerciseRepo.list(db, { includeArchived: true })).toHaveLength(before);
  });

  test('duplicate name (case-insensitive) is rejected', async () => {
    await render(<ExerciseEdit />);
    await fireEvent.changeText(await screen.findByTestId('exercise-name-input'), 'pompki');
    await fireEvent.press(screen.getByTestId('primary-chest'));
    await fireEvent.press(screen.getByTestId('exercise-save'));
    expect(await screen.findByText(e.nameTaken)).toBeTruthy();
  });

  test('creates a custom exercise that is immediately in the catalog', async () => {
    await render(<ExerciseEdit />);
    await fireEvent.changeText(
      await screen.findByTestId('exercise-name-input'),
      'Wykroki chodzone',
    );
    await fireEvent.press(screen.getByTestId('tracking-type-bodyweight_reps'));
    await fireEvent.press(screen.getByTestId('equipment-bodyweight'));
    await fireEvent.press(screen.getByTestId('primary-quads'));
    await fireEvent.press(screen.getByTestId('secondary-glutes'));
    await fireEvent.press(screen.getByTestId('exercise-save'));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    const [created] = exerciseRepo.list(db, { search: 'wykroki chodzone' });
    expect(created).toMatchObject({
      isCustom: true,
      trackingType: 'bodyweight_reps',
      equipment: 'bodyweight',
    });
    expect(created!.muscles.map((m) => [m.muscleGroupId, m.role])).toEqual([
      ['quads', 'primary'],
      ['glutes', 'secondary'],
    ]);
  });

  test('choosing a primary muscle removes it from the secondary options', async () => {
    await render(<ExerciseEdit />);
    await fireEvent.press(await screen.findByTestId('secondary-chest'));
    await fireEvent.press(screen.getByTestId('primary-chest'));
    expect(screen.queryByTestId('secondary-chest')).toBeNull();
  });

  test('tracking type is locked for an exercise with history', async () => {
    const id = createCustom();
    logInSession(id);
    await render(<ExerciseEdit id={id} />);
    expect(await screen.findByTestId('tracking-locked')).toBeTruthy();
    expect(screen.queryByTestId('tracking-type')).toBeNull();
  });

  test('built-in exercise: only notes are editable', async () => {
    const id = db.select().from(exercises).where(eq(exercises.seedKey, 'plank')).get()!.id;
    await render(<ExerciseEdit id={id} />);
    expect(await screen.findByText(pl.exercises.builtInNotesOnly)).toBeTruthy();
    expect(screen.queryByTestId('exercise-name-input')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('exercise-notes-input'), 'Biodra nisko');
    await fireEvent.press(screen.getByTestId('exercise-save'));
    expect(exerciseRepo.getWithMuscles(db, id)?.notes).toBe('Biodra nisko');
  });
});

describe('ExerciseDetails', () => {
  test('used exercise cannot be deleted; message suggests hiding', async () => {
    const id = createCustom();
    logInSession(id);
    const alert = jest.spyOn(Alert, 'alert');
    await render(<ExerciseDetails id={id} />);
    await fireEvent.press(await screen.findByTestId('exercise-delete'));
    expect(alert).toHaveBeenCalledWith(pl.exercises.cannotDeleteTitle, e.inUse);
    expect(exerciseRepo.getWithMuscles(db, id)).not.toBeNull();
  });

  test('unused custom exercise is deleted after confirmation', async () => {
    const id = createCustom();
    const alert = jest.spyOn(Alert, 'alert');
    await render(<ExerciseDetails id={id} />);
    await fireEvent.press(await screen.findByTestId('exercise-delete'));
    alert.mock.calls.at(-1)![2]!.find((b) => b.text === pl.common.delete)!.onPress!();
    expect(exerciseRepo.getWithMuscles(db, id)).toBeNull();
    expect(router.back).toHaveBeenCalled();
  });

  test('built-in has no delete button; hide toggles archive', async () => {
    const id = db.select().from(exercises).where(eq(exercises.seedKey, 'deadlift')).get()!.id;
    await render(<ExerciseDetails id={id} />);
    expect(await screen.findByTestId('exercise-name')).toHaveTextContent('Martwy ciąg klasyczny');
    expect(screen.queryByTestId('exercise-delete')).toBeNull();
    await fireEvent.press(screen.getByTestId('exercise-toggle-archived'));
    expect(exerciseRepo.getWithMuscles(db, id)?.isArchived).toBe(true);
  });
});
