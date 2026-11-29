export * from '../WorkoutLive.types';

const WorkoutLive = {
  showWorkout: jest.fn(),
  startRest: jest.fn(),
  adjustRest: jest.fn(),
  endRest: jest.fn(),
  hide: jest.fn(),
  getState: jest.fn(() => ({ mode: 'hidden', restEndsAt: null, lastNativeActionAt: 0 })),
  canPostPromoted: jest.fn(() => false),
  openPromotedSettings: jest.fn(),
  addListener: jest.fn(() => ({ remove: jest.fn() })),
};
export default WorkoutLive;
