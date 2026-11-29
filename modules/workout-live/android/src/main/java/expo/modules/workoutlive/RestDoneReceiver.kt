package expo.modules.workoutlive

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/**
 * Fired by the exact alarm when the rest ends: vibrates and posts "Rest over" (heads-up, public on
 * the lock screen), switches the main notification back to the workout state, tells JS.
 * A stale alarm (rest already skipped or extended) is ignored.
 */
class RestDoneReceiver : BroadcastReceiver() {
  companion object {
    const val CHANNEL_REST_DONE = "rest_done"
    const val NOTIFICATION_ID = 4712
    private val VIBRATION = longArrayOf(0, 400, 200, 400)
    private const val TIMEOUT_MS = 60_000L
  }

  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != RestAlarm.ACTION_REST_DONE) return
    val now = System.currentTimeMillis()
    val before = WorkoutLiveStore.read(context)
    val ends = before.restEndsAt
    // 1 s tolerance: the alarm may fire slightly before the stored time
    if (before.mode != "rest" || ends == null || now < ends - 1_000L) return

    val state = WorkoutLiveStore.update(context) {
      it.copy(mode = "workout", restEndsAt = null, lastNativeActionAt = now)
    }
    WorkoutNotifications.render(context, state)
    postRestDone(context, state.colorArgb)
    WorkoutLiveModule.emitAction("restDone", null, now)
  }

  private fun ensureChannel(ctx: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val channel = NotificationChannel(
      CHANNEL_REST_DONE,
      ctx.getString(R.string.workout_live_channel_rest_done),
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      enableVibration(true)
      vibrationPattern = VIBRATION
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    ctx.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
  }

  private fun postRestDone(ctx: Context, color: Int) {
    ensureChannel(ctx)
    val n = NotificationCompat.Builder(ctx, CHANNEL_REST_DONE)
      .setSmallIcon(R.drawable.ic_workout_live)
      .setContentTitle(ctx.getString(R.string.workout_live_rest_done_title))
      .setContentText(ctx.getString(R.string.workout_live_rest_done_text))
      .setColor(color)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setVibrate(VIBRATION)
      .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION))
      .setAutoCancel(true)
      .setTimeoutAfter(TIMEOUT_MS)
      .build()
    try {
      NotificationManagerCompat.from(ctx).notify(NOTIFICATION_ID, n)
    } catch (_: SecurityException) {
      // POST_NOTIFICATIONS not granted
    }
  }
}
