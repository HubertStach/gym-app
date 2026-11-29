package expo.modules.workoutlive

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log

/** Exact alarm that fires RestDoneReceiver when the rest ends (also in Doze, with the app killed). */
object RestAlarm {
  const val ACTION_REST_DONE = "expo.modules.workoutlive.REST_DONE"
  private const val TAG = "WorkoutLive"

  private fun pendingIntent(ctx: Context): PendingIntent {
    val intent = Intent(ctx, RestDoneReceiver::class.java).setAction(ACTION_REST_DONE)
    return PendingIntent.getBroadcast(
      ctx, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }

  fun schedule(ctx: Context, endsAt: Long) {
    val am = ctx.getSystemService(AlarmManager::class.java)
    val pi = pendingIntent(ctx)
    val canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
    if (canExact) {
      am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAt, pi)
    } else {
      // Without exact-alarm permission the end of the rest can be late in Doze.
      Log.w(TAG, "Exact alarms not permitted; using an inexact alarm")
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAt, pi)
    }
  }

  fun cancel(ctx: Context) {
    ctx.getSystemService(AlarmManager::class.java).cancel(pendingIntent(ctx))
  }
}
