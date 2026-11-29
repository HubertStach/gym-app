package expo.modules.workoutlive

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/**
 * The ongoing "workout in progress" notification.
 * - workout: chronometer counting UP from startedAt;
 * - rest: chronometer counting DOWN to restEndsAt (the system ticks it, also with the screen
 *   locked and the app killed) with "+15 s" / "Skip" actions.
 * The "when" timestamp is epoch ms (System.currentTimeMillis scale), not elapsedRealtime.
 */
object WorkoutNotifications {
  const val CHANNEL_LIVE = "workout_live"
  const val NOTIFICATION_ID = 4711
  private const val DEEP_LINK = "gymapp://workout/active"

  fun ensureChannels(ctx: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = ctx.getSystemService(NotificationManager::class.java)
    val live = NotificationChannel(
      CHANNEL_LIVE,
      ctx.getString(R.string.workout_live_channel_live),
      NotificationManager.IMPORTANCE_LOW, // no sound
    ).apply {
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setShowBadge(false)
    }
    nm.createNotificationChannel(live)
  }

  /** Posts or cancels the notification so it matches the stored state. */
  fun render(ctx: Context, s: WorkoutLiveState = WorkoutLiveStore.read(ctx)) {
    val nm = NotificationManagerCompat.from(ctx)
    if (s.mode == "hidden") {
      nm.cancel(NOTIFICATION_ID)
      return
    }
    ensureChannels(ctx)
    val restEndsAt = s.restEndsAt
    val builder = NotificationCompat.Builder(ctx, CHANNEL_LIVE)
      .setSmallIcon(R.drawable.ic_workout_live)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setColor(s.colorArgb)
      .setShowWhen(true)
      .setUsesChronometer(true)
      .setContentIntent(openAppIntent(ctx))

    if (s.mode == "rest" && restEndsAt != null) {
      builder
        .setWhen(restEndsAt)
        .setChronometerCountDown(true)
        .setContentTitle(s.restTitle)
        .setContentText(s.nextLabel ?: s.subtitle)
        .addAction(0, ctx.getString(R.string.workout_live_action_add15), actionIntent(ctx, RestActionReceiver.ACTION_ADD15))
        .addAction(0, ctx.getString(R.string.workout_live_action_skip), actionIntent(ctx, RestActionReceiver.ACTION_SKIP))
    } else {
      builder
        .setWhen(s.startedAt)
        .setChronometerCountDown(false)
        .setContentTitle(s.title)
        .setContentText(s.subtitle)
    }
    try {
      nm.notify(NOTIFICATION_ID, builder.build())
    } catch (_: SecurityException) {
      // POST_NOTIFICATIONS not granted: the app asks for it before the first workout (V2.5)
    }
  }

  private fun openAppIntent(ctx: Context): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(DEEP_LINK)).setPackage(ctx.packageName)
    return PendingIntent.getActivity(
      ctx, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }

  private fun actionIntent(ctx: Context, action: String): PendingIntent {
    val intent = Intent(ctx, RestActionReceiver::class.java).setAction(action)
    return PendingIntent.getBroadcast(
      ctx, action.hashCode(), intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }
}
