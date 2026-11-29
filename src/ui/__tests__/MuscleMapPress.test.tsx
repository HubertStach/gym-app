import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable as MockPressable } from 'react-native';

import { MuscleMap } from '..';

// Real SVG paths lose their handlers in Jest; stub the library to check our wiring.
jest.mock('react-native-body-highlighter', () => ({
  __esModule: true,
  default: ({
    onBodyPartPress,
    side,
  }: {
    onBodyPartPress?: (p: { slug: string }) => void;
    side: string;
  }) => (
    <MockPressable testID={`body-${side}`} onPress={() => onBodyPartPress?.({ slug: 'chest' })} />
  ),
}));

test('pressing a part reports its slug', async () => {
  const onPress = jest.fn();
  await render(<MuscleMap data={[]} mode="exercise" view="front" onMusclePress={onPress} />);
  await fireEvent.press(screen.getByTestId('body-front'));
  expect(onPress).toHaveBeenCalledWith('chest');
});
