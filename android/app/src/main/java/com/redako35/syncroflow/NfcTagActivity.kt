package com.redako35.syncroflow

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
import android.os.Bundle
import android.util.Log
import com.redako35.syncroflow.log.SyncroLog

/**
 * Ponte invisibile per i tag NFC avvicinati ad app chiusa o in secondo piano (3/12).
 *
 * Perché non MainActivity direttamente: il registro attività sul Poco ha mostrato che una MainActivity creata dalla
 * catena dell'NFC (NfcRootActivity → selettore di MIUI → MainActivity) dopo la chiusura dalle recenti, col processo
 * ancora vivo, non riceve più i frame da Android (1 frame in 4 s, thread principale libero): schermo bianco e timer JS
 * fermi finché l'app non torna nelle recenti. La stessa MainActivity aperta dall'app stessa (`am start` del link)
 * riceve i frame. Qui si riceve il tag e si apre MainActivity col link `syncroflow://nfc`, come farebbe un link.
 *
 * Regola dell'utente: con l'app davanti (MainActivity visibile) i tag non aprono niente, si legge solo dallo Scanner.
 */
class NfcTagActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val tag = intent
    when {
      tag?.action != NfcAdapter.ACTION_NDEF_DISCOVERED -> log("ponte: intent non di un tag (${tag?.action}), niente")
      MainActivity.visible -> log("tag con l'app davanti: ignorato")
      else -> {
        val link = tagLink(tag)
        log("tag con l'app ${if (MainActivity.alive) "in secondo piano" else "chiusa"}: apro $link")
        startActivity(Intent(Intent.ACTION_VIEW, link, this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }
    finish()
    @Suppress("DEPRECATION")
    overridePendingTransition(0, 0)
  }

  private fun log(message: String) {
    Log.i("SyncroNfcLaunch", message)
    SyncroLog.log("nfc", message)
  }

  /** Il tag come link dell'app, `syncroflow://nfc?uid=…&text=…&t=…` (la pagina NfcOpen): UID in esadecimale, il primo
   *  testo del tag e l'ora (ogni tag è una lettura nuova, anche con la pagina di quello prima ancora aperta). */
  private fun tagLink(intent: Intent): Uri {
    val uid = intent.getByteArrayExtra(NfcAdapter.EXTRA_ID)?.joinToString("") { "%02X".format(it) }
    val text = tagText(intent)
    return Uri.Builder().scheme("syncroflow").authority("nfc").apply {
      if (!uid.isNullOrEmpty()) appendQueryParameter("uid", uid)
      if (!text.isNullOrEmpty()) appendQueryParameter("text", text)
      appendQueryParameter("t", System.currentTimeMillis().toString())
    }.build()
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
}
