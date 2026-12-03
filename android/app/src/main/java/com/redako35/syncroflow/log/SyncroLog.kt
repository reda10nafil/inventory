package com.redako35.syncroflow.log

// Registro attività (3/12, richiesta dell'utente): tutto quello che fa l'app, una riga per fatto, così i difetti si
// analizzano dai fatti e non dai racconti. Ogni riga ha l'ora al millisecondo e una categoria fissa:
//   2026-12-03 19:25:54.062 [nfc] tag ad app chiusa
// Le righe vanno nel logcat col tag `SyncroLog` (subito, anche se la parte JS è ferma) e nel file
// `Android/data/com.redako35.syncroflow/files/registro/registro.txt` (leggibile con `adb pull`, vedi
// `scripts/registro-poco.ps1`). Il file ruota a 2 MB (`registro-1.txt` è il pezzo prima).
// Niente dati personali: cose dell'inventario sì, testi della chat, PIN e chiavi mai.

import android.content.Context
import android.util.Log
import java.io.File
import java.io.FileWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

object SyncroLog {
  const val TAG = "SyncroLog"
  private const val MAX_BYTES = 2L * 1024 * 1024

  private val writer = Executors.newSingleThreadExecutor { r -> Thread(r, "SyncroLog").apply { isDaemon = true } }
  private val format = object : ThreadLocal<SimpleDateFormat>() {
    override fun initialValue() = SimpleDateFormat("yyyy-MM-dd HH:mm:ss.SSS", Locale.US)
  }
  @Volatile private var dir: File? = null

  fun init(context: Context) {
    if (dir != null) return
    dir = try {
      (context.getExternalFilesDir("registro") ?: File(context.filesDir, "registro")).apply { mkdirs() }
    } catch (_: Exception) { null }
  }

  fun file(): File? = dir?.let { File(it, "registro.txt") }

  /** Una riga del registro. `atMs` = quando è successo (per le righe che arrivano dalla parte JS); senza, adesso. */
  fun log(category: String, message: String, atMs: Long = System.currentTimeMillis()) {
    val now = System.currentTimeMillis()
    val clean = message.replace('\n', ' ').take(600)
    // se la riga arriva tardi (JS fermo, coda piena) si vede di quanto: è proprio quello che si cerca
    val late = now - atMs
    val body = if (late > 250) "[$category] $clean (arrivata +${late} ms)" else "[$category] $clean"
    Log.i(TAG, body)
    val line = "${format.get()!!.format(Date(atMs))} $body\n"
    writer.execute { append(line) }
  }

  private fun append(line: String) {
    val f = file() ?: return
    try {
      if (f.length() > MAX_BYTES) {
        val old = File(f.parentFile, "registro-1.txt")
        old.delete()
        f.renameTo(old)
      }
      FileWriter(f, true).use { it.write(line) }
    } catch (_: Exception) { /* il registro non deve mai far cadere l'app */ }
  }
}
