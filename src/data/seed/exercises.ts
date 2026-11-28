import type { Equipment, TrackingType } from '../types';

export type SeedExercise = {
  seedKey: string;
  name: string;
  trackingType: TrackingType;
  equipment: Equipment;
  primary: string[];
  secondary: string[];
};

const WR = 'weight_reps';
const BW = 'bodyweight_reps';
const D = 'duration';
const DD = 'distance_duration';

// prettier-ignore
const rows: [string, string, TrackingType, Equipment, string[], string[]][] = [
  ['bench_press', 'Wyciskanie sztangi na ławce płaskiej', WR, 'barbell', ['chest'], ['triceps', 'front_delts']],
  ['incline_bench_press', 'Wyciskanie sztangi na ławce skośnej', WR, 'barbell', ['chest'], ['front_delts', 'triceps']],
  ['db_bench_press', 'Wyciskanie hantli na ławce płaskiej', WR, 'dumbbell', ['chest'], ['triceps', 'front_delts']],
  ['incline_db_press', 'Wyciskanie hantli na ławce skośnej', WR, 'dumbbell', ['chest'], ['front_delts', 'triceps']],
  ['db_fly', 'Rozpiętki z hantlami', WR, 'dumbbell', ['chest'], ['front_delts']],
  ['cable_crossover', 'Krzyżowanie linek wyciągu', WR, 'cable', ['chest'], ['front_delts']],
  ['push_up', 'Pompki', BW, 'bodyweight', ['chest'], ['triceps', 'front_delts', 'abs']],
  ['dips', 'Pompki na poręczach (dipy)', BW, 'bodyweight', ['chest', 'triceps'], ['front_delts']],
  ['pull_up', 'Podciąganie nachwytem', BW, 'bodyweight', ['lats'], ['biceps', 'upper_back', 'forearms']],
  ['chin_up', 'Podciąganie podchwytem', BW, 'bodyweight', ['lats', 'biceps'], ['upper_back']],
  ['lat_pulldown', 'Ściąganie drążka wyciągu górnego', WR, 'cable', ['lats'], ['biceps', 'upper_back']],
  ['barbell_row', 'Wiosłowanie sztangą w opadzie', WR, 'barbell', ['upper_back', 'lats'], ['biceps', 'rear_delts', 'lower_back']],
  ['db_row', 'Wiosłowanie hantlem jednorącz', WR, 'dumbbell', ['lats', 'upper_back'], ['biceps', 'rear_delts']],
  ['seated_cable_row', 'Przyciąganie linki wyciągu dolnego siedząc', WR, 'cable', ['upper_back', 'lats'], ['biceps']],
  ['deadlift', 'Martwy ciąg klasyczny', WR, 'barbell', ['hamstrings', 'glutes', 'lower_back'], ['traps', 'quads', 'forearms']],
  ['barbell_shrug', 'Szrugsy ze sztangą', WR, 'barbell', ['traps'], ['forearms']],
  ['face_pull', 'Face pull', WR, 'cable', ['rear_delts'], ['upper_back', 'traps']],
  ['back_extension', 'Wyprosty tułowia (hyperextension)', BW, 'bodyweight', ['lower_back'], ['glutes', 'hamstrings']],
  ['overhead_press', 'Wyciskanie żołnierskie (OHP)', WR, 'barbell', ['front_delts'], ['side_delts', 'triceps']],
  ['seated_db_press', 'Wyciskanie hantli nad głowę siedząc', WR, 'dumbbell', ['front_delts'], ['side_delts', 'triceps']],
  ['lateral_raise', 'Unoszenie hantli bokiem', WR, 'dumbbell', ['side_delts'], []],
  ['reverse_fly', 'Odwrotne rozpiętki', WR, 'dumbbell', ['rear_delts'], ['upper_back']],
  ['barbell_curl', 'Uginanie ramion ze sztangą', WR, 'barbell', ['biceps'], ['forearms']],
  ['hammer_curl', 'Uginanie ramion z hantlami chwytem młotkowym', WR, 'dumbbell', ['biceps'], ['forearms']],
  ['preacher_curl', 'Uginanie ramion na modlitewniku', WR, 'barbell', ['biceps'], []],
  ['triceps_pushdown', 'Prostowanie ramion na wyciągu górnym', WR, 'cable', ['triceps'], []],
  ['skull_crusher', 'Wyciskanie francuskie leżąc', WR, 'barbell', ['triceps'], []],
  ['close_grip_bench', 'Wyciskanie sztangi wąsko', WR, 'barbell', ['triceps'], ['chest', 'front_delts']],
  ['back_squat', 'Przysiad ze sztangą na plecach', WR, 'barbell', ['quads', 'glutes'], ['adductors', 'lower_back', 'hamstrings']],
  ['front_squat', 'Przysiad przedni', WR, 'barbell', ['quads'], ['glutes', 'abs']],
  ['leg_press', 'Wypychanie nogami na suwnicy', WR, 'machine', ['quads', 'glutes'], ['adductors']],
  ['db_lunge', 'Wykroki z hantlami', WR, 'dumbbell', ['quads', 'glutes'], ['hamstrings', 'adductors']],
  ['bulgarian_split_squat', 'Przysiad bułgarski', WR, 'dumbbell', ['quads', 'glutes'], ['adductors']],
  ['romanian_deadlift', 'Rumuński martwy ciąg', WR, 'barbell', ['hamstrings', 'glutes'], ['lower_back']],
  ['leg_curl', 'Uginanie nóg na maszynie', WR, 'machine', ['hamstrings'], []],
  ['leg_extension', 'Prostowanie nóg na maszynie', WR, 'machine', ['quads'], []],
  ['hip_thrust', 'Hip thrust ze sztangą', WR, 'barbell', ['glutes'], ['hamstrings']],
  ['standing_calf_raise', 'Wspięcia na palce stojąc', WR, 'machine', ['calves'], []],
  ['hip_abduction', 'Odwodzenie nóg na maszynie', WR, 'machine', ['abductors'], ['glutes']],
  ['hip_adduction', 'Przywodzenie nóg na maszynie', WR, 'machine', ['adductors'], []],
  ['plank', 'Deska (plank)', D, 'bodyweight', ['abs'], ['obliques']],
  ['hanging_leg_raise', 'Unoszenie nóg w zwisie', BW, 'bodyweight', ['abs'], ['obliques', 'forearms']],
  ['cable_crunch', 'Spięcia brzucha na wyciągu (allahy)', WR, 'cable', ['abs'], []],
  ['russian_twist', 'Russian twist', BW, 'bodyweight', ['obliques'], ['abs']],
  ['ab_wheel', 'Kółko do brzucha (rollout)', BW, 'other', ['abs'], ['lower_back']],
  ['treadmill', 'Bieżnia', DD, 'machine', ['cardio'], []],
  ['stationary_bike', 'Rower stacjonarny', DD, 'machine', ['cardio'], []],
  ['rowing_machine', 'Wioślarz (ergometr)', DD, 'machine', ['cardio'], ['upper_back', 'lats']],
];

export const seedExercises: SeedExercise[] = rows.map(
  ([seedKey, name, trackingType, equipment, primary, secondary]) => ({
    seedKey,
    name,
    trackingType,
    equipment,
    primary,
    secondary,
  }),
);
