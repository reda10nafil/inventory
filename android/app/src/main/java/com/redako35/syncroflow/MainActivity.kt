package com.redako35.syncroflow

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Log
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.redako35.syncroflow.log.SyncroLog

private const val TAG = "SyncroNfcLaunch"

/** Righe dell'apertura da tag: nel registro attività (categoria `nfc`) e, come prima, col tag `SyncroNfcLaunch`. */
private fun nfcLog(message: String) {
  Log.i(TAG, message)
  SyncroLog.log("nfc", message)
}

/** Un link per il registro: quelli del tag interi (codici dell'inventario), gli altri senza i valori (inviti). */
internal fun safeLink(uri: Uri?): String = when {
  uri == null -> "nessuno"
  uri.scheme == "syncroflow" && uri.host == "nfc" -> uri.toString()
  else -> "${uri.scheme}://${uri.host ?: ""}${uri.path ?: ""}" + (uri.queryParameterNames.takeIf { it.isNotEmpty() }?.joinToString(",", " campi=") ?: "")
}

class MainActivity : ReactActivity() {
  companion object {
    /** MainActivity visibile (da onStart a onStop): i tag non aprono niente (NfcTagActivity, regola del 3/12). */
    @Volatile var visible = false
    /** Esiste una MainActivity (da onCreate a onDestroy): per il registro, «in secondo piano» o «chiusa». */
    @Volatile var alive = false
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    // Riaperta dopo che il sistema l'aveva chiusa, o dalle app recenti: il link con cui era stata aperta la prima volta
    // (una chat, un invito, un tag) è vecchio e non deve riportare lì. Si riparte dalla Home.
    val reopened = savedInstanceState != null || ((intent?.flags ?: 0) and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0
    if (reopened) intent?.data = null
    alive = true
    nfcLog("onCreate: motore già acceso=${(application as? com.facebook.react.ReactApplication)?.reactHost?.currentReactContext != null} riaperta=$reopened azione=${intent?.action} link=${safeLink(intent?.data)}")
    super.onCreate(null)
  }

  override fun onDestroy() {
    nfcLog("onDestroy")
    alive = false
    super.onDestroy()
  }

  override fun onStart() {
    visible = true
    super.onStart()
  }

  override fun onStop() {
    visible = false
    super.onStop()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    SyncroLog.log("attivita", "MainActivity fuoco=${hasFocus}")
    super.onWindowFocusChanged(hasFocus)
    // 3/12: se Android non manda i frame (MIUI, riaperta dopo le recenti) l'app si sblocca da sola (FrameKick.kt)
    if (hasFocus) FrameKick.check(this) else FrameKick.cancel()
  }

  // Un link nuovo (un invito toccato in un messaggio, un tag passato da NfcTagActivity) mentre l'attività esiste già.
  // Se il sistema aveva chiuso l'app, la parte JS non è ancora pronta a riceverlo come evento: lo diventa l'intent
  // corrente, così all'avvio `Linking.getInitialURL()` legge questo link e non quello vecchio (tolto in onCreate).
  override fun onNewIntent(intent: Intent) {
    SyncroLog.log("intent", "onNewIntent azione=${intent.action} link=${safeLink(intent.data)}")
    super.onNewIntent(intent)
    setIntent(intent)
  }

  override fun getMainComponentName(): String = "main"

  override fun createReactActivityDelegate(): ReactActivityDelegate {
    // SharedHostDelegate: l'app e la chat a bolla si passano il motore React senza chiudersi (3/12)
    return SharedHostDelegate(this, mainComponentName, fabricEnabled)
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
