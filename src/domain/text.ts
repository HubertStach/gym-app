/** Lowercase, trimmed, without diacritics: "Ściąganie" → "sciaganie", "Łydki" → "lydki". */
export function normalizeForSearch(s: string): string {
  return (
    s
      .toLocaleLowerCase('pl')
      // ł/Ł has no Unicode decomposition, so NFD alone would keep it.
      .replace(/ł/g, 'l')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim()
  );
}

/** Polish plural form: 1 ćwiczenie, 2–4 / 22–24 ćwiczenia, 0 / 5–21 / 25… ćwiczeń. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const d = n % 10;
  const dd = n % 100;
  return d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? few : many;
}
