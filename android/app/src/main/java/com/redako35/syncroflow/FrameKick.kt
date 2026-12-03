package com.redako35.syncroflow

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Choreographer
import com.redako35.syncroflow.log.SyncroLog

/**
 * Sblocco dei frame (3/12, tag NFC sul Poco con MIUI 13).
 *
 * Il registro attività ha mostrato che una MainActivity creata subito dopo la chiusura dalle recenti, col processo
 * ancora vivo, a volte non riceve più frame da Android (1 frame in 4 s, thread principale libero): schermo bianco,
 * timer JS fermi, finché l'attività non va in pausa e torna (Indietro, Home tenuto premuto). Succede col tag vero,
 * non con lo stesso link mandato da adb: la causa è dentro MIUI, non nell'app.
 *
 * Qui: a ogni ripresa con la finestra attiva si contano i frame per un attimo; se non arrivano, l'app fa da sola
 * quella pausa e ripresa aprendo e chiudendo subito un'attività trasparente (`FrameKickActivity`). Al massimo due
 * tentativi per ripresa; ogni passo va nel registro (categoria `motore`).
 */
object FrameKick {
  private const val CHECK_MS = 700L
  private const val MAX_KICKS = 2
  private val main = Handler(Looper.getMainLooper())
  private var kicks = 0
  private var kicking = false
  private var token = Any()

  /** La finestra dell'app ha il fuoco: si controlla che arrivino i frame (dopo un rimbalzo si continua a contare). */
  fun check(activity: Activity) {
    if (!kicking) kicks = 0
    kicking = false
    val me = Any()
    token = me
    var frames = 0
    val counter = object : Choreographer.FrameCallback {
      override fun doFrame(frameTimeNanos: Long) {
        frames++
        if (token === me && frames < 3) Choreographer.getInstance().postFrameCallback(this)
      }
    }
    Choreographer.getInstance().postFrameCallback(counter)
    main.postDelayed({
      if (token !== me) return@postDelayed
      Choreographer.getInstance().removeFrameCallback(counter)
      if (frames >= 2) {
        if (kicks > 0) SyncroLog.log("motore", "frame tornati dopo $kicks rimbalzi")
        return@postDelayed
      }
      if (activity.isFinishing || !activity.hasWindowFocus()) return@postDelayed
      if (kicks >= MAX_KICKS) {
        SyncroLog.log("motore", "frame ancora fermi dopo $kicks rimbalzi: niente altro")
        return@postDelayed
      }
      kicks++
      kicking = true
      SyncroLog.log("motore", "frame fermi ($frames in $CHECK_MS ms): rimbalzo $kicks")
      activity.startActivity(Intent(activity, FrameKickActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NO_ANIMATION))
      @Suppress("DEPRECATION")
      activity.overridePendingTransition(0, 0)
    }, CHECK_MS)
  }

  /** La finestra ha perso il fuoco (pausa, altra app): il controllo in corso non vale più. */
  fun cancel() {
    token = Any()
  }
}

/** Attività trasparente che si chiude appena è davanti: mette in pausa e riprende MainActivity (FrameKick). */
class FrameKickActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
  }

  override fun onResume() {
    super.onResume()
    // con l'Handler e non con la finestra: senza frame una vista non ancora disegnata non esegue i suoi post
    Handler(Looper.getMainLooper()).post {
      finish()
      @Suppress("DEPRECATION")
      overridePendingTransition(0, 0)
    }
  }
}
