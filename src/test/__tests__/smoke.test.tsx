import { render, screen } from '@testing-library/react-native';

import Index from '@/app/(tabs)/index';

test('home screen renders app name', async () => {
  await render(<Index />);
  expect(screen.getByText('GymApp')).toBeTruthy();
});
