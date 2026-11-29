import {
  nextStepAfterSet,
  nextWorkingSet,
  normalizeSupersetGroups,
  supersetLabels,
  type StepExercise,
} from '../superset';

const ex = (id: string, supersetGroup: string | null) => ({ id, supersetGroup });
const groups = (xs: { supersetGroup: string | null }[]) => xs.map((x) => x.supersetGroup);

describe('normalizeSupersetGroups', () => {
  test('valid groups stay; labels are renumbered A, B in order of appearance', () => {
    const out = normalizeSupersetGroups([
      ex('1', 'X'),
      ex('2', 'X'),
      ex('3', null),
      ex('4', 'M'),
      ex('5', 'M'),
      ex('6', 'M'),
    ]);
    expect(groups(out)).toEqual(['A', 'A', null, 'B', 'B', 'B']);
  });

  test('a one-element group disappears (and the labels close up)', () => {
    const out = normalizeSupersetGroups([ex('1', 'A'), ex('2', null), ex('3', 'B'), ex('4', 'B')]);
    expect(groups(out)).toEqual([null, null, 'A', 'A']);
  });

  test('a torn group is judged run by run: pairs stay, lone exercises lose the group', () => {
    // A A moved apart: [A, x, A]
    expect(groups(normalizeSupersetGroups([ex('1', 'A'), ex('2', null), ex('3', 'A')]))).toEqual([
      null,
      null,
      null,
    ]);
    // a trio with its first member moved away leaves a pair (and a lone exercise) of one label
    expect(
      groups(normalizeSupersetGroups([ex('1', 'A'), ex('2', 'B'), ex('3', 'A'), ex('4', 'A')])),
    ).toEqual([null, null, 'A', 'A']);
    // two pairs of the same label separated by another exercise become two groups
    expect(
      groups(
        normalizeSupersetGroups([
          ex('1', 'A'),
          ex('2', 'A'),
          ex('3', null),
          ex('4', 'A'),
          ex('5', 'A'),
        ]),
      ),
    ).toEqual(['A', 'A', null, 'B', 'B']);
  });

  test('does not mutate the input, keeps other fields, returns same objects when unchanged', () => {
    const input = [
      { id: '1', supersetGroup: 'A', name: 'x' },
      { id: '2', supersetGroup: 'A', name: 'y' },
    ];
    const out = normalizeSupersetGroups(input);
    expect(out[0]).toBe(input[0]);
    const renamed = normalizeSupersetGroups([
      { id: '1', supersetGroup: 'Q', name: 'x' },
      { id: '2', supersetGroup: 'Q', name: 'y' },
    ]);
    expect(renamed.map((x) => [x.supersetGroup, x.name])).toEqual([
      ['A', 'x'],
      ['A', 'y'],
    ]);
    expect(input[0]!.supersetGroup).toBe('A');
  });

  test('empty list and no groups', () => {
    expect(normalizeSupersetGroups([])).toEqual([]);
    expect(groups(normalizeSupersetGroups([ex('1', null), ex('2', null)]))).toEqual([null, null]);
  });
});

test('supersetLabels: A1, A2, B1; no label outside a group', () => {
  const labels = supersetLabels([
    ex('a', 'A'),
    ex('b', 'A'),
    ex('c', null),
    ex('d', 'B'),
    ex('e', 'B'),
  ]);
  expect([...labels]).toEqual([
    ['a', 'A1'],
    ['b', 'A2'],
    ['d', 'B1'],
    ['e', 'B2'],
  ]);
});

const e = (id: string, group: string | null, restSec: number, done: boolean[]): StepExercise => ({
  sessionExerciseId: id,
  supersetGroup: group,
  restSec,
  sets: done.map((isCompleted, i) => ({ id: `${id}-${i}`, setIndex: i, isCompleted })),
});

