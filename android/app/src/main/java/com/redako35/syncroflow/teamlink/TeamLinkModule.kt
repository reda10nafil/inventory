package com.redako35.syncroflow.teamlink

import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiManager
import android.util.Log
import com.facebook.react.bridge.Arguments
import java.net.Inet4Address
import java.net.InetAddress
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/** `SyncroTeamLink.start(titolo, testo)` / `stop()`: il servizio di `TeamLinkService`. Risponde true se è partito. */
class TeamLinkModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = "SyncroTeamLink"

  @ReactMethod
  fun start(title: String, text: String, promise: Promise) {
    try {
      val intent = Intent(ctx, TeamLinkService::class.java)
        .putExtra(TeamLinkService.EXTRA_TITLE, title)
        .putExtra(TeamLinkService.EXTRA_TEXT, text)
      ContextCompat.startForegroundService(ctx, intent)
      promise.resolve(true)
    } catch (e: Exception) {
      // per esempio Android 12+ con l'app già dietro: si riprova alla prossima apertura
      Log.w(TeamLinkService.TAG, "servizio non avviato", e)
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun stop(promise: Promise) {
    try {
      ctx.stopService(Intent(ctx, TeamLinkService::class.java))
      promise.resolve(true)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  /** L'app è andata dietro (o è tornata davanti): con l'app dietro il servizio dà il colpo dei timer (4/12). */
  @ReactMethod
  fun appBehind(behind: Boolean) {
    TeamLinkService.appBehind = behind
    if (behind) TeamLinkService.instance?.kickFast()
  }

  /** Internet (4/12): butta le connessioni HTTP ferme, la prossima richiesta ne apre una nuova. */
  @ReactMethod
  fun resetHttp(why: String) {
    try { com.redako35.syncroflow.net.HttpHealth.reset(why) } catch (e: Exception) { Log.w(TeamLinkService.TAG, "reset HTTP", e) }
  }

  /** Prova di velocità (3/12): l'indirizzo del modem (la strada predefinita della rete Wi-Fi), o null. */
  @ReactMethod
  fun gateway(promise: Promise) {
    try {
      val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
      // la rete Wi-Fi, non quella attiva: con una VPN accesa (Tailscale sull'S25) l'attiva è la VPN, senza modem
      @Suppress("DEPRECATION")
      val nets = listOfNotNull(cm.activeNetwork) + cm.allNetworks.toList()
      val wifi = nets.firstOrNull { cm.getNetworkCapabilities(it)?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true }
      val gw = wifi?.let { cm.getLinkProperties(it) }?.routes
        ?.firstOrNull { it.isDefaultRoute && it.gateway is Inet4Address }?.gateway?.hostAddress
      // con la VPN Android può non mostrare la rete Wi-Fi all'app: il modem detto dal DHCP del Wi-Fi
      @Suppress("DEPRECATION")
      val dhcp = (ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager)?.dhcpInfo?.gateway ?: 0
      val fromDhcp = if (dhcp != 0) "${dhcp and 255}.${(dhcp shr 8) and 255}.${(dhcp shr 16) and 255}.${(dhcp shr 24) and 255}" else null
      promise.resolve(gw ?: fromDhcp)
    } catch (e: Exception) {
      promise.resolve(null)
    }
  }

  /** Andata e ritorno verso un indirizzo (ICMP di Android, `isReachable`): ms per ogni tentativo, -1 se non risponde. */
  @ReactMethod
  fun pingHost(host: String, count: Int, promise: Promise) {
    Thread {
      val out = Arguments.createArray()
      try {
        val addr = InetAddress.getByName(host)
        repeat(count.coerceIn(1, 20)) {
          val t0 = System.nanoTime()
          val ok = addr.isReachable(1000)
          out.pushDouble(if (ok) (System.nanoTime() - t0) / 1e6 else -1.0)
          Thread.sleep(80)
        }
      } catch (e: Exception) {
        Log.w(TeamLinkService.TAG, "prova verso il modem non riuscita", e)
      }
      promise.resolve(out)
    }.start()
  }
}
