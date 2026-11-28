import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Text } from 'react-native';

import { pl } from '@/i18n/pl';

import { NumberField } from '../NumberField';

async function setup(props: { value?: number | null; allowNegative?: boolean } = {}) {
  const onChangeValue = jest.fn();
  await render(
    <NumberField
      testID="nf"
      value={props.value ?? null}
      allowNegative={props.allowNegative}
      onChangeValue={onChangeValue}
    />,
  );
  const input = screen.getByTestId('nf');
  const type = async (text: string) => {
    await fireEvent.changeText(input, text);
    await fireEvent(input, 'blur');
  };
  return { onChangeValue, input, type };
}

test('shows value with a Polish decimal comma', async () => {
  const { input } = await setup({ value: 82.5 });
  expect(input.props.value).toBe('82,5');
});

test.each([
  ['82,5', 82.5],
  ['82.5', 82.5],
  ['100', 100],
])('commits %p as %p on blur', async (text, expected) => {
  const { onChangeValue, type } = await setup();
  await type(text);
  expect(onChangeValue).toHaveBeenCalledWith(expected);
});

test('clearing the field commits null', async () => {
  const { onChangeValue, type } = await setup({ value: 80 });
  await type('');
  expect(onChangeValue).toHaveBeenCalledWith(null);
});

test('garbage reverts to previous value and shows an error', async () => {
  const { onChangeValue, input, type } = await setup({ value: 80 });
  await type('abc');
  expect(onChangeValue).not.toHaveBeenCalled();
  expect(input.props.value).toBe('80');
  expect(screen.getByText(pl.common.invalidNumber)).toBeTruthy();
});

test('negative is rejected by default', async () => {
  const { onChangeValue, type } = await setup();
  await type('-5');
  expect(onChangeValue).not.toHaveBeenCalled();
});

test('negative is accepted with allowNegative', async () => {
  const { onChangeValue, type } = await setup({ allowNegative: true });
  await type('-2,5');
  expect(onChangeValue).toHaveBeenCalledWith(-2.5);
});

test('commitOn="change" commits valid keystrokes and keeps the typed text', async () => {
  function Controlled() {
    const [v, setV] = useState<number | null>(null);
    return (
      <>
        <NumberField testID="nf" value={v} onChangeValue={setV} commitOn="change" />
        <Text testID="out">{String(v)}</Text>
      </>
    );
  }
  await render(<Controlled />);
  const input = screen.getByTestId('nf');
  await fireEvent.changeText(input, '82');
  expect(screen.getByTestId('out')).toHaveTextContent('82');
  await fireEvent.changeText(input, '82,');
  expect(input.props.value).toBe('82,'); // not reformatted while typing
  await fireEvent.changeText(input, '82,5');
  expect(screen.getByTestId('out')).toHaveTextContent('82.5');
  await fireEvent.changeText(input, '');
  expect(screen.getByTestId('out')).toHaveTextContent('null');
});

test('external value change updates the text', async () => {
  const { rerender } = await render(
    <NumberField testID="nf" value={80} onChangeValue={() => {}} />,
  );
  await rerender(<NumberField testID="nf" value={77.5} onChangeValue={() => {}} />);
  expect(screen.getByTestId('nf').props.value).toBe('77,5');
});

test('unchanged value does not fire onChangeValue', async () => {
  const { onChangeValue, type } = await setup({ value: 80 });
  await type('80,0');
  expect(onChangeValue).not.toHaveBeenCalled();
});
