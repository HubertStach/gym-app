package expo.modules.workoutlive

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Notification actions "+15 s" / "Skip".
 *
 * Scenarios (work with the screen locked and without a running JS):
 * - "+15 s" while resting: restEndsAt += 15 s, the alarm is moved, the countdown is redrawn;
 * - "Skip" while resting: the alarm is cancelled, the notification returns to the workout state;
 * - an action on an already finished rest (stale notification) does nothing.
 * Every handled action stamps lastNativeActionAt and is emitted to JS if the module is alive;
 * otherwise JS reads the state with getState() when the app returns to the foreground.
 */
class RestActionReceiver : BroadcastReceiver() {
  companion object {
    const val ACTION_ADD15 = "expo.modules.workoutlive.ADD15"
    const val ACTION_SKIP = "expo.modules.workoutlive.SKIP"
  }

  override fun onReceive(context: Context, intent: Intent) {
    val now = System.currentTimeMillis()
    val name: String
    val state = when (intent.action) {
      ACTION_ADD15 -> {
        name = "add15"
        WorkoutLiveStore.update(context) {
          val ends = it.restEndsAt
          if (it.mode == "rest" && ends != null) {
            it.copy(restEndsAt = ends + 15_000L, lastNativeActionAt = now)
          } else it
        }.also { s -> s.restEndsAt?.let { RestAlarm.schedule(context, it) } }
      }
      ACTION_SKIP -> {
        name = "skip"
        RestAlarm.cancel(context)
        WorkoutLiveStore.update(context) {
          if (it.mode == "rest") {
            it.copy(mode = "workout", restEndsAt = null, lastNativeActionAt = now)
          } else it
        }
      }
      else -> return
    }
    WorkoutNotifications.render(context, state)
    if (state.lastNativeActionAt == now) {
      WorkoutLiveModule.emitAction(name, state.restEndsAt, now)
    }
  }
}
