/** Group labels: A, B, C … (then G27, G28 … — nobody has 27 supersets in one workout). */
const labelFor = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : `G${i + 1}`);

/**
 * A group is a run of ≥ 2 neighbouring exercises. A label that got torn apart is judged run by
 * run: a run of ≥ 2 stays a group, a lone exercise loses it. Labels are renumbered A, B, C … in
 * order of appearance. Call after every reorder / removal.
 */
export function normalizeSupersetGroups<T extends { id: string; supersetGroup: string | null }>(
  ordered: readonly T[],
): T[] {
  type Run = { label: string; start: number; end: number };
  const runs: Run[] = [];
  ordered.forEach((x, i) => {
    const label = x.supersetGroup;
    if (label == null) return;
    const last = runs.at(-1);
    if (last && last.label === label && last.end === i - 1) last.end = i;
    else runs.push({ label, start: i, end: i });
  });
  const next: (string | null)[] = ordered.map(() => null);
  let n = 0;
  for (const r of runs) {
    if (r.end === r.start) continue; // a single exercise is no group
    const label = labelFor(n++);
    for (let i = r.start; i <= r.end; i++) next[i] = label;
  }
  return ordered.map((x, i) =>
    x.supersetGroup === next[i] ? x : { ...x, supersetGroup: next[i]! },
  );
}

/** "A1", "A2", "B1" … per exercise id; exercises outside a group get no label. */
export function supersetLabels(
  ordered: readonly { id: string; supersetGroup: string | null }[],
): Map<string, string> {
  const out = new Map<string, string>();
  const seen = new Map<string, number>();
  for (const x of ordered) {
    if (x.supersetGroup == null) continue;
    const n = (seen.get(x.supersetGroup) ?? 0) + 1;
    seen.set(x.supersetGroup, n);
    out.set(x.id, `${x.supersetGroup}${n}`);
  }
  return out;
}

/**
 * Sets are matched across a superset by `setIndex`, so for a working-set table pass the ordinal
 * among WORKING sets (warm-ups are not part of the rounds).
 */
export type StepExercise = {
  sessionExerciseId: string;
  supersetGroup: string | null;
  restSec: number;
  sets: { id: string; setIndex: number; isCompleted: boolean }[];
};
export type StepFocus = { sessionExerciseId: string; setIndex: number };

const firstIncomplete = (
  e: StepExercise,
  done: (id: string, completed: boolean) => boolean,
): StepFocus | null => {
  const s = e.sets.find((x) => !done(x.id, x.isCompleted));
  return s ? { sessionExerciseId: e.sessionExerciseId, setIndex: s.setIndex } : null;
};

/**
 * What happens after a set is completed.
 * - normal exercise: its own rest, focus = its next unfinished set (else the next exercise's);
 * - superset, more exercises left in this round: no rest, focus = the next exercise of the group
 *   (same round);
 * - superset, last exercise of the round: rest = the longest rest in the group, focus = the first
 *   exercise of the next round (or whatever is next once the group is finished).
 */
export function nextStepAfterSet(
  structure: readonly StepExercise[],
  completedSetId: string,
): { restSec: number | null; focus: StepFocus | null } {
  const ei = structure.findIndex((e) => e.sets.some((s) => s.id === completedSetId));
  const exercise = structure[ei];
  const set = exercise?.sets.find((s) => s.id === completedSetId);
  if (!exercise || !set) return { restSec: null, focus: null };
  const done = (id: string, completed: boolean) => completed || id === completedSetId;

  const firstAfter = (from: number) => {
    for (let i = from; i < structure.length; i++) {
      const f = firstIncomplete(structure[i]!, done);
      if (f) return f;
    }
    return null;
  };

  if (exercise.supersetGroup == null) {
    return {
      restSec: exercise.restSec,
      focus: firstIncomplete(exercise, done) ?? firstAfter(ei + 1),
    };
  }

  const members = structure.filter((e) => e.supersetGroup === exercise.supersetGroup);
  const m = members.indexOf(exercise);
  const round = set.setIndex;
  const atRound = (e: StepExercise, r: number) =>
    e.sets.find((s) => s.setIndex === r && !done(s.id, s.isCompleted));

  // rest of this round: the following members first, then (if done out of order) the earlier ones
  for (const e of [...members.slice(m + 1), ...members.slice(0, m)]) {
    if (atRound(e, round)) {
      return { restSec: null, focus: { sessionExerciseId: e.sessionExerciseId, setIndex: round } };
    }
  }

  const restSec = Math.max(...members.map((e) => e.restSec));
  const nextRound = members.find((e) => atRound(e, round + 1));
  if (nextRound) {
    return {
      restSec,
      focus: { sessionExerciseId: nextRound.sessionExerciseId, setIndex: round + 1 },
    };
  }
  const leftover = members.map((e) => firstIncomplete(e, done)).find((f) => f != null) ?? null;
  const lastMember = structure.indexOf(members.at(-1)!);
  return { restSec, focus: leftover ?? firstAfter(lastMember + 1) };
}

/**
 * The set to do next regardless of what was done last: normal exercises in order, supersets
 * round by round (lowest unfinished round first, then group order).
 */
export function nextWorkingSet(
  structure: readonly {
    sessionExerciseId: string;
    supersetGroup: string | null;
    sets: { setIndex: number; isCompleted: boolean }[];
  }[],
): StepFocus | null {
  for (let i = 0; i < structure.length; i++) {
    const e = structure[i]!;
    const group = e.supersetGroup;
    if (group == null) {
      const s = e.sets.find((x) => !x.isCompleted);
      if (s) return { sessionExerciseId: e.sessionExerciseId, setIndex: s.setIndex };
      continue;
    }
    let j = i;
    while (j + 1 < structure.length && structure[j + 1]!.supersetGroup === group) j++;
    const members = structure.slice(i, j + 1);
    let best: (StepFocus & { order: number }) | null = null;
    members.forEach((mem, order) => {
      const s = mem.sets.filter((x) => !x.isCompleted).sort((a, b) => a.setIndex - b.setIndex)[0];
      if (!s) return;
      if (!best || s.setIndex < best.setIndex) {
        best = { sessionExerciseId: mem.sessionExerciseId, setIndex: s.setIndex, order };
      }
    });
    if (best) {
      const { sessionExerciseId, setIndex } = best as StepFocus;
      return { sessionExerciseId, setIndex };
    }
    i = j;
  }
  return null;
}
