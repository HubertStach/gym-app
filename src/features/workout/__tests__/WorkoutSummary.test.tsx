import { fireEvent, render, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';

import { db } from '@/data/db';
import { bodyRepo } from '@/data/repositories/bodyRepo';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises } from '@/data/schema';
import { sessionSummary } from '@/domain/stats';
import { pl } from '@/i18n/pl';

import { WorkoutSummary } from '../WorkoutSummary';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn() }, Stack: { Screen: () => null } }));

const t = pl.workout.summary;
const ex = (key: string) => db.select().from(exercises).where(eq(exercises.seedKey, key)).get()!.id;

/** Finished session: bench weight × 5 on every set, pull-ups +10 × 5. */
function log(planId: string, d: number, benchKg: number) {
  const id = sessionRepo.start(db, { planId, now: new Date(2026, 10, d, 18) });
  for (const e of sessionRepo.getFull(db, id)!.exercises) {
    const bench = e.exercise.seedKey === 'bench_press';
    for (const s of e.sets) {
      sessionRepo.updateSet(db, s.id, { weightKg: bench ? benchKg : 10, reps: 5 });
      sessionRepo.completeSet(db, s.id, new Date(2026, 10, d, 18, 10));
    }
  }
  sessionRepo.finish(db, id, new Date(2026, 10, d, 19, 2, 5));
  return id;
}

test('stats match the domain summary; records and comparison with the previous plan session', async () => {
  bodyRepo.upsertMeasurement(db, { date: '2026-11-01', weightKg: 80 });
  const planId = planRepo.create(db, { name: 'Push', color: 'red' });
  planRepo.addExercises(db, planId, [ex('bench_press'), ex('pull_up')]);
  log(planId, 20, 77.5);
  const id = log(planId, 25, 80);

  await render(<WorkoutSummary id={id} />);
  expect(await screen.findByText('Push')).toBeTruthy();

  const s = sessionRepo.getFull(db, id)!;
  const expected = sessionSummary(
    s,
    s.exercises.map((e) => ({ trackingType: e.exercise.trackingType, sets: e.sets })),
  );
  expect(expected.totalVolumeKg).toBe(80 * 5 * 3 + 90 * 5 * 3);
  expect(screen.getByTestId('summary-volume')).toHaveTextContent('2550 kg');
  expect(screen.getByTestId('summary-sets')).toHaveTextContent('6');
  expect(screen.getByTestId('summary-muscle-map')).toBeTruthy();
  expect(screen.getByTestId('summary-reps')).toHaveTextContent('30');
  expect(screen.getByTestId('summary-duration')).toHaveTextContent('1:02:05');
  expect(screen.getByTestId('summary-vs-previous')).toHaveTextContent(t.vsPrevious('+37,5 kg'));

  expect(screen.getByText('🏆 Wyciskanie sztangi na ławce płaskiej')).toBeTruthy();
  expect(screen.getByText(`${t.recordTypes.max_weight}: 80 kg (77,5 kg)`)).toBeTruthy();
  expect(screen.queryByText(/Podciąganie/)).toBeNull(); // same as last time → no record

  await fireEvent.changeText(screen.getByTestId('summary-notes'), 'Dobry dzień');
  await fireEvent.press(screen.getByTestId('summary-done'));
  expect(sessionRepo.getFull(db, id)!.notes).toBe('Dobry dzień');
  expect(router.back).toHaveBeenCalled();
});

test('first session of a plan: no records, "first" note', async () => {
  const planId = planRepo.create(db, { name: 'Nogi', color: 'red' });
  planRepo.addExercises(db, planId, [ex('back_squat')]);
  const id = sessionRepo.start(db, { planId, now: new Date(2026, 10, 26, 18) });
  const set = sessionRepo.getFull(db, id)!.exercises[0]!.sets[0]!;
  sessionRepo.updateSet(db, set.id, { weightKg: 100, reps: 5 });
  sessionRepo.completeSet(db, set.id, new Date(2026, 10, 26, 18, 5));
  sessionRepo.finish(db, id, new Date(2026, 10, 26, 19));

  await render(<WorkoutSummary id={id} />);
  expect(await screen.findByText(t.noPrevious)).toBeTruthy();
  expect(screen.getByText(t.noRecords)).toBeTruthy();
});
