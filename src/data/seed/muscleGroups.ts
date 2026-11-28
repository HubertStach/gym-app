import type { NewMuscleGroup } from '../types';

type Region = NewMuscleGroup['region'];

const groups: [id: string, namePl: string, region: Region][] = [
  ['chest', 'Klatka piersiowa', 'upper'],
  ['lats', 'Najszersze grzbietu', 'upper'],
  ['upper_back', 'Środek pleców', 'upper'],
  ['traps', 'Czworoboczne/kaptury', 'upper'],
  ['lower_back', 'Prostowniki grzbietu', 'core'],
  ['front_delts', 'Barki – przód', 'upper'],
  ['side_delts', 'Barki – bok', 'upper'],
  ['rear_delts', 'Barki – tył', 'upper'],
  ['biceps', 'Biceps', 'upper'],
  ['triceps', 'Triceps', 'upper'],
  ['forearms', 'Przedramiona', 'upper'],
  ['abs', 'Brzuch', 'core'],
  ['obliques', 'Skośne brzucha', 'core'],
  ['glutes', 'Pośladki', 'lower'],
  ['quads', 'Czworogłowe ud', 'lower'],
  ['hamstrings', 'Dwugłowe ud', 'lower'],
  ['adductors', 'Przywodziciele', 'lower'],
  ['abductors', 'Odwodziciele', 'lower'],
  ['calves', 'Łydki', 'lower'],
  ['cardio', 'Kondycja', 'other'],
];

export const seedMuscleGroups: NewMuscleGroup[] = groups.map(([id, namePl, region], i) => ({
  id,
  namePl,
  region,
  sortOrder: i,
}));
