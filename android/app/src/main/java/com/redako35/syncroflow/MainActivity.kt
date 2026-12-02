package com.redako35.syncroflow

import android.content.Intent
import android.os.Build
import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // Riaperta dopo che il sistema l'aveva chiusa, o dalle app recenti: il link con cui era stata aperta la prima volta
    // (una chat, un invito) è vecchio e non deve riportare lì. Si riparte dalla Home.
    if (savedInstanceState != null || ((intent?.flags ?: 0) and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) {
      intent?.data = null
    }
    super.onCreate(null)
  }

  // Un link nuovo (un invito toccato in un messaggio) mentre l'attività esiste già. Se il sistema aveva chiuso l'app,
  // la parte JS non è ancora pronta a riceverlo come evento: lo diventa l'intent corrente, così all'avvio
  // `Linking.getInitialURL()` legge questo link e non quello vecchio (tolto in onCreate).
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
  }

  override fun getMainComponentName(): String = "main"

  override fun createReactActivityDelegate(): ReactActivityDelegate {
    return DefaultReactActivityDelegate(
        this,
        mainComponentName,
        fabricEnabled
    )
  }

  override fun invokeDefaultOnBackPressed() {
      if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.R) {
          if (!moveTaskToBack(false)) {
              super.invokeDefaultOnBackPressed()
          }
          return
      }
      super.invokeDefaultOnBackPressed()
  }
}
