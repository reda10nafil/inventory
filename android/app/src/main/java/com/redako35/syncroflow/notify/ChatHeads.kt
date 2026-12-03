package com.redako35.syncroflow.notify

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.TextView
import com.redako35.syncroflow.HeadChatActivity

/**
 * La bolla tonda disegnata dall'app (3 dicembre 2026, richiesta dell'utente). Sui telefoni dove la bolla di sistema
 * è quadrata (Poco X3 Pro, MIUI 13: il telefono la disegna con la forma delle sue icone) la chat a bolla diventa una
 * «testa» rotonda sopra le altre app, come sull'S25: la foto di chi scrive, si trascina, al tocco apre la chat piccola
 * (`HeadChatActivity`, la stessa radice React `chatBubble` della bolla di sistema).
 *
 * Serve il permesso «Mostra sopra le altre app» (lo chiede l'app). Dove la bolla di sistema è già tonda
 * (`NotifyModule.ROUND_SHAPE`) non si usa mai.
 */
@SuppressLint("StaticFieldLeak", "ClickableViewAccessibility")
object ChatHeads {
  private const val TAG = "SyncroHeads"
  private val main = Handler(Looper.getMainLooper())

  private var app: Context? = null
  private var wm: WindowManager? = null
  private var head: FrameLayout? = null
  private var face: ImageView? = null
  private var params: WindowManager.LayoutParams? = null
  private var badge: TextView? = null
  private var trash: View? = null

  /** La conversazione della testa (null: nessuna testa). */
  @Volatile var convId: String? = null
    private set
  private var expanded = false
  private var restX = 0
  private var restY = 0

