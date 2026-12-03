package com.redako35.syncroflow

import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.redako35.syncroflow.log.SyncroLog

/**
 * L'app e la chat a bolla sono due attività React che usano lo stesso motore (ReactHost). Android può tenerle aperte
 * insieme: la bolla resta accesa mentre l'app torna davanti. Il motore però conosce una sola attività «corrente» e se
 * a mettersi in pausa è l'altra si ferma con un errore (`Pausing an activity that is not the current activity`):
 * l'app si chiudeva toccando «Apri nell'app» nella bolla (S25, 3/12).
 *
 * Qui le due attività si passano il motore: chi va in pausa lo mette in pausa solo se è sua; se l'altra è ancora
 * aperta, il motore passa a lei invece di fermarsi.
 */
private object HostShare {
  val alive = LinkedHashSet<ReactActivity>()
  val resumed = LinkedHashSet<ReactActivity>()
  var current: ReactActivity? = null
}

/** L'attività che ha il motore adesso (l'app, la bolla o nessuna): serve a togliere la bolla quando la stessa chat
 *  è aperta nell'app (3/12, «doppia chat» sull'S25). */
internal fun frontReactActivity(): ReactActivity? = HostShare.current?.takeIf { it in HostShare.resumed }

/** Chiamato ogni volta che il motore passa dall'app alla bolla o viceversa (lo imposta SyncroNotify). Aprire o chiudere
 *  la bolla sopra l'app non sempre fa cambiare lo stato dell'app per React Native: così la chat lo sa lo stesso. */
internal var frontChanged: (() -> Unit)? = null

private fun ReactActivity.short() = "${javaClass.simpleName}@${Integer.toHexString(System.identityHashCode(this))}"

/** Registro attività (3/12): quale strada prende il motore a ogni passaggio, con lo stato di HostShare. */
private fun hostLog(step: String) {
  SyncroLog.log("motore", "$step | vive=${HostShare.alive.map { it.short() }} davanti=${HostShare.resumed.map { it.short() }} corrente=${HostShare.current?.short()}")
}

open class SharedHostDelegate(activity: ReactActivity, mainComponentName: String, fabricEnabled: Boolean) :
    DefaultReactActivityDelegate(activity, mainComponentName, fabricEnabled) {

  override fun onCreate(savedInstanceState: Bundle?) {
    HostShare.alive.add(reactActivity)
    super.onCreate(savedInstanceState)
  }

  override fun onResume() {
    val me = reactActivity
    HostShare.resumed.remove(me)
    HostShare.resumed.add(me)
    HostShare.current = me
    super.onResume()
    hostLog("${me.short()} onResume: motore a questa")
    frontChanged?.invoke()
  }

  override fun onPause() {
    val me = reactActivity
    HostShare.resumed.remove(me)
    // il motore è già passato all'altra attività: non tocca a questa fermarlo
    if (HostShare.current !== me) { hostLog("${me.short()} onPause: il motore è di un'altra, non lo fermo"); return }
    val other = HostShare.resumed.lastOrNull()
    if (other != null) {
      HostShare.current = other
      reactHost?.onHostResume(other, other)
      hostLog("${me.short()} onPause: motore passato a ${other.short()}")
      frontChanged?.invoke()
      return
    }
    super.onPause()
    hostLog("${me.short()} onPause: motore in pausa")
  }

  override fun onDestroy() {
    val me = reactActivity
    HostShare.alive.remove(me)
    HostShare.resumed.remove(me)
    if (HostShare.current === me && HostShare.alive.isNotEmpty()) {
      // l'altra attività è ancora viva: si chiude solo questa finestra, il motore resta
      reactDelegate?.unloadApp()
      hostLog("${me.short()} onDestroy: solo la finestra, il motore resta")
      return
    }
    if (HostShare.current === me) HostShare.current = null
    super.onDestroy()
    hostLog("${me.short()} onDestroy: motore chiuso con l'attività")
  }
}
