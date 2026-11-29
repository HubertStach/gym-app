package expo.modules.workoutlive

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class ShowWorkoutParams : Record {
  @Field var sessionId: String = ""
  @Field var title: String = ""
  @Field var subtitle: String = ""
  @Field var startedAt: Double = 0.0
  /** ARGB as an unsigned number (0xFFRRGGBB exceeds Int). */
  @Field var colorArgb: Double = 0.0
}

class StartRestParams : Record {
  @Field var endsAt: Double = 0.0
  @Field var totalSec: Int = 0
  @Field var title: String = ""
  @Field var subtitle: String = ""
  @Field var nextLabel: String? = null
}

/** JS API of the live workout notification. V2.1 = skeleton: state only, no notifications yet. */
class WorkoutLiveModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("WorkoutLive")

    Events("onAction")

    Function("showWorkout") { _: ShowWorkoutParams ->
      WorkoutLiveStore.mode = "workout"
      WorkoutLiveStore.restEndsAt = null
    }

    Function("startRest") { p: StartRestParams ->
      WorkoutLiveStore.mode = "rest"
      WorkoutLiveStore.restEndsAt = p.endsAt.toLong()
    }

    Function("adjustRest") { deltaSec: Int ->
      WorkoutLiveStore.restEndsAt = WorkoutLiveStore.restEndsAt?.plus(deltaSec * 1000L)
    }

    Function("endRest") {
      WorkoutLiveStore.mode = "workout"
      WorkoutLiveStore.restEndsAt = null
    }

    Function("hide") {
      WorkoutLiveStore.mode = "hidden"
      WorkoutLiveStore.restEndsAt = null
    }

    Function("getState") {
      mapOf(
        "mode" to WorkoutLiveStore.mode,
        "restEndsAt" to WorkoutLiveStore.restEndsAt?.toDouble(),
        "lastNativeActionAt" to WorkoutLiveStore.lastNativeActionAt.toDouble()
      )
    }

    // Android 16+ Live Update support arrives in V2.4.
    Function("canPostPromoted") { false }
    Function("openPromotedSettings") { }
  }
}
