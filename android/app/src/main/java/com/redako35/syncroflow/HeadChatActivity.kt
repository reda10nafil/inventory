package com.redako35.syncroflow

import android.content.Intent
import android.graphics.Outline
import android.os.Bundle
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewOutlineProvider
import android.view.WindowManager
import com.facebook.react.ReactApplication
import com.facebook.react.bridge.ReactContext
import com.redako35.syncroflow.notify.ChatHeads

/**
 * La chat piccola della bolla tonda disegnata dall'app (`notify/ChatHeads.kt`), sui telefoni dove la bolla di sistema
 * è quadrata (Poco, MIUI). È la stessa chat della bolla di sistema (`BubbleActivity`, radice React `chatBubble`), in
 * una finestra sotto la testa invece che dentro la bolla del telefono.
 *
 * Una sola, riusata: un'altra conversazione (dalla fila delle teste o con `onNewIntent`) arriva alla chat come evento
 * `syncroHeadOpen`; il «+» della fila manda `syncroHeadList` (la lista dei colleghi).
 */
class HeadChatActivity : BubbleActivity() {
  private var resumed = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    current = this
    place()
  }

  fun isResumedNow(): Boolean = resumed

  /** Passa a un'altra conversazione senza riaprire la finestra. */
  fun openConversation(convId: String) = emit("syncroHeadOpen", convId)

  /** Il «+» della fila: la lista dei colleghi, per aprire un'altra chat. */
  fun showList() = emit("syncroHeadList", "")

  private fun emit(event: String, value: String) {
    try {
      val rc: ReactContext? = (application as ReactApplication).reactHost?.currentReactContext
      rc?.emitDeviceEvent(event, value)
    } catch (_: Exception) { }
  }

  /** La finestra: larga quanto lo schermo meno i margini, sotto la testa, alta come la bolla di sistema. */
  private fun place() {
    val dm = resources.displayMetrics
    val d = dm.density
    val margin = (8 * d).toInt()
    val top = ChatHeads.expandedTop()
    val h = minOf((560 * d).toInt(), dm.heightPixels - top - (16 * d).toInt())
    window.setLayout(dm.widthPixels - 2 * margin, h)
    window.attributes = window.attributes.apply {
      gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
      y = top
      dimAmount = 0.35f
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
      WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH)
    val radius = 16 * d
    window.decorView.outlineProvider = object : ViewOutlineProvider() {
      override fun getOutline(view: View, outline: Outline) { outline.setRoundRect(0, 0, view.width, view.height, radius) }
    }
    window.decorView.clipToOutline = true
  }

  // un tocco fuori dalla chat la chiude, come la bolla di sistema; sopra la finestra c'è la fila delle teste, che
  // gestisce da sé i suoi tocchi
  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (event.actionMasked == MotionEvent.ACTION_OUTSIDE) {
      if (event.y >= 0) moveTaskToBack(true)
      return true
    }
    return super.onTouchEvent(event)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    val id = intent.data?.getQueryParameter("id") ?: return
    openConversation(id)
  }

  override fun onResume() {
    super.onResume()
    resumed = true
    ChatHeads.expandedBack()
  }

  override fun onPause() {
    super.onPause()
    resumed = false
    ChatHeads.expandedGone()
  }

  override fun onDestroy() {
    if (current === this) current = null
    super.onDestroy()
  }

  companion object {
    @Volatile var current: HeadChatActivity? = null
  }
}
