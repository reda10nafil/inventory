package com.redako35.syncroflow

import android.content.Intent
import android.net.Uri
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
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
  override fun onCreate(savedInstanceState: Bundle?) {
    // Riaperta dopo che il sistema l'aveva chiusa, o dalle app recenti: il link con cui era stata aperta la prima volta
    // (una chat, un invito) è vecchio e non deve riportare lì. Si riparte dalla Home.
    val reopened = savedInstanceState != null || ((intent?.flags ?: 0) and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0
    if (reopened) {
      intent?.data = null
      // 3/12: anche un tag di prima non deve riaprire il suo prodotto dalle app recenti
      intent?.let { if (isTagIntent(it)) setIntent(Intent(it).setAction(Intent.ACTION_MAIN).replaceExtras(Bundle())) }
    } else {
      intent?.let { if (isTagIntent(it)) { nfcLog("tag ad app chiusa: si apre la sua cosa"); setIntent(tagLink(it)) } }
    }
    nfcLog("onCreate: motore già acceso=${(application as? com.facebook.react.ReactApplication)?.reactHost?.currentReactContext != null} riaperta=$reopened azione=${intent?.action} link=${safeLink(intent?.data)}")
    super.onCreate(null)
  }

  override fun onDestroy() {
    nfcLog("onDestroy")
    super.onDestroy()
  }

  // 3/12 (richiesta dell'utente): un tag apre l'app solo da chiusa o in secondo piano. Con l'app davanti, anche quando
  // il silenziatore è spento o tra una lettura e l'altra, il tag non deve aprire niente: si legge solo dallo Scanner.
  // Prova sul Poco (3/12): con l'app in secondo piano Android la riavvia (onStart) prima di onNewIntent, con l'app
  // davanti la mette solo in pausa. Quindi conta se è stata ferma (onStop) da quando era davanti (onResume).
  private var stoppedSinceFront = false

  override fun onResume() {
    stoppedSinceFront = false
    super.onResume()
  }

  override fun onStop() {
    stoppedSinceFront = true
    super.onStop()
  }

  // Un link nuovo (un invito toccato in un messaggio) mentre l'attività esiste già. Se il sistema aveva chiuso l'app,
  // la parte JS non è ancora pronta a riceverlo come evento: lo diventa l'intent corrente, così all'avvio
  // `Linking.getInitialURL()` legge questo link e non quello vecchio (tolto in onCreate).
  override fun onWindowFocusChanged(hasFocus: Boolean) {
    SyncroLog.log("attivita", "MainActivity fuoco=${hasFocus}")
    super.onWindowFocusChanged(hasFocus)
  }

  override fun onNewIntent(intent: Intent) {
    SyncroLog.log("intent", "onNewIntent azione=${intent.action} link=${safeLink(intent.data)} fermata da davanti=$stoppedSinceFront")
    if (isTagIntent(intent)) {
      if (!stoppedSinceFront) {
        nfcLog("tag con l'app davanti: ignorato")
        return
      }
      nfcLog("tag con l'app in secondo piano: si apre la sua cosa")
      val link = tagLink(intent)
      super.onNewIntent(link)
      setIntent(link)
      return
    }
    super.onNewIntent(intent)
    setIntent(intent)
  }

  private fun isTagIntent(intent: Intent): Boolean = intent.action == NfcAdapter.ACTION_NDEF_DISCOVERED

  /** Il tag come link dell'app, `syncroflow://nfc?uid=…&text=…` (la pagina NfcOpen): UID in esadecimale e il primo
   *  testo del tag. Lo legge la parte JS come ogni altro link (Linking, React Navigation). */
  private fun tagLink(intent: Intent): Intent {
    val uid = intent.getByteArrayExtra(NfcAdapter.EXTRA_ID)?.joinToString("") { "%02X".format(it) }
    val text = tagText(intent)
    val uri = Uri.Builder().scheme("syncroflow").authority("nfc").apply {
      if (!uid.isNullOrEmpty()) appendQueryParameter("uid", uid)
      if (!text.isNullOrEmpty()) appendQueryParameter("text", text)
      // ogni tag è una lettura nuova, anche se la pagina di quello prima è ancora aperta (getId in RootNavigator)
      appendQueryParameter("t", System.currentTimeMillis().toString())
    }.build()
    return Intent(Intent.ACTION_VIEW, uri, this, MainActivity::class.java)
  }

  @Suppress("DEPRECATION")
  private fun tagText(intent: Intent): String? {
    val messages = intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES) ?: return null
    for (message in messages) {
      for (record in (message as? NdefMessage)?.records ?: continue) {
        recordText(record)?.let { return it }
      }
    }
    return null
  }

  private fun recordText(record: NdefRecord): String? {
    val payload = record.payload ?: return null
    val text = when {
      record.tnf == NdefRecord.TNF_WELL_KNOWN && record.type.contentEquals(NdefRecord.RTD_TEXT) -> {
        if (payload.isEmpty()) return null
        val status = payload[0].toInt()
        val langLength = status and 0x3F
        if (1 + langLength > payload.size) return null
        val charset = if (status and 0x80 != 0) Charsets.UTF_16 else Charsets.UTF_8
        String(payload, 1 + langLength, payload.size - 1 - langLength, charset)
      }
      record.tnf == NdefRecord.TNF_MIME_MEDIA && String(record.type, Charsets.US_ASCII).startsWith("text/plain") ->
        String(payload, Charsets.UTF_8)
      else -> return null
    }
    return text.trim().ifEmpty { null }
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
