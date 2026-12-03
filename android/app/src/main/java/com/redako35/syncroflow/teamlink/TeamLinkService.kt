package com.redako35.syncroflow.teamlink

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import androidx.core.app.NotificationCompat
import com.facebook.react.ReactApplication
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import com.facebook.react.modules.core.DeviceEventManagerModule

/**
 * Collegamento col team con l'app in secondo piano (2 dicembre 2026).
 *
 * Senza un servizio in primo piano Android sospende l'app poco dopo che è andata in secondo piano (schermo bloccato,
 * altra app): la presa sulla stessa rete Wi-Fi (porta 47821) smette di rispondere, il collegamento a internet cade e i
 * colleghi la vedono «Ultimo accesso». Questo servizio:
 * - tiene l'app nella classe «servizio in primo piano», con un avviso fisso «Raggiungibile dal team»;
 * - avvia un compito JS senza fine (`SyncroTeamLink`, registrato in `index.js`): finché c'è un compito attivo React
 *   Native non ferma i timer JS, quindi il battito («ci sono», ogni 30 s) e il collegamento a internet continuano.
 * - tiene sveglio il processore (wake lock parziale, lo schermo resta spento) finché il servizio è acceso: senza, con lo
 *   schermo spento il processore si addormenta, i timer JS si fermano e via internet il battito non parte più (provato
 *   sul Poco il 2/12: il computer lo vedeva «Ultimo accesso» mentre sul Wi-Fi rispondeva ancora). Costa batteria: si
 *   spegne con «Raggiungibile con l'app chiusa».
 * - dà il colpo del battito da qui, ogni 30 s (evento `SyncroTeamLinkTick`): con lo schermo spento i timer JS di React
 *   Native non partono nemmeno col processore sveglio (vanno col ritmo dello schermo), mentre un evento da Android sì.
 *   Provato sul Poco il 2/12 con la versione m: wake lock preso, ma dopo 2 minuti il computer lo vedeva «Ultimo accesso».
 * Si avvia solo con l'app aperta (Android 12+ non permette di avviarlo da dietro) e si ferma quando si esce dal team o
 * si spegne «Raggiungibile con l'app chiusa».
 */
class TeamLinkService : Service() {
  private var taskId: Int? = null
  private var taskContext: ReactContext? = null
  private var wakeLock: PowerManager.WakeLock? = null
  /** Wi-Fi senza risparmio energetico: la radio non si addormenta tra un pacchetto e l'altro (3/12, misura sul Poco: ping 2-40 ms). */
  private val wifiLocks = mutableListOf<WifiManager.WifiLock>()
  private val ticker = Handler(Looper.getMainLooper())
  private val tick = object : Runnable {
    override fun run() {
      emitTick()
      ticker.postDelayed(this, TICK_MS)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val title = intent?.getStringExtra(EXTRA_TITLE) ?: "Syncro Flow"
    val text = intent?.getStringExtra(EXTRA_TEXT) ?: "Raggiungibile dal team"
    try {
      val n = notification(title, text)
      if (Build.VERSION.SDK_INT >= 34) startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      else startForeground(NOTIFICATION_ID, n)
    } catch (e: Exception) {
      Log.w(TAG, "avvio in primo piano non riuscito", e)
      stopSelf()
      return START_NOT_STICKY
    }
    holdCpu()
    startTask()
    ticker.removeCallbacks(tick)
    ticker.postDelayed(tick, TICK_MS)
    // se il sistema chiude il processo non si riparte da soli: senza l'app aperta non c'è il motore della chat
    return START_NOT_STICKY
  }

  private fun holdCpu() {
    if (wakeLock?.isHeld == true) return
    try {
      val pm = getSystemService(PowerManager::class.java) ?: return
      wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "SyncroFlow:TeamLink").apply {
        setReferenceCounted(false)
        acquire()
      }
      Log.i(TAG, "processore tenuto sveglio")
    } catch (e: Exception) {
      Log.w(TAG, "wake lock non preso", e)
    }
    holdWifi()
  }

