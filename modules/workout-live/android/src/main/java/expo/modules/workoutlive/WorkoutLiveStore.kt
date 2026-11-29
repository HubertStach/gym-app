package expo.modules.workoutlive

/**
 * Notification state shared by the module and the receivers.
 * V2.1: in memory only; V2.2 moves it to SharedPreferences so receivers work without JS.
 */
object WorkoutLiveStore {
  @Volatile var mode: String = "hidden" // hidden | workout | rest
  @Volatile var restEndsAt: Long? = null
  @Volatile var lastNativeActionAt: Long = 0L
}
