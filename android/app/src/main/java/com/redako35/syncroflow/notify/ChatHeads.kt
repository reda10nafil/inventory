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

  /** Mostra (o aggiorna) la testa della conversazione; `expand`: apre subito la chat piccola. */
  fun show(ctx: Context, convId: String, photo: Bitmap?, name: String, expand: Boolean) {
    main.post {
      try {
        attach(ctx.applicationContext)
        val f = face ?: return@post
        if (photo != null) f.setImageBitmap(photo) else f.setImageDrawable(ctx.packageManager.getApplicationIcon(ctx.packageName))
        f.contentDescription = "Chat con $name"
        ChatHeads.convId = convId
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
    val dm = ctx.resources.displayMetrics
    val p = WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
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
    params = p
  }

  private fun dismiss() {
    collapse(finish = true)
    try { head?.let { wm?.removeView(it) } } catch (_: Exception) { }
    head = null
    face = null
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
    moveTo(ctx.resources.displayMetrics.widthPixels - size() - dp(8), dp(32))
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

  /** Dove inizia la chat piccola: sotto la testa aperta. */
  fun expandedTop(): Int = dp(32) + size() + dp(16)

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
          }
          if (dragging) {
            p.x = (startX + dx).toInt()
            p.y = (startY + dy).toInt()
            try { wm?.updateViewLayout(v, p) } catch (_: Exception) { }
          }
        }
        MotionEvent.ACTION_UP -> {
          if (dragging) {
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
