import { act, renderHook } from '@testing-library/react-native';

import { useDebouncedCommit } from '../useDebouncedCommit';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('commits the last value after the delay, flushes on demand and on unmount', async () => {
  const commit = jest.fn();
  const { result, unmount } = await renderHook(() => useDebouncedCommit(commit, 300));

  await act(() => {
    result.current.schedule('a');
    result.current.schedule('ab');
  });
  await act(() => jest.advanceTimersByTime(299));
  expect(commit).not.toHaveBeenCalled();
  await act(() => jest.advanceTimersByTime(1));
  expect(commit).toHaveBeenCalledTimes(1);
  expect(commit).toHaveBeenLastCalledWith('ab');

  await act(() => result.current.schedule('abc'));
  await act(() => result.current.flush());
  expect(commit).toHaveBeenLastCalledWith('abc');
  await act(() => result.current.flush()); // nothing pending
  expect(commit).toHaveBeenCalledTimes(2);

  await act(() => result.current.schedule('abcd'));
  await unmount();
  expect(commit).toHaveBeenLastCalledWith('abcd');
  expect(commit).toHaveBeenCalledTimes(3);
});
