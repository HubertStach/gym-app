import { usePickerStore } from '../pickerStore';

test('result and created id are consumed once', () => {
  const s = usePickerStore.getState();
  expect(s.consume()).toBeNull();
  s.setResult(['a', 'b']);
  expect(usePickerStore.getState().consume()).toEqual(['a', 'b']);
  expect(usePickerStore.getState().consume()).toBeNull();

  s.setCreated('x');
  expect(usePickerStore.getState().consumeCreated()).toBe('x');
  expect(usePickerStore.getState().consumeCreated()).toBeNull();
});
