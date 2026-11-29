import { fireEvent, render, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';
import { router } from 'expo-router';
import { Alert, type AlertButton } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { db } from '@/data/db';
import { planRepo } from '@/data/repositories/planRepo';
import { exercises, workoutPlans } from '@/data/schema';
import { pl } from '@/i18n/pl';
import { planColorKeys } from '@/ui';

import { PlanList } from '../PlanList';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const t = pl.plans;

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const renderList = () =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <PlanList />
    </SafeAreaProvider>,
  );

/** Presses the Alert button with this label (Alert.alert is mocked). */
const pressAlertButton = (label: string) => {
  const buttons = jest.mocked(Alert.alert).mock.lastCall?.[2] as AlertButton[];
  buttons.find((b) => b.text === label)!.onPress!();
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  db.delete(workoutPlans).run();
});

test('empty state suggests the first plan and creates it', async () => {
  await renderList();
  expect(await screen.findByText(t.emptyTitle)).toBeTruthy();
  expect(screen.getByText(t.emptyMessage)).toBeTruthy();

  await fireEvent.press(screen.getByText(t.createFirst));
  const [plan] = planRepo.list(db);
  expect(plan).toMatchObject({ name: t.newPlanName, color: planColorKeys[0]! });
  expect(router.push).toHaveBeenCalledWith({ pathname: '/plans/[id]', params: { id: plan!.id } });
});

test('card shows count, muscles and opens the editor; FAB picks the next color', async () => {
  const id = planRepo.create(db, { name: 'Push', color: planColorKeys[0]! });
  const bench = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!;
  planRepo.addExercises(db, id, [bench.id]);

  await renderList();
  expect(await screen.findByText('Push')).toBeTruthy();
  expect(screen.getByText(`${t.exerciseCount(1)} · ${t.neverDone}`)).toBeTruthy();
  expect(screen.getByText('Klatka piersiowa')).toBeTruthy();

  await fireEvent.press(screen.getByTestId(`plan-card-${id}`));
  expect(router.push).toHaveBeenLastCalledWith({ pathname: '/plans/[id]', params: { id } });

  await fireEvent.press(screen.getByTestId('plan-add'));
  expect(planRepo.list(db).map((p) => p.color)).toEqual([planColorKeys[0]!, planColorKeys[1]!]);
});

test('menu: duplicate, archive and delete after confirmation', async () => {
  const id = planRepo.create(db, { name: 'Pull', color: planColorKeys[0]! });
  await renderList();
  const openMenu = async () => fireEvent.press(await screen.findByTestId(`plan-menu-${id}`));

  await openMenu();
  pressAlertButton(t.duplicate);
  expect(planRepo.list(db).map((p) => p.name)).toEqual(['Pull', 'Pull (kopia)']);

  await openMenu();
  pressAlertButton(t.archive);
  expect(planRepo.list(db).map((p) => p.name)).toEqual(['Pull (kopia)']);

  await openMenu();
  pressAlertButton(pl.common.delete);
  expect(Alert.alert).toHaveBeenLastCalledWith(t.deleteTitle, t.deleteMessage, expect.anything());
  expect(planRepo.get(db, id)).not.toBeNull(); // not before confirming
  pressAlertButton(pl.common.delete);
  expect(planRepo.get(db, id)).toBeNull();
});
