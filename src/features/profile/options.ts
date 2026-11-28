import { pl } from '@/i18n/pl';

const p = pl.profile;

export const SEX_OPTIONS = (['male', 'female', 'other'] as const).map((value) => ({
  value,
  label: p.sexOptions[value],
}));

export const GOAL_OPTIONS = (['strength', 'hypertrophy', 'fat_loss', 'general'] as const).map(
  (value) => ({ value, label: p.goalOptions[value] }),
);
