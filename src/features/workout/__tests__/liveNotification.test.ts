import WorkoutLive from '@modules/workout-live';

import { useWorkoutUiStore } from '@/stores/workoutUiStore';

import { createLiveNotificationSync, type LiveSessionInfo } from '../liveNotification';

const native = WorkoutLive as jest.Mocked<typeof WorkoutLive>;
const INFO: LiveSessionInfo = {
  sessionId: 's1',
  title: 'Push',
  subtitle: '0/6 serii · 0 min',
  nextLabel: 'Następnie: Wyciskanie · 80 kg × 8',
  startedAt: 1_000,
  colorArgb: 0xffff8a3d,
};
let clock = 1_000_000;

function setup() {
  const sync = createLiveNotificationSync({
    native,
    store: useWorkoutUiStore,
    now: () => clock,
    restTitle: 'Przerwa',
  });
  // like the hook: every store change → syncRest
  const unsubscribe = useWorkoutUiStore.subscribe(() => sync.syncRest());
  return { sync, unsubscribe };
}

beforeEach(() => {
  jest.clearAllMocks();
  native.getState.mockReturnValue({ mode: 'hidden', restEndsAt: null, lastNativeActionAt: 0 });
  useWorkoutUiStore.getState().skip();
  clock = 1_000_000;
});

test('session start → showWorkout once; same content is not resent, changed content is', () => {
  const { sync, unsubscribe } = setup();
  sync.setSession(INFO);
  sync.setSession({ ...INFO });
  expect(native.showWorkout).toHaveBeenCalledTimes(1);
  expect(native.showWorkout).toHaveBeenCalledWith({
    sessionId: 's1',
    title: 'Push',
    subtitle: '0/6 serii · 0 min',
    startedAt: 1_000,
    colorArgb: 0xffff8a3d,
  });
  sync.setSession({ ...INFO, subtitle: '1/6 serii · 1 min' });
  expect(native.showWorkout).toHaveBeenCalledTimes(2);
  unsubscribe();
});

test('set completed → startRest with the right endsAt and next label', () => {
  const { sync, unsubscribe } = setup();
  sync.setSession(INFO);
  useWorkoutUiStore.getState().start(90, clock);
  expect(native.startRest).toHaveBeenCalledWith({
    endsAt: clock + 90_000,
    totalSec: 90,
    title: 'Przerwa',
    subtitle: INFO.subtitle,
    nextLabel: INFO.nextLabel,
  });
  unsubscribe();
});

test('+15 / −15 in the app → adjustRest; skip → endRest; a new rest → startRest again', () => {
  const { sync, unsubscribe } = setup();
  sync.setSession(INFO);
  const ui = useWorkoutUiStore.getState();
  ui.start(90, clock);
  ui.adjust(15, clock);
  expect(native.adjustRest).toHaveBeenLastCalledWith(15);
  ui.adjust(-15, clock);
  expect(native.adjustRest).toHaveBeenLastCalledWith(-15);
  clock += 5_123;
  ui.start(60, clock); // next set completed while resting
  expect(native.startRest).toHaveBeenCalledTimes(2);
  ui.skip();
  expect(native.endRest).toHaveBeenCalledTimes(1);
  unsubscribe();
});

test('native skip (lock screen) wins when the app returns: store has no timer, native untouched', () => {
  const { sync, unsubscribe } = setup();
  sync.setSession(INFO);
  useWorkoutUiStore.getState().start(90, clock);
  jest.clearAllMocks();
  clock += 10_000;
  native.getState.mockReturnValue({ mode: 'workout', restEndsAt: null, lastNativeActionAt: clock });
  sync.onForeground();
  expect(useWorkoutUiStore.getState().restEndsAt).toBeNull();
  expect(native.endRest).not.toHaveBeenCalled();
  expect(native.startRest).not.toHaveBeenCalled();
  unsubscribe();
});

test('native +15 event updates the store without echoing adjustRest back', () => {
  const { sync, unsubscribe } = setup();
  sync.setSession(INFO);
  useWorkoutUiStore.getState().start(90, clock);
  const ends = clock + 105_000;
  sync.onAction({ action: 'add15', restEndsAt: ends, at: clock });
  expect(useWorkoutUiStore.getState().restEndsAt).toBe(ends);
  expect(native.adjustRest).not.toHaveBeenCalled();
  sync.onAction({ action: 'skip', restEndsAt: null, at: clock + 1 });
  expect(useWorkoutUiStore.getState().restEndsAt).toBeNull();
  expect(native.endRest).not.toHaveBeenCalled();
  unsubscribe();
});

test('a newer JS change is not overwritten by an older native action', () => {
  const { sync, unsubscribe } = setup();
  sync.setSession(INFO);
  native.getState.mockReturnValue({ mode: 'workout', restEndsAt: null, lastNativeActionAt: clock });
  clock += 5_000;
  useWorkoutUiStore.getState().start(90, clock); // JS acted after the native action
  sync.onForeground();
  expect(useWorkoutUiStore.getState().restEndsAt).toBe(clock + 90_000);
  unsubscribe();
});

test('restDone from native changes nothing (the rest bar handles it)', () => {
  const { sync, unsubscribe } = setup();
  sync.setSession(INFO);
  useWorkoutUiStore.getState().start(90, clock);
  sync.onAction({ action: 'restDone', restEndsAt: null, at: clock + 90_000 });
  expect(useWorkoutUiStore.getState().restEndsAt).toBe(clock + 90_000);
  unsubscribe();
});

test('finishing the workout → hide; no session ever shown → no hide', () => {
  const { sync, unsubscribe } = setup();
  sync.setSession(null);
  expect(native.hide).not.toHaveBeenCalled();
  sync.setSession(INFO);
  sync.setSession(null);
  expect(native.hide).toHaveBeenCalledTimes(1);
  unsubscribe();
});

test('rest started before the notification was shown is started on first show', () => {
  const { sync, unsubscribe } = setup();
  useWorkoutUiStore.getState().start(90, clock);
  sync.setSession(INFO);
  expect(native.startRest).toHaveBeenCalledTimes(1);
  unsubscribe();
});

test('app process died during a rest: the native countdown restores the timer', () => {
  const { sync, unsubscribe } = setup();
  native.getState.mockReturnValue({
    mode: 'rest',
    restEndsAt: clock + 40_000,
    lastNativeActionAt: 0,
  });
  sync.setSession(INFO);
  expect(useWorkoutUiStore.getState().restEndsAt).toBe(clock + 40_000);
  expect(native.startRest).not.toHaveBeenCalled();
  unsubscribe();
});
