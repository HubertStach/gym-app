import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { pl } from '@/i18n/pl';
import { useWorkoutUiStore } from '@/stores/workoutUiStore';

import { RestTimerBar } from '../RestTimerBar';

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
}));

const t = pl.workout.rest;
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const renderBar = () =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <RestTimerBar />
    </SafeAreaProvider>,
  );
const tick = (ms: number) => act(() => jest.advanceTimersByTime(ms));
const remaining = () => screen.getByTestId('rest-remaining');

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 10, 29, 18) });
  jest.clearAllMocks();
  useWorkoutUiStore.getState().skip();
});
afterEach(() => jest.useRealTimers());

test('hidden without a timer', async () => {
  await renderBar();
  expect(screen.queryByTestId('rest-timer')).toBeNull();
});

test('counts down, adjusts ±15 s, vibrates at zero and hides after 3 s', async () => {
  await renderBar();
  await act(() => useWorkoutUiStore.getState().start(60, Date.now()));
  expect(remaining()).toHaveTextContent('1:00');

  await tick(30_000);
  expect(remaining()).toHaveTextContent('0:30');
  await fireEvent.press(screen.getByLabelText(t.plusLabel));
  expect(remaining()).toHaveTextContent('0:45');
  await fireEvent.press(screen.getByLabelText(t.minusLabel));
  await fireEvent.press(screen.getByLabelText(t.minusLabel));
  await fireEvent.press(screen.getByLabelText(t.minusLabel)); // would be −15 s → clamps to 0
  expect(remaining()).toHaveTextContent('0:00');
  await tick(250);
  expect(screen.getByText(t.done)).toBeTruthy();
  expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);

  await tick(3_000);
  expect(screen.queryByTestId('rest-timer')).toBeNull();
  expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
});

test('right after returning from background (time jumped, no ticks)', async () => {
  await renderBar();
  await act(() => useWorkoutUiStore.getState().start(120, Date.now()));
  jest.setSystemTime(Date.now() + 70_000); // app suspended: clock moved, timers did not run
  await tick(250);
  expect(remaining()).toHaveTextContent('0:50');
});

test('skip hides the bar', async () => {
  await renderBar();
  await act(() => useWorkoutUiStore.getState().start(90, Date.now()));
  await fireEvent.press(screen.getByTestId('rest-skip'));
  expect(screen.queryByTestId('rest-timer')).toBeNull();
});
