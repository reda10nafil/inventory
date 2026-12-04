package com.redako35.syncroflow

import android.app.Activity
import android.app.Application
import android.content.res.Configuration
import android.os.Bundle
import com.redako35.syncroflow.log.ReactDiag
import com.redako35.syncroflow.log.SyncroLog
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.ReactNativeHost
import com.facebook.react.ReactPackage
import com.facebook.react.ReactHost
import com.facebook.react.common.ReleaseLevel
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint
import com.facebook.react.defaults.DefaultReactHost
import com.facebook.react.defaults.DefaultReactNativeHost

class MainApplication : Application(), ReactApplication {

  override val reactNativeHost: ReactNativeHost = object : DefaultReactNativeHost(this) {
    override fun getPackages(): List<ReactPackage> =
        PackageList(this).packages.apply {
          // Suoni e notifiche (30/11): toni, selettore delle suonerie, suoni del telefono
          add(com.redako35.syncroflow.sound.SyncroSoundPackage())
          // Collegamento col team con l'app in secondo piano (2/12): servizio in primo piano
          add(com.redako35.syncroflow.teamlink.TeamLinkPackage())
          // Pop-up dei messaggi della chat con la foto (3/12)
          add(com.redako35.syncroflow.notify.NotifyPackage())
          // Registro attività (3/12): righe `SyncroLog` nel logcat e nel file del registro
          add(com.redako35.syncroflow.log.SyncroLogPackage())
        }

    override fun getJSMainModuleName(): String = "index"

    override fun getUseDeveloperSupport(): Boolean = BuildConfig.DEBUG

    override val isNewArchEnabled: Boolean = BuildConfig.IS_NEW_ARCHITECTURE_ENABLED
  }

  override val reactHost: ReactHost
    get() = DefaultReactHost.getDefaultReactHost(applicationContext, reactNativeHost)

  override fun onCreate() {
    super.onCreate()
    // Registro attività (3/12): ogni passaggio di ogni attività (app, bolla, chat), con il suo numero per distinguerle
    SyncroLog.init(this)
    SyncroLog.log("app", "processo avviato")
    // Connessioni HTTP morte dopo un guasto di rete (4/12): ping HTTP/2 e connessioni rifatte a richiesta
    com.redako35.syncroflow.net.HttpHealth.install(this)
    registerActivityLifecycleCallbacks(object : ActivityLifecycleCallbacks {
      private fun name(a: Activity) = "${a.javaClass.simpleName}@${Integer.toHexString(System.identityHashCode(a))}"
      override fun onActivityCreated(a: Activity, b: Bundle?) = SyncroLog.log("attivita", "${name(a)} onCreate${if (b != null) " (ripristinata)" else ""}")
      override fun onActivityStarted(a: Activity) = SyncroLog.log("attivita", "${name(a)} onStart")
      override fun onActivityResumed(a: Activity) {
        SyncroLog.log("attivita", "${name(a)} onResume")
        // per qualche secondo: arrivano i frame a React? (schermo bianco e timer fermi, NFC 3/12)
        ReactDiag.probe(this@MainApplication, "${name(a)} davanti")
      }
      override fun onActivityPaused(a: Activity) = SyncroLog.log("attivita", "${name(a)} onPause")
      override fun onActivityStopped(a: Activity) = SyncroLog.log("attivita", "${name(a)} onStop")
      override fun onActivitySaveInstanceState(a: Activity, b: Bundle) {}
      override fun onActivityDestroyed(a: Activity) = SyncroLog.log("attivita", "${name(a)} onDestroy${if (a.isChangingConfigurations) " (rotazione)" else ""}")
    })
    DefaultNewArchitectureEntryPoint.releaseLevel = try {
      ReleaseLevel.valueOf(BuildConfig.REACT_NATIVE_RELEASE_LEVEL.uppercase())
    } catch (e: IllegalArgumentException) {
      ReleaseLevel.STABLE
    }
    loadReactNative(this)
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
  }
}
