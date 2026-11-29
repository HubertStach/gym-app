import type WorkoutLiveModule from '@modules/workout-live';
import type { WorkoutLiveAction } from '@modules/workout-live';

import type { LiveContent } from '@/domain/liveContent';
import type { useWorkoutUiStore } from '@/stores/workoutUiStore';

type Native = typeof WorkoutLiveModule;
type Store = typeof useWorkoutUiStore;

export type LiveSessionInfo = LiveContent & {
  sessionId: string;
  startedAt: number;
  colorArgb: number;
};

/** A delta this small and whole-second is a "+/−15 s" press, not a new rest. */
const ADJUST_MAX_MS = 30_000;

/**
 * Keeps the native notification (modules/workout-live) in line with the active session and the
 * rest timer in `workoutUiStore`. The store's `restEndsAt` is the source of truth, except that an
 * action taken in the notification (lock screen) wins when it is newer than the last JS change.
 * Framework-free so it can be tested with a mocked module.
 */
export function createLiveNotificationSync({
  native,
  store,
  now,
  restTitle,
}: {
  native: Native;
  store: Store;
  now: () => number;
  restTitle: string;
}) {
  let info: LiveSessionInfo | null = null;
  let shownKey: string | null = null; // what the native side currently shows
  let knownEndsAt: number | null = null; // restEndsAt the native side knows
  let lastJsChangeAt = 0;

  const show = (i: LiveSessionInfo) =>
    native.showWorkout({
      sessionId: i.sessionId,
      title: i.title,
      subtitle: i.subtitle,
      startedAt: i.startedAt,
      colorArgb: i.colorArgb,
    });

  /** Pushes the store's rest timer to the native side. */
  function syncRest() {
    if (!info || shownKey == null) {
      knownEndsAt = null;
      return;
    }
    const { restEndsAt: ends, restTotalSec } = store.getState();
    if (ends === knownEndsAt) return;
    lastJsChangeAt = now();
    if (ends == null) {
      native.endRest();
    } else if (knownEndsAt != null && isAdjust(ends - knownEndsAt)) {
      native.adjustRest((ends - knownEndsAt) / 1000);
    } else {
      native.startRest({
        endsAt: ends,
        totalSec: restTotalSec,
        title: restTitle,
        subtitle: info.subtitle,
        nextLabel: info.nextLabel,
      });
    }
    knownEndsAt = ends;
  }

  /** Native → store (an action from the notification, or the state after the app was away). */
  function applyNative(endsAt: number | null, at: number) {
    knownEndsAt = endsAt; // set first: the store change below must not echo back to native
    lastJsChangeAt = Math.max(lastJsChangeAt, at);
    if (endsAt == null) {
      store.getState().skip();
    } else {
      const total = store.getState().restTotalSec;
      store.setState({
        restEndsAt: endsAt,
        restTotalSec: Math.max(total, Math.ceil((endsAt - now()) / 1000)),
      });
    }
  }

  return {
    /** Active session content (null = none or feature off) — shows, refreshes or hides. */
    setSession(next: LiveSessionInfo | null) {
      info = next;
      if (!next) {
        if (shownKey != null) native.hide();
        shownKey = null;
        knownEndsAt = null;
        return;
      }
      const key = JSON.stringify(next);
      if (key !== shownKey) {
        const first = shownKey == null;
        show(next);
        shownKey = key;
        if (first) {
          knownEndsAt = null; // a rest already running in the app gets (re)started below
          // the app process died during a rest: the notification still counts down — restore the timer
          const n = native.getState();
          if (n.mode === 'rest' && n.restEndsAt != null && n.restEndsAt > now()) {
            if (store.getState().restEndsAt == null) applyNative(n.restEndsAt, 0);
          }
        }
      }
      syncRest();
    },
    syncRest,
    /** App returned to the foreground: actions from the lock screen win over older JS changes. */
    onForeground() {
      if (shownKey == null) return;
      const s = native.getState();
      if (s.lastNativeActionAt <= lastJsChangeAt) return;
      applyNative(s.mode === 'rest' ? s.restEndsAt : null, s.lastNativeActionAt);
    },
    /** Live `onAction` event (app in the foreground). restDone needs nothing: the rest bar handles it. */
    onAction(e: WorkoutLiveAction) {
      if (e.action === 'restDone') return;
      applyNative(e.action === 'add15' ? e.restEndsAt : null, e.at);
    },
  };
}

function isAdjust(deltaMs: number): boolean {
  return deltaMs % 1000 === 0 && Math.abs(deltaMs) <= ADJUST_MAX_MS;
}
