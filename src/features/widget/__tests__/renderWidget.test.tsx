// internal module (not exported by the package, no typings): the same builder the library uses
// @ts-expect-error TS7016
import { buildWidgetTree } from 'react-native-android-widget/lib/commonjs/api/build-widget-tree';

import { buildWidgetSnapshot, type SnapshotInput } from '@/domain/widgetSnapshot';

import { LINK_ACTIVE, linkStart } from '../links';
import { renderWidget } from '../renderWidget';

const NOW = new Date(2026, 11, 2, 18).getTime(); // Wed 2.12.2026
const occ = (date: string, status: 'planned' | 'done' | 'missed', name = 'Push') => ({
  date,
  planId: `id ${name}`,
  planName: name,
  planColor: 'lime',
  status,
});
const snap = (p: Partial<SnapshotInput> = {}) =>
  buildWidgetSnapshot(
    {
      todayKey: '2026-12-02',
      weekStart: '2026-11-30',
      occurrences: [],
      activeSession: null,
      lastWorkout: null,
      ...p,
    },
    NOW,
  );

/** Builds both variants through the library (catches hooks / invalid props) → JSON text. */
function treeText(name: string, snapshot: ReturnType<typeof snap> | null, now = NOW) {
  const r = renderWidget(name, snapshot, now);
  if (!('light' in r)) throw new Error('expected light/dark variants');
  return JSON.stringify([buildWidgetTree(r.light), buildWidgetTree(r.dark!)]);
}

describe.each(['TodayWidget', 'WeekWidget'])('%s', (name) => {
  test('no snapshot → "Open GymApp"', () => {
    expect(treeText(name, null)).toContain('Otwórz GymApp');
  });

  test('planned → start button deep-links to the plan (id encoded)', () => {
    const text = treeText(name, snap({ occurrences: [occ('2026-12-02', 'planned')] }));
    expect(text).toContain('Dziś: Push');
    expect(text).toContain(JSON.stringify(linkStart('id Push')).slice(1, -1));
    expect(linkStart('id Push')).toBe('gymapp://workout/start?planId=id%20Push');
  });

  test('workout in progress → progress and a "back" deep link', () => {
    const text = treeText(
      name,
      snap({ activeSession: { planName: 'Push', startedAt: 1, doneSets: 7, totalSets: 18 } }),
    );
    expect(text).toContain('7/18 serii');
    expect(text).toContain(LINK_ACTIVE);
  });

  test('done and rest states', () => {
    expect(treeText(name, snap({ occurrences: [occ('2026-12-02', 'done')] }))).toContain('Push ✓');
    const rest = treeText(name, snap({ occurrences: [occ('2026-12-04', 'planned', 'Legs')] }));
    expect(rest).toContain('Odpoczynek');
    expect(rest).toContain('Następny: pt · Legs');
  });

  test('after midnight the same snapshot renders the new day', () => {
    const s = snap({ occurrences: [occ('2026-12-03', 'planned', 'Legs')] });
    expect(treeText(name, s, new Date(2026, 11, 3, 0, 5).getTime())).toContain('Dziś: Legs');
  });
});

test('week widget: progress and last workout', () => {
  const text = treeText(
    'WeekWidget',
    snap({
      occurrences: [occ('2026-11-30', 'done'), occ('2026-12-02', 'planned')],
      lastWorkout: { date: '2026-11-30', planName: 'Pull', volumeKg: 5400 },
    }),
  );
  expect(text).toContain('1/2 w tym tygodniu');
  expect(text).toContain('Ostatni: pn · Pull · 5400 kg');
});
