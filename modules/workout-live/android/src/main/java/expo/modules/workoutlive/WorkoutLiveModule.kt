package expo.modules.workoutlive

import android.content.Context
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

/** JS API of the live workout notification (state in WorkoutLiveStore, drawing in WorkoutNotifications). */
class WorkoutLiveModule : Module() {
  companion object {
    /** The live module instance, if JS is running; receivers use it to emit events. */
    @Volatile private var instance: WorkoutLiveModule? = null

    fun emitAction(action: String, restEndsAt: Long?, at: Long) {
      instance?.sendEvent(
        "onAction",
        mapOf("action" to action, "restEndsAt" to restEndsAt?.toDouble(), "at" to at.toDouble()),
      )
    }
  }

  private val context: Context
    get() = appContext.reactContext?.applicationContext
      ?: throw IllegalStateException("React context is not available")

  override fun definition() = ModuleDefinition {
    Name("WorkoutLive")

    Events("onAction")

    OnCreate { instance = this@WorkoutLiveModule }
    OnDestroy { if (instance === this@WorkoutLiveModule) instance = null }

    Function("showWorkout") { p: ShowWorkoutParams ->
      val s = WorkoutLiveStore.update(context) {
        // a running rest survives content refreshes (the JS adapter refreshes after every set)
        it.copy(
          mode = if (it.mode == "rest") "rest" else "workout",
          sessionId = p.sessionId,
          title = p.title,
          subtitle = p.subtitle,
          startedAt = p.startedAt.toLong(),
          colorArgb = p.colorArgb.toLong().toInt(),
        )
      }
      WorkoutNotifications.render(context, s)
    }

    Function("startRest") { p: StartRestParams ->
      val s = WorkoutLiveStore.update(context) {
        it.copy(
          mode = "rest",
          restEndsAt = p.endsAt.toLong(),
          totalSec = p.totalSec,
          restTitle = p.title,
          nextLabel = p.nextLabel ?: p.subtitle,
        )
      }
      RestAlarm.schedule(context, p.endsAt.toLong())
      WorkoutNotifications.render(context, s)
    }

    Function("adjustRest") { deltaSec: Int ->
      val s = WorkoutLiveStore.update(context) {
        val ends = it.restEndsAt
        if (it.mode == "rest" && ends != null) it.copy(restEndsAt = ends + deltaSec * 1000L) else it
      }
      if (s.mode == "rest") s.restEndsAt?.let { RestAlarm.schedule(context, it) }
      WorkoutNotifications.render(context, s)
    }

    Function("endRest") {
      RestAlarm.cancel(context)
      val s = WorkoutLiveStore.update(context) {
        if (it.mode == "rest") it.copy(mode = "workout", restEndsAt = null) else it
      }
      WorkoutNotifications.render(context, s)
    }

    Function("hide") {
      RestAlarm.cancel(context)
      val s = WorkoutLiveStore.update(context) { it.copy(mode = "hidden", restEndsAt = null) }
      WorkoutNotifications.render(context, s)
    }

    Function("getState") {
      val s = WorkoutLiveStore.read(context)
      mapOf(
        "mode" to s.mode,
        "restEndsAt" to s.restEndsAt?.toDouble(),
        "lastNativeActionAt" to s.lastNativeActionAt.toDouble(),
      )
    }

    Function("canPostPromoted") { WorkoutNotifications.canPostPromoted(context) }
    Function("openPromotedSettings") { WorkoutNotifications.openPromotedSettings(context) }
  }
}
