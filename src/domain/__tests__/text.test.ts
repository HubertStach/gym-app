import { normalizeForSearch, plural } from '../text';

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

test.each([
  [0, 'many'],
  [1, 'one'],
  [2, 'few'],
  [4, 'few'],
  [5, 'many'],
  [12, 'many'],
  [14, 'many'],
  [21, 'many'],
  [22, 'few'],
  [112, 'many'],
  [124, 'few'],
])('plural(%p) → %p', (n, expected) => {
  expect(plural(n, 'one', 'few', 'many')).toBe(expected);
});
