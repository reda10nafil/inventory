package com.redako35.syncroflow.teamlink

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.redako35.syncroflow.log.SyncroLog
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
 * - dà il colpo dei timer, ogni 200 ms, solo con lo schermo spento o l'app dietro (evento `SyncroTimerTick`, 4/12):
 *   la parte JS fa partire da lì i suoi `setTimeout` scaduti (`utils/bgTimers.ts`). Misurato sul Poco il 4/12: a
 *   schermo spento il processore è sveglio e il Wi-Fi risponde, ma senza timer ogni richiesta a internet resta appesa
 *   (182 e 341 s) e il canale di internet cade dopo circa 65 s. Con lo schermo acceso e l'app davanti il colpo è fermo.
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

  // --- colpo dei timer (4/12) ---
  private var timerThread: HandlerThread? = null
  private var timerHandler: Handler? = null
  @Volatile private var screenOff = false
  @Volatile private var fastRunning = false
  private val fast = object : Runnable {
    override fun run() {
      if (!wantFast()) { fastRunning = false; SyncroLog.log("battito", "colpo dei timer fermo (schermo acceso, app davanti)"); return }
      emit(TIMER_EVENT)
      timerHandler?.postDelayed(this, FAST_MS)
    }
  }
  private val screenReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      screenOff = intent?.action == Intent.ACTION_SCREEN_OFF
      kickFast()
    }
  }

  private fun wantFast() = screenOff || appBehind

  /** Accende il colpo dei timer se serve e non gira già. */
  fun kickFast() {
    val h = timerHandler ?: return
    synchronized(this) {
      if (fastRunning || !wantFast()) return
      fastRunning = true
    }
    SyncroLog.log("battito", "colpo dei timer acceso (${if (screenOff) "schermo spento" else "app dietro"})")
    h.post(fast)
  }

  private fun startFast() {
    if (timerThread != null) return
    val t = HandlerThread("sf-timer").apply { start() }
    timerThread = t
    timerHandler = Handler(t.looper)
    screenOff = try { getSystemService(PowerManager::class.java)?.isInteractive == false } catch (_: Exception) { false }
    try {
      val filter = IntentFilter().apply { addAction(Intent.ACTION_SCREEN_OFF); addAction(Intent.ACTION_SCREEN_ON) }
      ContextCompat.registerReceiver(this, screenReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
    } catch (e: Exception) { Log.w(TAG, "schermo acceso/spento non ascoltato", e) }
    instance = this
    kickFast()
  }

  private fun stopFast() {
    instance = null
    try { unregisterReceiver(screenReceiver) } catch (_: Exception) { }
    timerHandler?.removeCallbacksAndMessages(null)
    timerThread?.quitSafely()
    timerThread = null
    timerHandler = null
    fastRunning = false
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
    startFast()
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
  private fun emitTick() = emit(TICK_EVENT)

  private fun emit(event: String) {
    try {
      val context = (application as? ReactApplication)?.reactHost?.currentReactContext ?: return
      if (!context.hasActiveReactInstance()) return
      context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit(event, null)
    } catch (e: Exception) {
      Log.w(TAG, "colpo $event non mandato", e)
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
    stopFast()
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
    const val TIMER_EVENT = "SyncroTimerTick"
    const val FAST_MS = 200L
    /** il servizio acceso (per il colpo dei timer chiesto dalla parte JS) */
    @Volatile var instance: TeamLinkService? = null
    /** la parte JS dice che l'app è dietro (`SyncroTeamLink.appBehind`) */
    @Volatile var appBehind = false
    const val EXTRA_TITLE = "title"
    const val EXTRA_TEXT = "text"
  }
}
