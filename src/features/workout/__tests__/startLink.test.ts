import { eq } from 'drizzle-orm';
import { router } from 'expo-router';
import { Alert, type AlertButton } from 'react-native';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { exercises, workoutSessions } from '@/data/schema';
import { pl } from '@/i18n/pl';

import { planIdFromParam, startFromLink } from '../startLink';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));

const makePlan = () => {
  const planId = planRepo.create(db, { name: 'Push', color: 'red' });
  const ex = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!.id;
  planRepo.addExercises(db, planId, [ex]);
  return planId;
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  db.delete(workoutSessions).run();
});

test('planIdFromParam: string, array, blank, missing', () => {
  expect(planIdFromParam('abc')).toBe('abc');
  expect(planIdFromParam(['abc', 'x'])).toBe('abc');
  expect(planIdFromParam('  ')).toBeNull();
  expect(planIdFromParam(undefined)).toBeNull();
});

test('link with a plan: starts that plan and replaces the route with the active workout', () => {
  const planId = makePlan();
  startFromLink(planId);
  const active = sessionRepo.getActive(db);
  expect(active?.planId).toBe(planId);
  expect(router.replace).toHaveBeenCalledWith('/workout/active');
  expect(router.push).not.toHaveBeenCalled();
});

test('unknown plan → error alert and back to the home screen', () => {
  startFromLink('no-such-plan');
  expect(Alert.alert).toHaveBeenCalledWith(pl.today.startError);
  expect(router.replace).toHaveBeenCalledWith('/');
  expect(sessionRepo.getActive(db)).toBeNull();
});

test('another workout in progress: resume opens it, cancel goes home', () => {
  const first = makePlan();
  startFromLink(first);
  jest.clearAllMocks();
  startFromLink(first);
  const buttons = jest.mocked(Alert.alert).mock.lastCall![2] as AlertButton[];
  buttons.find((b) => b.text === pl.today.resume)!.onPress!();
  expect(router.replace).toHaveBeenCalledWith('/workout/active');
  buttons.find((b) => b.text === pl.common.cancel)!.onPress!();
  expect(router.replace).toHaveBeenLastCalledWith('/');
});