  /**
   * Toglie il risparmio energetico del Wi-Fi finché il servizio è acceso. Con il risparmio la radio si sveglia solo al
   * beacon del modem (circa ogni 100 ms) e i pacchetti in arrivo aspettano: un cambio di pochi byte prende 2-40 ms in
   * più per salto, e di più col ponte. Due blocchi, perché Android li tratta in modo diverso:
   * - LOW_LATENCY (Android 10+): il più forte, ma vale solo con l'app davanti e lo schermo acceso;
   * - HIGH_PERF: vale anche dietro e a schermo spento, ma da Android 14 il sistema lo ignora.
   */
  @Suppress("DEPRECATION")
  private fun holdWifi() {
    if (wifiLocks.isNotEmpty()) return
    val wm = try { applicationContext.getSystemService(WifiManager::class.java) } catch (_: Exception) { null } ?: return
    val modes = mutableListOf<Pair<Int, String>>()
    if (Build.VERSION.SDK_INT >= 29) modes += WifiManager.WIFI_MODE_FULL_LOW_LATENCY to "bassa latenza"
    if (Build.VERSION.SDK_INT < 34) modes += WifiManager.WIFI_MODE_FULL_HIGH_PERF to "alte prestazioni"
    for ((mode, label) in modes) {
      try {
        val lock = wm.createWifiLock(mode, "SyncroFlow:TeamLink:$mode").apply {
          setReferenceCounted(false)
          acquire()
        }
        wifiLocks += lock
        Log.i(TAG, "Wi-Fi senza risparmio ($label)")
      } catch (e: Exception) {
        Log.w(TAG, "blocco Wi-Fi $label non preso", e)
      }
    }
  }

  /** Avvisa il JS che è ora del «ci sono» (ChatContext lo ascolta con `onTeamLinkTick`). */
  private fun emitTick() {
    try {
      val context = (application as? ReactApplication)?.reactHost?.currentReactContext ?: return
      if (!context.hasActiveReactInstance()) return
      context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit(TICK_EVENT, null)
    } catch (e: Exception) {
      Log.w(TAG, "colpo del battito non mandato", e)
    }
  }

  private fun startTask() {
    UiThreadUtil.runOnUiThread {
      if (taskId != null) return@runOnUiThread
      val context = (application as? ReactApplication)?.reactHost?.currentReactContext
      if (context == null) { Log.w(TAG, "React non è pronto: niente compito"); return@runOnUiThread }
      try {
        taskId = HeadlessJsTaskContext.getInstance(context)
          .startTask(HeadlessJsTaskConfig(TASK_KEY, Arguments.createMap(), 0, true))
        taskContext = context
        Log.i(TAG, "compito $TASK_KEY avviato ($taskId)")
      } catch (e: Exception) {
        Log.w(TAG, "compito non avviato", e)
      }
    }
  }

  override fun onDestroy() {
    ticker.removeCallbacks(tick)
    try { wakeLock?.let { if (it.isHeld) it.release() } } catch (_: Exception) { }
    wakeLock = null
    for (lock in wifiLocks) try { if (lock.isHeld) lock.release() } catch (_: Exception) { }
    wifiLocks.clear()
    val id = taskId
    val context = taskContext
    taskId = null
    taskContext = null
    if (id != null && context != null) {
      UiThreadUtil.runOnUiThread {
        try {
          val tasks = HeadlessJsTaskContext.getInstance(context)
          if (tasks.isTaskRunning(id)) tasks.finishTask(id)
        } catch (e: Exception) {
          Log.w(TAG, "compito non chiuso", e)
        }
      }
    }
    Log.i(TAG, "servizio fermato")
    super.onDestroy()
  }

  private fun notification(title: String, text: String): Notification {
    val manager = getSystemService(NotificationManager::class.java)
    if (Build.VERSION.SDK_INT >= 26 && manager?.getNotificationChannel(CHANNEL_ID) == null) {
      val channel = NotificationChannel(CHANNEL_ID, "Collegamento col team", NotificationManager.IMPORTANCE_LOW)
      channel.description = "Avviso fisso mentre il telefono resta raggiungibile dai colleghi con l'app chiusa"
      channel.setShowBadge(false)
      manager?.createNotificationChannel(channel)
    }
    val open = packageManager.getLaunchIntentForPackage(packageName)
    val pending = open?.let {
      PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_notify_sync_noanim)
      .setContentTitle(title)
      .setContentText(text)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setCategory(NotificationCompat.CATEGORY_SERVICE)
      .setContentIntent(pending)
      .build()
  }

  companion object {
    const val TAG = "SyncroTeamLink"
    const val TASK_KEY = "SyncroTeamLink"
    const val CHANNEL_ID = "team-link"
    const val NOTIFICATION_ID = 4782
    const val TICK_EVENT = "SyncroTeamLinkTick"
    const val TICK_MS = 30_000L
    const val EXTRA_TITLE = "title"
    const val EXTRA_TEXT = "text"
  }
}
