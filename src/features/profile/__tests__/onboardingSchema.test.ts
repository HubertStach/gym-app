import { pl } from '@/i18n/pl';

import { makeOnboardingSchema, type OnboardingValues } from '../onboardingSchema';

const schema = makeOnboardingSchema('2026-11-28');
const valid: OnboardingValues = {
  name: 'Ala',
  sex: 'female',
  birthDate: '01.02.1990',
  heightCm: 170,
  weightKg: 60,
  goal: 'general',
  weightUnit: 'kg',
};
const e = pl.profile.errors;

const messages = (v: Partial<OnboardingValues>) => {
  const r = schema.safeParse({ ...valid, ...v });
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

test('valid input parses to numbers', () => {
  const r = schema.parse(valid);
  expect(r.heightCm).toBe(170);
  expect(r.weightKg).toBe(60);
});

test.each([
  [{ name: '' }, e.nameRequired],
  [{ name: '   ' }, e.nameRequired],
  [{ name: 'x'.repeat(41) }, e.nameTooLong],
  [{ heightCm: null }, e.heightRequired],
  [{ heightCm: 99.9 }, e.heightRange],
  [{ heightCm: 251 }, e.heightRange],
  [{ weightKg: null }, e.weightRequired],
  [{ weightKg: 29 }, e.weightRange],
  [{ weightKg: 300.5 }, e.weightRange],
  [{ birthDate: '1990-02-01' }, e.birthDateInvalid],
  [{ birthDate: '31.02.1990' }, e.birthDateInvalid],
  [{ birthDate: '29.11.2026' }, e.birthDateFuture],
])('%p → %p', (patch, message) => {
  expect(messages(patch)).toContain(message);
});

test.each([
  { name: 'x'.repeat(40) },
  { heightCm: 100 },
  { heightCm: 250 },
  { weightKg: 30 },
  { weightKg: 300 },
  { birthDate: '' },
  { birthDate: '28.11.2026' },
  { sex: null, goal: null },
])('boundary %p is accepted', (patch) => {
  expect(messages(patch)).toEqual([]);
});
