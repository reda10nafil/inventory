package com.redako35.syncroflow.log

// Diagnosi del motore React per il registro (3/12, tag NFC: schermo bianco e timer JS in ritardo di minuti).
// - `state()`: com'è il «battito» di React in questo momento. ReactChoreographer (la coda dei frame di React: timer,
//   montaggio di Fabric) e JavaTimerManager (i `setTimeout` di JS), letti per riflessione perché i campi sono privati
//   (minify spento nella release, i nomi restano).
// - `probe()`: per qualche secondo conta i frame di Android e quelli che arrivano davvero a React. Se Android disegna
//   e React no, il motore è fermo anche se l'app è davanti.

import android.os.Handler
import android.os.Looper
import android.view.Choreographer
import com.facebook.react.ReactApplication
import com.facebook.react.modules.core.ReactChoreographer
import java.lang.reflect.Field

object ReactDiag {
  private val main = Handler(Looper.getMainLooper())

  private fun field(target: Any?, name: String): Any? {
    var c: Class<*>? = target?.javaClass ?: return null
    while (c != null) {
      try {
        val f: Field = c.getDeclaredField(name)
        f.isAccessible = true
        return f.get(target)
      } catch (_: NoSuchFieldException) {
        c = c.superclass
      }
    }
    return null
  }

  /** Una riga: `rc posted=… code=[…]` (ReactChoreographer) e `timer pausa=… compiti=… posted=… in coda=…`. */
  fun state(app: ReactApplication?): String = try {
    val rc = ReactChoreographer.getInstance()
    val queues = (field(rc, "callbackQueues") as? Array<*>)?.joinToString(",") { (it as? Collection<*>)?.size?.toString() ?: "?" }
    val rcText = "rc posted=${field(rc, "hasPostedCallback")} totale=${field(rc, "totalCallbacks")} code=[$queues]"
    val host = app?.reactHost
    val instance = field(host, "reactInstance")
    val timers = field(instance, "javaTimerManager")
    val timerText = if (timers == null) "timer ?" else
      "timer pausa=${field(timers, "isPaused")} compiti=${field(timers, "isRunningTasks")} posted=${field(timers, "frameCallbackPosted")} in coda=${(field(timers, "timers") as? java.util.PriorityQueue<*>)?.size}"
    val lifecycle = field(field(host, "reactLifecycleStateManager"), "state")
    "$rcText | $timerText | host=$lifecycle"
  } catch (e: Throwable) {
    "diagnosi non letta: ${e.javaClass.simpleName}"
  }

  /** Conta per `ms` millisecondi i frame di Android e quelli che passano dalla coda di React, poi scrive una riga. */
  fun probe(app: ReactApplication?, reason: String, ms: Long = 4000) {
    main.post {
      SyncroLog.log("motore", "$reason: ${state(app)}")
      val start = System.nanoTime()
      var androidFrames = 0
      var reactFrames = 0
      var stop = false
      var reactQueued = true
      val android = object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
          androidFrames++
          if (!stop) Choreographer.getInstance().postFrameCallback(this)
        }
      }
      val react = object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
          reactFrames++
          reactQueued = !stop
          if (!stop) ReactChoreographer.getInstance().postFrameCallback(ReactChoreographer.CallbackType.IDLE_EVENT, this)
        }
      }
      Choreographer.getInstance().postFrameCallback(android)
      ReactChoreographer.getInstance().postFrameCallback(ReactChoreographer.CallbackType.IDLE_EVENT, react)
      main.postDelayed({
        stop = true
        Choreographer.getInstance().removeFrameCallback(android)
        // solo se è ancora in coda (React fermo): altrimenti React scrive «non-existent frame callback» e confonde
        if (reactQueued) ReactChoreographer.getInstance().removeFrameCallback(ReactChoreographer.CallbackType.IDLE_EVENT, react)
        val secs = (System.nanoTime() - start) / 1e9
        SyncroLog.log("motore", "$reason, dopo ${"%.1f".format(secs)} s: frame android=$androidFrames react=$reactFrames | ${state(app)}")
      }, ms)
    }
  }
}
