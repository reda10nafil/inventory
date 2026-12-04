// Collegamento Wi-Fi di questo dispositivo (4/12/2026 notte, prova di velocità 13 «tachimetro»): standard (Wi-Fi 4, 5,
// 6, 7), banda, velocità del collegamento in arrivo e in partenza, il massimo che il collegamento con questo modem
// permette, segnale, e che cosa sa fare il dispositivo (standard e bande che supporta).
//
// Tutto viene dal `WifiInfo` del collegamento e dal `WifiManager`, che non chiedono la posizione: niente nome della
// rete né indirizzo del modem (quelli sì la chiederebbero). Lo standard e il massimo sono del COLLEGAMENTO di questo
// dispositivo con il modem, non del modem: «il massimo del modem» si prende come il migliore visto dal team
// (`utils/sync/speedReport.ts`). Larghezza del canale: solo dalla scansione, che chiede la posizione, quindi no.
package expo.modules.sfwifi

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.ScanResult
import android.net.wifi.WifiInfo
import android.net.wifi.WifiManager
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SfWifiModule : Module() {
  private val ctx: Context? get() = appContext.reactContext?.applicationContext

  private fun current(): WifiInfo? {
    val c = ctx ?: return null
    val cm = c.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
    val caps = cm?.getNetworkCapabilities(cm.activeNetwork)
    if (caps == null || !caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) return null
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val info = caps.transportInfo as? WifiInfo
      if (info != null) return info
    }
    @Suppress("DEPRECATION")
    return (c.getSystemService(Context.WIFI_SERVICE) as? WifiManager)?.connectionInfo
  }

  override fun definition() = ModuleDefinition {
    Name("SfWifi")

    // null: non sul Wi-Fi (o niente contesto). Le velocità sono in Mbit/s, -1 se Android non le dice.
    Function("info") {
      val info = current() ?: return@Function null
      val wm = ctx?.getSystemService(Context.WIFI_SERVICE) as? WifiManager
      val out = mutableMapOf<String, Any?>(
        "link" to info.linkSpeed,
        "freq" to info.frequency,
        "rssi" to info.rssi,
        "api" to Build.VERSION.SDK_INT,
      )
      if (wm != null) {
        out["level"] = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) wm.calculateSignalLevel(info.rssi) else -1
        out["levels"] = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) wm.maxSignalLevel else -1
        out["g5"] = wm.is5GHzBandSupported
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        out["tx"] = info.txLinkSpeedMbps
        out["rx"] = info.rxLinkSpeedMbps
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        out["std"] = info.wifiStandard
        out["maxTx"] = info.maxSupportedTxLinkSpeedMbps
        out["maxRx"] = info.maxSupportedRxLinkSpeedMbps
        if (wm != null) {
          out["g6"] = wm.is6GHzBandSupported
          // gli standard che il dispositivo sa fare, dal più nuovo
          val all = mutableListOf(ScanResult.WIFI_STANDARD_11AX, ScanResult.WIFI_STANDARD_11AC, ScanResult.WIFI_STANDARD_11N)
          if (Build.VERSION.SDK_INT >= 33) all.add(0, ScanResult.WIFI_STANDARD_11BE)
          out["can"] = all.filter { wm.isWifiStandardSupported(it) }
        }
      }
      out
    }
  }
}