package com.redako35.syncroflow.net

import android.content.Context
import com.facebook.react.modules.network.OkHttpClientFactory
import com.facebook.react.modules.network.OkHttpClientProvider
import com.redako35.syncroflow.log.SyncroLog
import java.util.Collections
import java.util.WeakHashMap
import java.util.concurrent.TimeUnit
import okhttp3.Connection
import okhttp3.ConnectionPool
import okhttp3.OkHttpClient

/**
 * Le richieste HTTP dell'app (fetch di React Native) e le connessioni morte (4/12, ottava prova).
 *
 * Il 4/12 dalle 14:55:51 alle 15:11:55 ogni invio HTTP dell'S25 a Supabase è finito «Aborted» dopo 10 s, mentre il
 * websocket era a posto: dopo un guasto della rete del negozio la connessione HTTP/2 già aperta verso Supabase non
 * portava più niente, ma il telefono la credeva viva e ci rimetteva sopra ogni richiesta. React Native costruisce il
 * client senza tempi massimi e senza «ping», e annullare una richiesta da JavaScript non butta la connessione: è
 * finita solo quando Android l'ha dichiarata persa (circa 16 minuti, i tentativi di TCP).
 *
 * Correzione:
 * - un «ping» HTTP/2 ogni [PING_S] secondi: se il server non risponde entro il ping dopo, OkHttp chiude la connessione
 *   e la richiesta seguente ne apre una nuova;
 * - [reset] (chiamato da JavaScript dopo due invii senza risposta, o quando cambia la rete): butta le connessioni
 *   ferme, così la richiesta dopo ne apre una nuova senza aspettare il ping;
 * - una riga nel registro per ogni connessione nuova, col protocollo (`h2` o `http/1.1`).
 */
object HttpHealth {
  /** Un ping ogni 30 s: l'app manda già un «ci sono» ogni 30 s, la connessione non resta mai ferma (scelta 4/12). */
  const val PING_S = 30L

  private val pool = ConnectionPool()
  private val seen: MutableSet<Connection> = Collections.newSetFromMap(WeakHashMap())

  /** Da chiamare in `MainApplication.onCreate`, prima che React Native crei il suo client. */
  fun install(context: Context) {
    val app = context.applicationContext
    OkHttpClientProvider.setOkHttpClientFactory(object : OkHttpClientFactory {
      override fun createNewNetworkModuleClient(): OkHttpClient =
        OkHttpClientProvider.createClientBuilder(app)
          .connectionPool(pool)
          .pingInterval(PING_S, TimeUnit.SECONDS)
          .addNetworkInterceptor { chain ->
            val c = chain.connection()
            if (c != null && synchronized(seen) { seen.add(c) }) {
              SyncroLog.log("rete", "connessione nuova ${c.protocol()} verso ${chain.request().url.host}")
            }
            chain.proceed(chain.request())
          }
          .build()
    })
  }

  /** Butta le connessioni ferme (quelle con una richiesta in corso restano finché finisce). Righe nel registro. */
  fun reset(why: String): String {
    val before = pool.connectionCount()
    val idle = pool.idleConnectionCount()
    pool.evictAll()
    val after = pool.connectionCount()
    val msg = "connessioni HTTP rifatte ($why): prima $before ($idle ferme), dopo $after"
    SyncroLog.log("rete", msg)
    return msg
  }
}
