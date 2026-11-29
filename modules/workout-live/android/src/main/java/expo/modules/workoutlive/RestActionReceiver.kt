package expo.modules.workoutlive

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Notification actions "+15 s" / "Skip" (behaviour implemented in V2.3). */
class RestActionReceiver : BroadcastReceiver() {
  companion object {
    const val ACTION_ADD15 = "expo.modules.workoutlive.ADD15"
    const val ACTION_SKIP = "expo.modules.workoutlive.SKIP"
  }

  override fun onReceive(context: Context, intent: Intent) = Unit
}
