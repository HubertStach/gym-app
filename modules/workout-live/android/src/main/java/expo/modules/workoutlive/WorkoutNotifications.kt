package expo.modules.workoutlive

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.text.format.DateFormat
import java.util.Date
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
  private const val PROMOTED_MIN_SDK = 36
  private const val EXTRA_REQUEST_PROMOTED_ONGOING = "android.requestPromotedOngoing"
  // unverified key (docs page was truncated): at worst the status-bar chip shows only the chronometer
  private const val EXTRA_SHORT_CRITICAL_TEXT = "android.shortCriticalText"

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
    if (Build.VERSION.SDK_INT >= PROMOTED_MIN_SDK) {
      // Live Update (Android 16+): the system promotes it if it can, otherwise it stays a plain ongoing notification.
      // Extras instead of builder methods: the keys are stable, the compat method names were not verifiable offline.
      builder.extras.putBoolean(EXTRA_REQUEST_PROMOTED_ONGOING, true)
      if (s.mode == "rest" && restEndsAt != null) {
        builder.extras.putString(EXTRA_SHORT_CRITICAL_TEXT, DateFormat.format("HH:mm", Date(restEndsAt)).toString())
      }
    }
    try {
      nm.notify(NOTIFICATION_ID, builder.build())
    } catch (_: SecurityException) {
      // POST_NOTIFICATIONS not granted: the app asks for it before the first workout (V2.5)
    }
  }

  /** Android 16+: may this app post promoted (Live Update) notifications? Always false below. */
  fun canPostPromoted(ctx: Context): Boolean =
    Build.VERSION.SDK_INT >= PROMOTED_MIN_SDK &&
      ctx.getSystemService(NotificationManager::class.java).canPostPromotedNotifications()

  /** Opens the system screen where the user enables Live Updates for this app. */
  fun openPromotedSettings(ctx: Context) {
    val promoted = Intent("android.settings.MANAGE_APP_PROMOTED_NOTIFICATIONS") // literal: the constant is missing from the compile SDK
      .putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      ctx.startActivity(promoted)
    } catch (_: Exception) {
      ctx.startActivity(
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
          .putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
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
