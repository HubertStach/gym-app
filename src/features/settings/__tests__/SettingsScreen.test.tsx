import { act, fireEvent, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { Alert, type AlertButton } from 'react-native';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { profileRepo } from '@/data/repositories/profileRepo';
import { sessionRepo } from '@/data/repositories/sessionRepo';
import { settingsRepo } from '@/data/repositories/settingsRepo';
import { bodyMeasurements, exercises, setEntries, workoutPlans } from '@/data/schema';
import { MeasurementEdit } from '@/features/body/MeasurementEdit';
import { PlanEditor } from '@/features/plans/PlanEditor';
import { SetRow } from '@/features/workout/SetRow';
import { seedExercises } from '@/data/seed/exercises';
import { pl } from '@/i18n/pl';
import { renderWithSafeArea } from '@/test/render';

import { SettingsScreen } from '../SettingsScreen';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  useFocusEffect: jest.fn(),
}));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), ImpactFeedbackStyle: {} }));
jest.mock('../backupFiles', () => ({ shareJsonFile: jest.fn(), pickJsonText: jest.fn() }));

const t = pl.settings;
const get = <K extends Parameters<typeof settingsRepo.get>[1]>(k: K, fb: never) =>
  settingsRepo.get(db, k, fb);
const pressAlert = (label: string) =>
  act(() =>
    (jest.mocked(Alert.alert).mock.lastCall![2] as AlertButton[]).find((b) => b.text === label)!
      .onPress!(),
  );
const bench = () =>
  db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!.id;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  settingsRepo.set(db, 'weightUnit', 'kg');
});

test('settings are saved', async () => {
  await renderWithSafeArea(<SettingsScreen />);
  await fireEvent.press(await screen.findByTestId('settings-unit-lb'));
  await fireEvent.press(screen.getByTestId('settings-rest-90'));
  await fireEvent.press(screen.getByTestId('settings-week-7'));
  await fireEvent.press(screen.getByTestId('settings-theme-dark'));
  expect(get('weightUnit', 'kg' as never)).toBe('lb');
  expect(get('defaultRestSec', 0 as never)).toBe(90);
  expect(get('weekStartsOn', 1 as never)).toBe(7);
  expect(get('theme', 'system' as never)).toBe('dark');
  expect(screen.getByTestId('settings-version')).toHaveTextContent(/^GymApp /);
});

test('delete all data needs two confirmations', async () => {
  profileRepo.upsert(db, {
    name: 'H',
    sex: 'male',
    birthDate: '1993-01-01',
    heightCm: 180,
    goal: 'strength',
  });
  planRepo.create(db, { name: 'Push', color: '#EF4444' });
  await renderWithSafeArea(<SettingsScreen />);
  await fireEvent.press(await screen.findByTestId('settings-delete-all'));
  await pressAlert(pl.common.delete);
  expect(profileRepo.get(db)).not.toBeNull(); // first confirmation only
  await pressAlert(t.deleteAllConfirm);
  expect(profileRepo.get(db)).toBeNull();
  expect(db.select().from(workoutPlans).all()).toEqual([]);
  expect(db.select().from(exercises).all()).toHaveLength(seedExercises.length); // catalog restored
});

describe('AC: lb everywhere, kg in the DB', () => {
  beforeEach(() => settingsRepo.set(db, 'weightUnit', 'lb'));

  test('set row: 180 lb typed → 81,65 kg stored; column in lb', async () => {
    const planId = planRepo.create(db, { name: 'P', color: '#EF4444' });
    planRepo.addExercises(db, planId, [bench()]);
    const id = sessionRepo.start(db, { planId, now: new Date(2026, 10, 29, 18) });
    const set = sessionRepo.getFull(db, id)!.exercises[0]!.sets[0]!;
    await renderWithSafeArea(<SetRow set={set} type="weight_reps" />);
    expect(await screen.findByLabelText(`${pl.workout.setLabel(1)}, lb`)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('set-0-weight'), '180');
    await fireEvent(screen.getByTestId('set-0-weight'), 'blur');
    const kg = db.select().from(setEntries).where(eq(setEntries.id, set.id)).get()!.weightKg!;
    expect(kg).toBeCloseTo(81.65, 2);
    expect(screen.getByTestId('set-0-weight')).toHaveDisplayValue('180');
  });

  test('body measurement: 180 lb → 81,65 kg', async () => {
    db.delete(bodyMeasurements).run();
    await renderWithSafeArea(<MeasurementEdit />);
    expect(await screen.findByText(pl.body.weightLabel('lb'))).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('measurement-weightKg'), '180');
    await fireEvent.press(screen.getByTestId('measurement-save'));
    expect(db.select().from(bodyMeasurements).get()!.weightKg).toBeCloseTo(81.65, 2);
  });

  test('plan targets are shown in lb', async () => {
    const planId = planRepo.create(db, { name: 'P', color: '#EF4444' });
    const [peId] = planRepo.addExercises(db, planId, [bench()]);
    planRepo.updatePlanExercise(db, peId!, { targetWeightKg: 80 });
    await renderWithSafeArea(<PlanEditor id={planId} />);
    expect(await screen.findByText('3 × 8–12 · 176,37 lb · 2:00')).toBeTruthy();
  });
});