describe('nextStepAfterSet', () => {
  test('no superset: own rest, next unfinished set of the same exercise', () => {
    const s = [e('sq', null, 180, [false, false, false]), e('rd', null, 90, [false, false])];
    expect(nextStepAfterSet(s, 'sq-0')).toEqual({
      restSec: 180,
      focus: { sessionExerciseId: 'sq', setIndex: 1 },
    });
  });

  test('no superset: last set → first set of the next exercise; the very last → no focus', () => {
    const s = [e('sq', null, 180, [true, true, false]), e('rd', null, 90, [false, false])];
    expect(nextStepAfterSet(s, 'sq-2')).toEqual({
      restSec: 180,
      focus: { sessionExerciseId: 'rd', setIndex: 0 },
    });
    const end = [e('sq', null, 180, [true, true, false])];
    expect(nextStepAfterSet(end, 'sq-2')).toEqual({ restSec: 180, focus: null });
  });

  test('superset: A1 done → no rest, focus A2 in the same round', () => {
    const s = [e('a', 'A', 90, [false, false]), e('b', 'A', 60, [false, false])];
    expect(nextStepAfterSet(s, 'a-0')).toEqual({
      restSec: null,
      focus: { sessionExerciseId: 'b', setIndex: 0 },
    });
  });

  test('superset: last of the round → longest rest of the group, focus on round + 1 of the first', () => {
    const s = [e('a', 'A', 90, [true, false]), e('b', 'A', 120, [false, false])];
    expect(nextStepAfterSet(s, 'b-0')).toEqual({
      restSec: 120, // max(90, 120)
      focus: { sessionExerciseId: 'a', setIndex: 1 },
    });
  });

  test('superset: three exercises go around; out-of-order completion wraps to earlier members', () => {
    const s = [e('a', 'A', 60, [false]), e('b', 'A', 60, [false]), e('c', 'A', 60, [false])];
    expect(nextStepAfterSet(s, 'a-0').focus).toEqual({ sessionExerciseId: 'b', setIndex: 0 });
    const s2 = [e('a', 'A', 60, [false]), e('b', 'A', 60, [true]), e('c', 'A', 60, [false])];
    expect(nextStepAfterSet(s2, 'c-0')).toEqual({
      restSec: null,
      focus: { sessionExerciseId: 'a', setIndex: 0 },
    });
  });

  test('superset finished: rest, then focus moves on to the next exercise', () => {
    const s = [
      e('a', 'A', 60, [true]),
      e('b', 'A', 90, [false]),
      e('c', null, 120, [false, false]),
    ];
    expect(nextStepAfterSet(s, 'b-0')).toEqual({
      restSec: 90,
      focus: { sessionExerciseId: 'c', setIndex: 0 },
    });
  });

  test('uneven set counts: the exercise with fewer sets drops out of later rounds', () => {
    const s = [e('a', 'A', 60, [true, false, false]), e('b', 'A', 60, [false])];
    // b has only one set; after b-0 the next round has only a
    expect(nextStepAfterSet(s, 'b-0')).toEqual({
      restSec: 60,
      focus: { sessionExerciseId: 'a', setIndex: 1 },
    });
    // a-1 is the last of round 1 for a (b has no round 1): rest, then a round 2
    const s2 = [e('a', 'A', 60, [true, false, false]), e('b', 'A', 60, [true])];
    expect(nextStepAfterSet(s2, 'a-1')).toEqual({
      restSec: 60,
      focus: { sessionExerciseId: 'a', setIndex: 2 },
    });
  });

  test('unknown set id', () => {
    expect(nextStepAfterSet([e('a', null, 60, [false])], 'zzz')).toEqual({
      restSec: null,
      focus: null,
    });
  });
});

describe('nextWorkingSet (live notification)', () => {
  test('plain exercises in order', () => {
    expect(nextWorkingSet([e('a', null, 60, [true, false]), e('b', null, 60, [false])])).toEqual({
      sessionExerciseId: 'a',
      setIndex: 1,
    });
  });

  test('superset: round-robin — after A1 set 1 comes A2 set 1, not A1 set 2', () => {
    expect(
      nextWorkingSet([e('a', 'A', 60, [true, false]), e('b', 'A', 60, [false, false])]),
    ).toEqual({ sessionExerciseId: 'b', setIndex: 0 });
    expect(
      nextWorkingSet([e('a', 'A', 60, [true, false]), e('b', 'A', 60, [true, false])]),
    ).toEqual({ sessionExerciseId: 'a', setIndex: 1 });
  });

  test('a finished group is skipped; nothing left → null', () => {
    expect(
      nextWorkingSet([e('a', 'A', 60, [true]), e('b', 'A', 60, [true]), e('c', null, 60, [false])]),
    ).toEqual({ sessionExerciseId: 'c', setIndex: 0 });
    expect(nextWorkingSet([e('a', null, 60, [true])])).toBeNull();
  });
});
