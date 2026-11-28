import { normalizeForSearch } from '../text';

test.each([
  ['Wyciskanie', 'wyciskanie'],
  ['Ściąganie drążka', 'sciaganie drazka'],
  ['ŁYDKI', 'lydki'],
  ['Wspięcia na palce', 'wspiecia na palce'],
  ['  Żółć  ', 'zolc'],
  ['Przysiad bułgarski', 'przysiad bulgarski'],
  ['', ''],
])('%p → %p', (input, expected) => {
  expect(normalizeForSearch(input)).toBe(expected);
});

test('query matches regardless of case and diacritics', () => {
  expect(normalizeForSearch('Ściąganie drążka').includes(normalizeForSearch('sciag'))).toBe(true);
  expect(normalizeForSearch('Wyciskanie').includes(normalizeForSearch('wyciskanie'))).toBe(true);
});
