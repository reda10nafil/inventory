// Presa TCP del Wi-Fi del negozio (4/12/2026): i byte passano tra JavaScript e Android come Uint8Array <-> ByteArray
// (copia in memoria fatta da Expo con JSI), senza base64. Prima `react-native-tcp-socket` codificava ogni scrittura e
// ogni arrivo in base64 in JavaScript: circa 46 ms per una busta da 45 KB sull'S25.
//
// - Ogni collegamento ha un filo che scrive (coda, una scrittura per volta, poi l'evento `sfWritten`) e uno che legge.
// - Chi legge mette i byte in una coda e manda UN evento `sfData` (solo l'id): JavaScript prende tutto con `read(id)`.
//   Così gli eventi non portano byte e non si moltiplicano quando arrivano tanti pezzi insieme.
// - Nessuna cifratura qui: passano solo buste già chiuse e righe della stretta di mano.
package expo.modules.sfsocket

import android.os.Bundle
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

private const val READ_BUF = 64 * 1024

class SfSocketModule : Module() {
  private val nextId = AtomicInteger(1)
  private val conns = ConcurrentHashMap<Int, Conn>()
  private val servers = ConcurrentHashMap<Int, ServerSocket>()

  private class Out(val seq: Int, val data: ByteArray)
  private val STOP = Out(-1, ByteArray(0))

  private inner class Conn(val id: Int) {
    @Volatile var socket: Socket? = null
    val outQ = LinkedBlockingQueue<Out>()
    val inQ = ConcurrentLinkedQueue<ByteArray>()
    val notified = AtomicBoolean(false)
    val closed = AtomicBoolean(false)
    val seq = AtomicInteger(0)

    fun start(s: Socket) {
      socket = s
      Thread({ readLoop(this, s) }, "sf-read-$id").start()
      Thread({ writeLoop(this, s) }, "sf-write-$id").start()
    }
  }

  private fun event(name: String, vararg pairs: Pair<String, Any?>) {
    val b = Bundle()
    for ((k, v) in pairs) {
      when (v) {
        is Int -> b.putInt(k, v)
        is String -> b.putString(k, v)
        null -> {}
        else -> b.putString(k, v.toString())
      }
    }
    try { sendEvent(name, b) } catch (_: Throwable) { /* app in chiusura */ }
  }

  private fun readLoop(c: Conn, s: Socket) {
    val buf = ByteArray(READ_BUF)
    var error: String? = null
    try {
      val input = s.getInputStream()
      while (!c.closed.get()) {
        val n = input.read(buf)
        if (n < 0) break
        if (n == 0) continue
        c.inQ.add(buf.copyOf(n))
        if (c.notified.compareAndSet(false, true)) event("sfData", "id" to c.id)
      }
    } catch (t: Throwable) {
      error = t.message ?: t.javaClass.simpleName
    }
    // i byte già arrivati si leggono prima della chiusura
    if (c.inQ.isNotEmpty() && c.notified.compareAndSet(false, true)) event("sfData", "id" to c.id)
    closeConn(c, error)
  }

  private fun writeLoop(c: Conn, s: Socket) {
    try {
      val out = s.getOutputStream()
      while (!c.closed.get()) {
        val next = c.outQ.take()
        if (next === STOP) break
        out.write(next.data)
        out.flush()
        event("sfWritten", "id" to c.id, "seq" to next.seq)
      }
    } catch (t: Throwable) {
      closeConn(c, t.message ?: t.javaClass.simpleName)
    }
  }

  private fun closeConn(c: Conn, error: String?) {
    if (!c.closed.compareAndSet(false, true)) return
    try { c.socket?.close() } catch (_: Throwable) {}
    c.outQ.clear()
    c.outQ.offer(STOP)
    event("sfClose", "id" to c.id, "error" to error)
    // la coda in arrivo resta finché JavaScript non la legge (poi `forget`)
  }

  private fun configure(s: Socket) {
    try { s.tcpNoDelay = true } catch (_: Throwable) {}
    try { s.keepAlive = true } catch (_: Throwable) {}
  }

