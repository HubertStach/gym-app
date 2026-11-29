package expo.modules.workoutlive

import android.content.Context

/** Everything the notification shows; persisted so the receivers can rebuild it without JS. */
data class WorkoutLiveState(
  val mode: String = "hidden", // hidden | workout | rest
  val sessionId: String = "",
  val title: String = "",
  val subtitle: String = "",
  val startedAt: Long = 0L,
  val colorArgb: Int = 0,
  val restEndsAt: Long? = null,
  val totalSec: Int = 0,
  val restTitle: String = "",
  val nextLabel: String? = null,
  val lastNativeActionAt: Long = 0L,
)

object WorkoutLiveStore {
  private const val PREFS = "workout_live"

  private fun prefs(ctx: Context) =
    ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  @Synchronized
  fun read(ctx: Context): WorkoutLiveState {
    val p = prefs(ctx)
    return WorkoutLiveState(
      mode = p.getString("mode", "hidden") ?: "hidden",
      sessionId = p.getString("sessionId", "") ?: "",
      title = p.getString("title", "") ?: "",
      subtitle = p.getString("subtitle", "") ?: "",
      startedAt = p.getLong("startedAt", 0L),
      colorArgb = p.getInt("colorArgb", 0),
      restEndsAt = if (p.contains("restEndsAt")) p.getLong("restEndsAt", 0L) else null,
      totalSec = p.getInt("totalSec", 0),
      restTitle = p.getString("restTitle", "") ?: "",
      nextLabel = p.getString("nextLabel", null),
      lastNativeActionAt = p.getLong("lastNativeActionAt", 0L),
    )
  }

  @Synchronized
  private fun write(ctx: Context, s: WorkoutLiveState) {
    prefs(ctx).edit().apply {
      putString("mode", s.mode)
      putString("sessionId", s.sessionId)
      putString("title", s.title)
      putString("subtitle", s.subtitle)
      putLong("startedAt", s.startedAt)
      putInt("colorArgb", s.colorArgb)
      val ends = s.restEndsAt
      if (ends != null) putLong("restEndsAt", ends) else remove("restEndsAt")
      putInt("totalSec", s.totalSec)
      putString("restTitle", s.restTitle)
      putString("nextLabel", s.nextLabel)
      putLong("lastNativeActionAt", s.lastNativeActionAt)
    }.apply()
  }

  /** Read-modify-write under one lock (module calls and receivers can race). */
  @Synchronized
  fun update(ctx: Context, change: (WorkoutLiveState) -> WorkoutLiveState): WorkoutLiveState {
    val next = change(read(ctx))
    write(ctx, next)
    return next
  }
}