  fun canDraw(ctx: Context): Boolean = Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx)

  /** La testa al posto della bolla di sistema: solo dove quella è quadrata e se l'app può comparire sopra le altre. */
  fun wanted(ctx: Context): Boolean = Build.VERSION.SDK_INT >= 30 && !NotifyModule.ROUND_SHAPE && canDraw(ctx)

  private fun dp(v: Int): Int = ((app?.resources?.displayMetrics?.density ?: 3f) * v).toInt()

  private fun size(): Int = dp(56)

  /** Mostra (o aggiorna) la testa della conversazione; `expand`: apre subito la chat piccola; `unread`: i messaggi
   *  nuovi, nel tondino rosso (l'anteprima è la notifica, come oggi). */
  fun show(ctx: Context, convId: String, photo: Bitmap?, name: String, expand: Boolean, unread: Int = 0) {
    main.post {
      try {
        attach(ctx.applicationContext)
        val f = face ?: return@post
        f.setImageBitmap(photo ?: appFace(ctx))
        f.contentDescription = "Chat con $name"
        ChatHeads.convId = convId
        setUnread(if (expand) 0 else unread)
        if (expand) expand()
      } catch (e: Exception) {
        Log.w(TAG, "testa non mostrata", e)
      }
    }
  }

  /** Toglie la testa (e chiude la chat piccola) se è quella della conversazione; senza id, qualunque. */
  fun hide(convId: String? = null) {
    main.post {
      if (convId != null && convId != ChatHeads.convId) return@post
      dismiss()
    }
  }

  /** Senza foto (gruppo, collega senza foto): l'icona dell'app in un cerchio, come la bolla di sistema. */
  private fun appFace(ctx: Context): Bitmap {
    val px = NotifyModule.HEAD_PX
    val out = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
    val c = android.graphics.Canvas(out)
    val path = android.graphics.Path().apply { addCircle(px / 2f, px / 2f, px / 2f, android.graphics.Path.Direction.CW) }
    c.clipPath(path)
    c.drawColor(0xFFFFFFFF.toInt())
    val icon = ctx.packageManager.getApplicationIcon(ctx.packageName)
    // un'icona adattiva va allargata: il suo disegno utile sta nelle 72 parti centrali di 108
    val extra = if (icon is android.graphics.drawable.AdaptiveIconDrawable) px * 18 / 72 else 0
    icon.setBounds(-extra, -extra, px + extra, px + extra)
    icon.draw(c)
    return out
  }

  /** La conversazione è stata letta (aperta nella chat piccola): via il numero. */
  fun read(convId: String) {
    main.post { if (convId == ChatHeads.convId) setUnread(0) }
  }

  private fun setUnread(n: Int) {
    val b = badge ?: return
    b.text = if (n > 9) "9+" else n.toString()
    b.visibility = if (n > 0) View.VISIBLE else View.GONE
  }

  private fun attach(ctx: Context) {
    if (head != null) return
    app = ctx
    val w = ctx.getSystemService(WindowManager::class.java) ?: return
    wm = w
    val s = size()
    val img = ImageView(ctx).apply {
      scaleType = ImageView.ScaleType.CENTER_CROP
      clipToOutline = true
      outlineProvider = object : android.view.ViewOutlineProvider() {
        override fun getOutline(view: View, outline: android.graphics.Outline) { outline.setOval(0, 0, view.width, view.height) }
      }
      elevation = dp(4).toFloat()
    }
    val box = FrameLayout(ctx).apply {
      val pad = dp(4)
      setPadding(pad, pad, pad, pad)
      clipToPadding = false
      addView(img, FrameLayout.LayoutParams(s, s))
    }
    val dot = TextView(ctx).apply {
      setTextColor(0xFFFFFFFF.toInt())
      textSize = 11f
      gravity = Gravity.CENTER
      typeface = android.graphics.Typeface.DEFAULT_BOLD
      background = android.graphics.drawable.GradientDrawable().apply { shape = android.graphics.drawable.GradientDrawable.OVAL; setColor(0xFFE53935.toInt()) }
      elevation = dp(6).toFloat()
      visibility = View.GONE
    }
    box.addView(dot, FrameLayout.LayoutParams(dp(20), dp(20), Gravity.TOP or Gravity.END))
    val dm = ctx.resources.displayMetrics
    val p = WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      // coordinate dall'angolo dello schermo (non da sotto la barra di stato), come la finestra della chat piccola
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = dm.widthPixels - s - dp(8)
      y = dm.heightPixels / 4
    }
    box.setOnTouchListener(Dragger())
    w.addView(box, p)
    head = box
    face = img
    badge = dot
    params = p
  }

  /** La «X» in basso durante il trascinamento: la testa lasciata lì si chiude (come le bolle di Android). */
  private fun showTrash(ctx: Context) {
    if (trash != null) return
    val w = wm ?: return
    val t = TextView(ctx).apply {
      text = "✕"
      textSize = 22f
      gravity = Gravity.CENTER
      setTextColor(0xFFFFFFFF.toInt())
      background = android.graphics.drawable.GradientDrawable().apply { shape = android.graphics.drawable.GradientDrawable.OVAL; setColor(0x99000000.toInt()) }
    }
    val p = WindowManager.LayoutParams(dp(64), dp(64), WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSLUCENT).apply {
      gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
      y = dp(48)
    }
    try { w.addView(t, p); trash = t } catch (_: Exception) { }
  }

  private fun hideTrash() {
    try { trash?.let { wm?.removeView(it) } } catch (_: Exception) { }
    trash = null
  }

  /** La testa è sopra la «X»? */
  private fun overTrash(p: WindowManager.LayoutParams, v: View): Boolean {
    val dm = v.context.resources.displayMetrics
    val cx = p.x + v.width / 2f
    val cy = p.y + v.height / 2f
    val tx = dm.widthPixels / 2f
    val ty = dm.heightPixels - dp(48) - dp(32).toFloat()
    return Math.hypot((cx - tx).toDouble(), (cy - ty).toDouble()) < dp(80)
  }

  private fun dismiss() {
    collapse(finish = true)
    hideTrash()
    try { head?.let { wm?.removeView(it) } } catch (_: Exception) { }
    head = null
    face = null
    badge = null
    params = null
    convId = null
    expanded = false
  }

  /** Apre la chat piccola sotto la testa, che va in alto a destra (come la bolla di sistema aperta). */
  private fun expand() {
    val ctx = app ?: return
    val id = convId ?: return
    val p = params ?: return
    if (!expanded) { restX = p.x; restY = p.y }
    expanded = true
    moveTo(ctx.resources.displayMetrics.widthPixels - box() - dp(4), openY())
    try {
      val i = Intent(Intent.ACTION_VIEW, NotifyModule.threadUri(id), ctx, HeadChatActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      ctx.startActivity(i)
      Log.i(TAG, "chat piccola aperta per $id")
    } catch (e: Exception) {
      Log.w(TAG, "chat piccola non aperta", e)
    }
  }

  /** Chiude la chat piccola (resta la testa). */
  fun collapse(finish: Boolean = false) {
    main.post {
      HeadChatActivity.current?.let { a -> if (finish) a.finish() else a.moveTaskToBack(true) }
    }
  }

  /** La testa con il suo margine (il tondino rosso sporge nel margine). */
  private fun box(): Int = size() + 2 * dp(4)

  /** Altezza della testa aperta: subito sotto la barra di stato. */
  private fun openY(): Int {
    val r = app?.resources ?: return dp(32)
    val id = r.getIdentifier("status_bar_height", "dimen", "android")
    return (if (id > 0) r.getDimensionPixelSize(id) else dp(24)) + dp(4)
  }

  /** Dove inizia la chat piccola: sotto la testa aperta, che così non copre i tasti in alto. */
  fun expandedTop(): Int = openY() + box() + dp(4)

  /** La chat piccola non è più davanti: la testa torna dov'era. */
  fun expandedGone() {
    main.post {
      if (!expanded) return@post
      expanded = false
      if (head != null) moveTo(restX, restY)
    }
  }

  private fun moveTo(x: Int, y: Int) {
    val p = params ?: return
    val v = head ?: return
    val sx = p.x
    val sy = p.y
    ValueAnimator.ofFloat(0f, 1f).apply {
      duration = 180
      addUpdateListener { a ->
        val f = a.animatedValue as Float
        p.x = (sx + (x - sx) * f).toInt()
        p.y = (sy + (y - sy) * f).toInt()
        try { wm?.updateViewLayout(v, p) } catch (_: Exception) { }
      }
      start()
    }
  }

  private class Dragger : View.OnTouchListener {
    private var downX = 0f
    private var downY = 0f
    private var startX = 0
    private var startY = 0
    private var dragging = false

    override fun onTouch(v: View, e: MotionEvent): Boolean {
      val p = params ?: return false
      when (e.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          downX = e.rawX; downY = e.rawY; startX = p.x; startY = p.y; dragging = false
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = e.rawX - downX
          val dy = e.rawY - downY
          if (!dragging && Math.hypot(dx.toDouble(), dy.toDouble()) > ViewConfiguration.get(v.context).scaledTouchSlop) {
            dragging = true
            if (expanded) collapse()
            showTrash(v.context)
          }
          if (dragging) {
            p.x = (startX + dx).toInt()
            p.y = (startY + dy).toInt()
            try { wm?.updateViewLayout(v, p) } catch (_: Exception) { }
          }
        }
        MotionEvent.ACTION_UP -> {
          if (dragging) {
            hideTrash()
            if (overTrash(p, v)) { dismiss(); return true }
            val w = v.context.resources.displayMetrics.widthPixels
            val toRight = p.x + v.width / 2 > w / 2
            moveTo(if (toRight) w - v.width - dp(4) else dp(4), p.y)
          } else if (expanded) {
            collapse()
          } else {
            expand()
          }
        }
      }
      return true
    }
  }
}
