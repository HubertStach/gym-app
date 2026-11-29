import WorkoutLive from '@modules/workout-live';

test('native module is mocked in Jest; getState starts hidden', () => {
  expect(WorkoutLive.getState()).toEqual({
    mode: 'hidden',
    restEndsAt: null,
    lastNativeActionAt: 0,
  });
  WorkoutLive.hide();
  expect(WorkoutLive.hide).toHaveBeenCalled();
});