  override fun definition() = ModuleDefinition {
    Name("SfSocket")

    Events("sfListening", "sfServerError", "sfAccept", "sfConnect", "sfData", "sfWritten", "sfClose")

    /** Ascolta su `host:port`. Restituisce l'id del server; poi `sfListening` o `sfServerError`. */
    Function("listen") { host: String, port: Int ->
      val sid = nextId.getAndIncrement()
      Thread({
        val server = ServerSocket()
        try {
          server.reuseAddress = true
          server.bind(InetSocketAddress(host, port))
          servers[sid] = server
          event("sfListening", "id" to sid)
          while (!server.isClosed) {
            val s = server.accept()
            configure(s)
            val c = Conn(nextId.getAndIncrement())
            conns[c.id] = c
            // prima l'evento, poi i fili: JavaScript conosce il collegamento prima dei suoi byte
            event("sfAccept", "server" to sid, "id" to c.id, "addr" to (s.inetAddress?.hostAddress ?: "?"))
            c.start(s)
          }
        } catch (t: Throwable) {
          if (servers.containsKey(sid) || !server.isClosed) event("sfServerError", "id" to sid, "error" to (t.message ?: t.javaClass.simpleName))
        } finally {
          servers.remove(sid)
          try { server.close() } catch (_: Throwable) {}
        }
      }, "sf-listen-$sid").start()
      sid
    }

    Function("closeServer") { id: Int ->
      val s = servers.remove(id)
      try { s?.close() } catch (_: Throwable) {}
    }

    /** Chiama `host:port`. Restituisce subito l'id; poi `sfConnect` o `sfClose` con l'errore. */
    Function("connect") { host: String, port: Int, timeoutMs: Int ->
      val c = Conn(nextId.getAndIncrement())
      conns[c.id] = c
      Thread({
        val s = Socket()
        try {
          configure(s)
          s.connect(InetSocketAddress(host, port), timeoutMs)
          if (c.closed.get()) { s.close(); return@Thread }
          c.start(s)
          event("sfConnect", "id" to c.id)
        } catch (t: Throwable) {
          try { s.close() } catch (_: Throwable) {}
          closeConn(c, t.message ?: t.javaClass.simpleName)
        }
      }, "sf-connect-${c.id}").start()
      c.id
    }

    /** Mette in coda dei byte; restituisce il numero della scrittura (poi `sfWritten`), -1 se chiusa. */
    Function("write") { id: Int, data: ByteArray ->
      val c = conns[id]
      if (c == null || c.closed.get()) -1 else {
        val seq = c.seq.incrementAndGet()
        c.outQ.offer(Out(seq, data))
        seq
      }
    }

    /** Come `write`, con un testo (righe JSON): lo codifica qui in UTF-8. */
    Function("writeText") { id: Int, text: String ->
      val c = conns[id]
      if (c == null || c.closed.get()) -1 else {
        val seq = c.seq.incrementAndGet()
        c.outQ.offer(Out(seq, text.toByteArray(Charsets.UTF_8)))
        seq
      }
    }

    /** Tutti i byte arrivati da quel collegamento (null se nessuno). */
    Function("read") { id: Int ->
      val c = conns[id] ?: return@Function null
      c.notified.set(false)
      val first = c.inQ.poll() ?: return@Function null
      val second = c.inQ.poll() ?: return@Function first
      val all = ByteArrayOutputStream(first.size + second.size + 1024)
      all.write(first)
      all.write(second)
      while (true) { val more = c.inQ.poll() ?: break; all.write(more) }
      all.toByteArray()
    }

    Function("close") { id: Int ->
      val c = conns[id]
      if (c != null) closeConn(c, null)
    }

    /** Dimentica un collegamento chiuso (dopo l'ultima lettura). */
    Function("forget") { id: Int ->
      conns.remove(id)
    }

    /** Solo per la prova di velocità: andata e ritorno di byte tra JavaScript e Android (quanto costa il passaggio). */
    Function("echo") { data: ByteArray -> data }

    OnDestroy {
      for (s in servers.values) try { s.close() } catch (_: Throwable) {}
      servers.clear()
      for (c in conns.values) closeConn(c, null)
      conns.clear()
    }
  }
}
