package com.redako35.syncroflow.log

// Il registro attività visto da JS (`utils/activityLog.ts`): `write` aggiunge una riga, `path` dice dov'è il file.
// In più scrive che cosa vede React del ciclo di vita (onHostResume, onHostPause, onHostDestroy) e lo stato del
// motore in quel momento: confrontato con le righe dell'attività mostra se React ha perso un passaggio (3/12, NFC).

import com.facebook.react.ReactApplication
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

class SyncroLogModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx), LifecycleEventListener {
  override fun getName() = "SyncroLog"

  init {
    SyncroLog.init(ctx)
    ctx.addLifecycleEventListener(this)
  }

  private fun app() = ctx.applicationContext as? ReactApplication

  @ReactMethod
  fun write(category: String, message: String, atMs: Double) {
    SyncroLog.log(category, message, atMs.toLong())
  }

  @ReactMethod
  fun path(promise: Promise) {
    promise.resolve(SyncroLog.file()?.absolutePath)
  }

  override fun onHostResume() {
    SyncroLog.log("react", "onHostResume | ${ReactDiag.state(app())}")
  }

  override fun onHostPause() {
    SyncroLog.log("react", "onHostPause | ${ReactDiag.state(app())}")
  }

  override fun onHostDestroy() {
    SyncroLog.log("react", "onHostDestroy | ${ReactDiag.state(app())}")
  }

  override fun invalidate() {
    ctx.removeLifecycleEventListener(this)
    super.invalidate()
  }
}

class SyncroLogPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(SyncroLogModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
