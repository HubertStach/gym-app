import { fireEvent, render, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import * as Haptics from 'expo-haptics';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises, setEntries, workoutSessions } from '@/data/schema';
import type { SetEntry, TrackingType } from '@/data/types';
import { pl } from '@/i18n/pl';

import { SetRow } from '../SetRow';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Medium: 'medium' },
}));

const t = pl.workout;
const KEY: Record<TrackingType, string> = {
  weight_reps: 'bench_press',
  bodyweight_reps: 'pull_up',
  duration: 'plank',
  distance_duration: 'treadmill',
};

/** First set of a fresh session with one exercise of this type. */
function firstSet(type: TrackingType): SetEntry {
  db.delete(workoutSessions).run();
  const planId = planRepo.create(db, { name: 'P', color: 'red' });
  const exerciseId = db.select().from(exercises).where(eq(exercises.seedKey, KEY[type])).get()!.id;
  planRepo.addExercises(db, planId, [exerciseId]);
  const id = sessionRepo.start(db, { planId, now: new Date(2026, 10, 29, 18) });
  return sessionRepo.getFull(db, id)!.exercises[0]!.sets[0]!;
}
const stored = (id: string) => db.select().from(setEntries).where(eq(setEntries.id, id)).get()!;
const type = async (testID: string, text: string) => {
  await fireEvent.changeText(screen.getByTestId(testID), text);
};

beforeEach(() => jest.clearAllMocks());

test('weight × reps: kg + reps; ✓ saves values, completes, vibrates', async () => {
  const set = firstSet('weight_reps');
  const onCompleted = jest.fn();
  await render(<SetRow set={set} type="weight_reps" onCompleted={onCompleted} />);
  expect(screen.queryByTestId('set-0-duration')).toBeNull();

  await type('set-0-weight', '82,5');
  await type('set-0-reps', '6');
  expect(stored(set.id).reps).toBe(12); // nothing written while typing
  await fireEvent.press(screen.getByTestId('set-0-check'));

  expect(stored(set.id)).toMatchObject({ weightKg: 82.5, reps: 6, isCompleted: true });
  expect(Haptics.impactAsync).toHaveBeenCalled();
  expect(onCompleted).toHaveBeenCalledWith(set);
});

test('weight × reps: ✓ disabled without reps; blur saves', async () => {
  const set = firstSet('weight_reps');
  await render(<SetRow set={set} type="weight_reps" />);
  await type('set-0-reps', '');
  expect(screen.getByTestId('set-0-check')).toBeDisabled();
  await fireEvent.press(screen.getByTestId('set-0-check'));
  expect(stored(set.id).isCompleted).toBe(false);

  await type('set-0-reps', '8');
  await fireEvent(screen.getByTestId('set-0-reps'), 'blur');
  expect(stored(set.id)).toMatchObject({ reps: 8, isCompleted: false });
});

test('bodyweight: extra load may be negative (assistance)', async () => {
  const set = firstSet('bodyweight_reps');
  await render(<SetRow set={set} type="bodyweight_reps" />);
  expect(screen.getByLabelText(`${t.setLabel(1)}, ${t.columns.extraWeight('kg')}`)).toBeTruthy();
  await type('set-0-weight', '-20');
  await fireEvent.press(screen.getByTestId('set-0-check'));
  expect(stored(set.id)).toMatchObject({ weightKg: -20, reps: 12, isCompleted: true });
});

test('duration: time only, ✓ needs it', async () => {
  const set = firstSet('duration');
  await render(<SetRow set={set} type="duration" />);
  expect(screen.queryByTestId('set-0-reps')).toBeNull();
  expect(screen.queryByTestId('set-0-weight')).toBeNull();
  await type('set-0-duration', '');
  expect(screen.getByTestId('set-0-check')).toBeDisabled();
  await type('set-0-duration', '45');
  await fireEvent.press(screen.getByTestId('set-0-check'));
  expect(stored(set.id)).toMatchObject({ durationSec: 45, isCompleted: true });
});

test('distance + time: km and min stored as m and s', async () => {
  const set = firstSet('distance_duration');
  await render(<SetRow set={set} type="distance_duration" />);
  expect(screen.getByTestId('set-0-check')).toBeDisabled(); // empty by default
  await type('set-0-km', '5,5');
  await type('set-0-min', '30');
  await fireEvent.press(screen.getByTestId('set-0-check'));
  expect(stored(set.id)).toMatchObject({ distanceM: 5500, durationSec: 1800, isCompleted: true });
});

test('tap on "previous" copies it; ✓ on a completed set undoes it', async () => {
  const set = firstSet('weight_reps');
  const previous = { weightKg: 77.5, reps: 5, durationSec: null, distanceM: null };
  await render(
    <SetRow set={{ ...set, isCompleted: true }} type="weight_reps" previous={previous} />,
  );
  await fireEvent.press(screen.getByLabelText(t.copyPrevious('77,5 × 5')));
  expect(stored(set.id)).toMatchObject({ weightKg: 77.5, reps: 5 });
  expect(screen.getByTestId('set-0-weight')).toHaveDisplayValue('77,5');

  sessionRepo.completeSet(db, set.id, new Date());
  await fireEvent.press(screen.getByTestId('set-0-check'));
  expect(stored(set.id).isCompleted).toBe(false);
});

test('warm-up set shows R1', async () => {
  const set = firstSet('weight_reps');
  await render(<SetRow set={{ ...set, kind: 'warmup' }} type="weight_reps" />);
  expect(screen.getByText(`${t.warmupShort}1`)).toBeTruthy();
});
