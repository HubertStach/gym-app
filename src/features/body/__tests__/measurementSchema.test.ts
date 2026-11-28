import { pl } from '@/i18n/pl';

import { makeMeasurementSchema, type MeasurementFormValues } from '../measurementSchema';

const schema = makeMeasurementSchema('2026-11-28');
const e = pl.body.errors;
const empty: MeasurementFormValues = {
  date: '28.11.2026',
  weightKg: null,
  bodyFatPct: null,
  waistCm: null,
  chestCm: null,
  hipsCm: null,
  armCm: null,
  thighCm: null,
  note: '',
};
const messages = (v: Partial<MeasurementFormValues>) => {
  const r = schema.safeParse({ ...empty, ...v });
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

test('requires at least one value', () => {
  expect(messages({})).toEqual([e.atLeastOne]);
  expect(messages({ note: 'only a note' })).toEqual([e.atLeastOne]);
  expect(messages({ waistCm: 84 })).toEqual([]);
  expect(messages({ weightKg: 82.5 })).toEqual([]);
});

test.each([
  [{ weightKg: 29 }, e.weightRange],
  [{ bodyFatPct: 71 }, e.bodyFatRange],
  [{ thighCm: 5 }, e.circumferenceRange],
  [{ weightKg: 80, date: '2026-11-28' }, e.dateInvalid],
  [{ weightKg: 80, date: '29.11.2026' }, e.dateFuture],
])('%p → %p', (patch, message) => {
  expect(messages(patch)).toContain(message);
});
