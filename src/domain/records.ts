import { effectiveLoadKg, type TrackingType } from './load';
import { estimate1RM } from './oneRepMax';
import { setVolumeKg } from './stats';

export type RecordType =
  'max_weight' | 'max_e1rm' | 'max_reps' | 'max_duration' | 'max_session_volume';
export const RECORD_TYPES: readonly RecordType[] = [
  'max_weight',
  'max_e1rm',
  'max_reps',
  'max_duration',
  'max_session_volume',
];

/** One completed working set of one exercise, with its session context. */
export type ExerciseSetHistory = {
  sessionId: string;
  date: string;
  trackingType: TrackingType;
  bodyweightKg: number | null;
  weightKg: number | null;
  reps: number | null;
  durationSec: number | null;
};
export type RecordValue = { value: number; sessionId: string; date: string };
export type Records = Record<RecordType, RecordValue | null>;
export type NewRecord = { type: RecordType; value: number; previous: number };

const better = (cur: RecordValue | null, value: number | null, h: ExerciseSetHistory) =>
  value != null && value > 0 && (!cur || value > cur.value)
    ? { value, sessionId: h.sessionId, date: h.date }
    : cur;

/**
 * Bests over the history. max_weight = heaviest weight entered (bodyweight: extra load);
 * max_e1rm from the effective load (bodyweight + extra), so it needs the bodyweight;
 * max_duration for time-based exercises; max_session_volume = best session total.
 */
export function computeRecords(history: readonly ExerciseSetHistory[]): Records {
  const r: Records = {
    max_weight: null,
    max_e1rm: null,
    max_reps: null,
    max_duration: null,
    max_session_volume: null,
  };
  const volume = new Map<string, { v: number; h: ExerciseSetHistory }>();
  for (const h of history) {
    const hasReps = h.trackingType === 'weight_reps' || h.trackingType === 'bodyweight_reps';
    if (hasReps && h.reps) {
      r.max_weight = better(r.max_weight, h.weightKg, h);
      r.max_reps = better(r.max_reps, h.reps, h);
      const load = effectiveLoadKg(h.trackingType, h, h.bodyweightKg);
      r.max_e1rm = better(r.max_e1rm, load == null ? null : estimate1RM(load, h.reps), h);
      const v = setVolumeKg(h, h.trackingType, h.bodyweightKg);
      const cur = volume.get(h.sessionId);
      volume.set(h.sessionId, { v: (cur?.v ?? 0) + v, h: cur?.h ?? h });
    }
    if (h.trackingType === 'duration' || h.trackingType === 'distance_duration') {
      r.max_duration = better(r.max_duration, h.durationSec, h);
    }
  }
  for (const { v, h } of volume.values()) r.max_session_volume = better(r.max_session_volume, v, h);
  return r;
}

/**
 * Records the session beats (strictly). First-ever performance sets no records — there
 * is nothing to beat, and a trophy for every first exercise would be noise.
 */
export function detectNewRecords(
  before: readonly ExerciseSetHistory[],
  session: readonly ExerciseSetHistory[],
): NewRecord[] {
  const prev = computeRecords(before);
  const now = computeRecords(session);
  const out: NewRecord[] = [];
  for (const type of RECORD_TYPES) {
    const p = prev[type];
    const n = now[type];
    if (p && n && n.value > p.value) out.push({ type, value: n.value, previous: p.value });
  }
  return out;
}

/**
 * Ids of sessions that set at least one record (vs that exercise's earlier sessions).
 * `history` must be ordered by session start; sets of one exercise in a session must be
 * contiguous per exercise (any order across exercises).
 */
export function sessionsWithNewRecords(
  history: readonly (ExerciseSetHistory & { exerciseId: string })[],
): Set<string> {
  const byExercise = new Map<string, Map<string, ExerciseSetHistory[]>>();
  for (const h of history) {
    const sessions = byExercise.get(h.exerciseId) ?? new Map<string, ExerciseSetHistory[]>();
    sessions.set(h.sessionId, [...(sessions.get(h.sessionId) ?? []), h]);
    byExercise.set(h.exerciseId, sessions);
  }
  const out = new Set<string>();
  for (const sessions of byExercise.values()) {
    let best: Records | null = null; // running bests before the current session
    for (const [sessionId, sets] of sessions) {
      const now = computeRecords(sets);
      if (best) {
        for (const type of RECORD_TYPES) {
          const p = best[type];
          const n = now[type];
          if (p && n && n.value > p.value) out.add(sessionId);
          if (n && (!p || n.value > p.value)) best[type] = n;
        }
      } else {
        best = now;
      }
    }
  }
  return out;
}
