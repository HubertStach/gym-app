import { render, screen } from '@testing-library/react-native';

import { pl } from '@/i18n/pl';

import { genderForSex, MuscleLegend, MuscleMap } from '..';

test('renders for empty data (both sides, no highlighted parts)', async () => {
  await render(<MuscleMap testID="map" data={[]} mode="heat" />);
  expect(screen.getByLabelText(pl.muscleMap.labelEmpty)).toBeTruthy();
  expect(screen.getAllByLabelText(/male-body-(front|back)$/)).toHaveLength(2);
});

test('lists highlighted parts in the accessibility label; single view', async () => {
  await render(
    <MuscleMap
      data={[
        { slug: 'chest', intensity: 2 },
        { slug: 'triceps', intensity: 1 },
      ]}
      mode="exercise"
      view="front"
      gender="female"
    />,
  );
  expect(screen.getByLabelText(pl.muscleMap.label('Klatka piersiowa, Triceps'))).toBeTruthy();
  expect(screen.getAllByLabelText(/female-body-(front|back)$/)).toHaveLength(1);
});

test('legend: exercise vs heat', async () => {
  const { rerender } = await render(<MuscleLegend mode="exercise" />);
  expect(screen.getByText(pl.muscleMap.primary)).toBeTruthy();
  await rerender(<MuscleLegend mode="heat" />);
  expect(screen.getByText('20+')).toBeTruthy();
});

test('genderForSex', async () => {
  expect([
    genderForSex('female'),
    genderForSex('male'),
    genderForSex('other'),
    genderForSex(null),
  ]).toEqual(['female', 'male', 'male', 'male']);
});
