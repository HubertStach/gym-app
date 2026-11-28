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
