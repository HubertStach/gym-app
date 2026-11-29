import { nextWorkingSet } from './superset';
import { formatWeight, type WeightUnit } from './units';

export type LiveSet = {
  kind: 'warmup' | 'working';
  isCompleted: boolean;
  weightKg: number | null;
  reps: number | null;
  durationSec: number | null;
};
export type LiveSession = {
  planName: string | null;
  /** ms epoch */
  startedAt: number;
  unit: WeightUnit;
  /** In workout order; sets in set order. */
  exercises: { name: string; supersetGroup?: string | null; sets: LiveSet[] }[];
};
/** UI strings (domain stays free of i18n; the caller passes pl.* texts). */
export type LiveTexts = {
  defaultTitle: string;
  progress: (done: number, total: number, minutes: number) => string;
  next: (label: string) => string;
  repsOnly: (reps: number) => string;
  seconds: (sec: number) => string;
};
export type LiveContent = { title: string; subtitle: string; nextLabel: string | null };

function setDetail(set: LiveSet, unit: WeightUnit, t: LiveTexts): string | null {
  if (set.durationSec != null) return t.seconds(set.durationSec);
  if (set.reps == null) return null;
  // weight 0 / null → bodyweight: reps only
  return set.weightKg ? `${formatWeight(set.weightKg, unit)} × ${set.reps}` : t.repsOnly(set.reps);
}

/** Text of the "workout in progress" notification: plan, progress, first unfinished working set. */
export function buildLiveContent(session: LiveSession, now: number, t: LiveTexts): LiveContent {
  const working = session.exercises.flatMap((e) => e.sets.filter((s) => s.kind === 'working'));
  const done = working.filter((s) => s.isCompleted).length;
  const minutes = Math.max(0, Math.floor((now - session.startedAt) / 60_000));

  // supersets go round by round (A1 set 1, A2 set 1, A1 set 2 …), other exercises in order
  const next = nextWorkingSet(
    session.exercises.map((e, i) => ({
      sessionExerciseId: String(i),
      supersetGroup: e.supersetGroup ?? null,
      sets: e.sets
        .filter((s) => s.kind === 'working')
        .map((s, k) => ({ setIndex: k, isCompleted: s.isCompleted })),
    })),
  );
  let nextLabel: string | null = null;
  if (next) {
    const e = session.exercises[Number(next.sessionExerciseId)]!;
    const set = e.sets.filter((s) => s.kind === 'working')[next.setIndex]!;
    const detail = setDetail(set, session.unit, t);
    nextLabel = t.next(detail ? `${e.name} · ${detail}` : e.name);
  }
  return {
    title: session.planName ?? t.defaultTitle,
    subtitle: t.progress(done, working.length, minutes),
    nextLabel,
  };
}

/** "#RRGGBB" → unsigned 0xFFRRGGBB (Android ARGB as a JS number). */
export function hexToArgb(hex: string): number {
  return 0xff000000 + parseInt(hex.slice(1, 7), 16);
}
