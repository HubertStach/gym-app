import { buildLiveContent, hexToArgb, type LiveSession, type LiveSet } from '../liveContent';

const t = {
  defaultTitle: 'Trening',
  progress: (d: number, n: number, m: number) => `${d}/${n} serii · ${m} min`,
  next: (l: string) => `Następnie: ${l}`,
  repsOnly: (r: number) => `${r} powt.`,
  seconds: (s: number) => `${s} s`,
};
const set = (p: Partial<LiveSet> = {}): LiveSet => ({
  kind: 'working',
  isCompleted: false,
  weightKg: 80,
  reps: 8,
  durationSec: null,
  ...p,
});
const session = (
  exercises: LiveSession['exercises'],
  p: Partial<LiveSession> = {},
): LiveSession => ({
  planName: 'Push',
  startedAt: 0,
  unit: 'kg',
  exercises,
  ...p,
});
const NOW = 42 * 60_000 + 5_000;

test('title, progress over working sets only, next = first unfinished working set', () => {
  const c = buildLiveContent(
    session([
      {
        name: 'Wyciskanie',
        sets: [
          set({ kind: 'warmup', weightKg: 40 }),
          set({ isCompleted: true }),
          set({ isCompleted: true }),
          set({ weightKg: 82.5, reps: 6 }),
        ],
      },
      { name: 'Rozpiętki', sets: [set({ weightKg: 20, reps: 12 })] },
    ]),
    NOW,
    t,
  );
  expect(c).toEqual({
    title: 'Push',
    subtitle: '2/4 serii · 42 min',
    nextLabel: 'Następnie: Wyciskanie · 82,5 kg × 6',
  });
});

test('no plan → default title; all done → no next; empty workout', () => {
  const all = buildLiveContent(
    session([{ name: 'A', sets: [set({ isCompleted: true })] }], { planName: null }),
    NOW,
    t,
  );
  expect(all).toEqual({ title: 'Trening', subtitle: '1/1 serii · 42 min', nextLabel: null });
  expect(buildLiveContent(session([]), NOW, t).subtitle).toBe('0/0 serii · 42 min');
});

test('next label formats by set type; warm-ups are skipped; unit follows the setting', () => {
  const next = (s: LiveSet, unit: 'kg' | 'lb' = 'kg') =>
    buildLiveContent(session([{ name: 'X', sets: [set({ kind: 'warmup' }), s] }], { unit }), 0, t)
      .nextLabel;
  expect(next(set({ weightKg: 0, reps: 10 }))).toBe('Następnie: X · 10 powt.');
  expect(next(set({ weightKg: null, reps: null, durationSec: 45 }))).toBe('Następnie: X · 45 s');
  expect(next(set({ weightKg: null, reps: null }))).toBe('Następnie: X');
  expect(next(set({ weightKg: 100, reps: 5 }), 'lb')).toBe('Następnie: X · 220,46 lb × 5');
});

test('minutes never negative; hexToArgb', () => {
  expect(buildLiveContent(session([], { startedAt: 10_000 }), 0, t).subtitle).toBe(
    '0/0 serii · 0 min',
  );
  expect(hexToArgb('#FF8A3D')).toBe(0xffff8a3d);
});

test('superset: next label goes round by round, not exercise by exercise', () => {
  const s = (isCompleted: boolean) => set({ isCompleted });
  const live = (a: boolean[], b: boolean[]) =>
    buildLiveContent(
      session([
        { name: 'Wyciskanie', supersetGroup: 'A', sets: a.map(s) },
        { name: 'Wiosłowanie', supersetGroup: 'A', sets: b.map(s) },
        { name: 'Plank', sets: [s(false)] },
      ]),
      NOW,
      t,
    );
  // A1 set 1 done → A2 set 1 (not A1 set 2)
  expect(live([true, false], [false, false]).nextLabel).toBe('Następnie: Wiosłowanie · 80 kg × 8');
  // round 1 done → back to A1 set 2
  expect(live([true, false], [true, false]).nextLabel).toBe('Następnie: Wyciskanie · 80 kg × 8');
  // superset finished → the next exercise
  expect(live([true, true], [true, true]).nextLabel).toBe('Następnie: Plank · 80 kg × 8');
});
