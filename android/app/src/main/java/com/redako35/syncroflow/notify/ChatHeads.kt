package com.redako35.syncroflow.notify

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Outline
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.AdaptiveIconDrawable
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewOutlineProvider
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import com.redako35.syncroflow.HeadChatActivity

/**
 * La bolla tonda disegnata dall'app (3 dicembre 2026, richiesta dell'utente). Sui telefoni dove la bolla di sistema
 * è quadrata (Poco X3 Pro, MIUI 13: il telefono la disegna con la forma delle sue icone) la chat a bolla diventa una
 * pila di «teste» rotonde sopra le altre app, come sull'S25:
 *
 * - chiusa: la pila delle conversazioni (davanti l'ultima), la foto con il simbolo dell'app nell'angolo e il numero
 *   dei messaggi nuovi; si trascina, lasciata sulla X in basso si chiude;
 * - aperta: in alto la fila delle teste e il «+» (la lista dei colleghi, per aprire un'altra chat); sotto la chat
 *   piccola (`HeadChatActivity`, la stessa radice React `chatBubble` della bolla di sistema). Toccare un'altra testa
 *   passa a quella chat, toccare quella aperta chiude.
 *
 * Serve il permesso «Mostra sopra le altre app» (lo chiede l'app). Prima pensata solo dove la bolla di sistema è
 * quadrata; poi (3/12) l'utente l'ha voluta su tutti i telefoni, S25 compreso. Senza permesso resta la bolla del
 * telefono (`NotifyModule`, tonda o quadrata secondo `ROUND_SHAPE`).
 */
@SuppressLint("StaticFieldLeak", "ClickableViewAccessibility")
object ChatHeads {
  private const val TAG = "SyncroHeads"
  private const val MAX_HEADS = 5
  private val main = Handler(Looper.getMainLooper())

  private class Head(val convId: String, var name: String, var face: Bitmap, var unread: Int)

  private var app: Context? = null
  private var wm: WindowManager? = null
  /** davanti l'ultima arrivata (in fondo alla lista) */
  private val heads = ArrayList<Head>()
  private var badgeIcon: Bitmap? = null

  private var stack: FrameLayout? = null
  private var stackParams: WindowManager.LayoutParams? = null
  /** dove l'utente ha lasciato la pila: ci torna dopo ogni apertura */
  private var stackX = -1
  private var stackY = -1
  private var row: LinearLayout? = null
  private var trash: View? = null

  /** La conversazione nella chat piccola. */
  @Volatile private var current: String? = null
  @Volatile var expanded = false
    private set

  fun canDraw(ctx: Context): Boolean = Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx)

  /** La bolla dell'app al posto di quella del telefono, su tutti i telefoni (3/12, scelta dell'utente: il «+» della
   *  bolla Samsung mostra solo le bolle chiuse e non si può cambiare), se l'app può comparire sopra le altre. */
  fun wanted(ctx: Context): Boolean = Build.VERSION.SDK_INT >= 30 && canDraw(ctx)

  private fun dp(v: Int): Int = ((app?.resources?.displayMetrics?.density ?: 3f) * v).toInt()
  private fun size(): Int = dp(56)
  /** La testa con il suo margine (il numero rosso sporge nel margine). */
  private fun box(): Int = size() + 2 * dp(4)

  // ---------------------------------------------------------------- chiamate da NotifyModule e HeadChatActivity

  /** Mostra (o aggiorna) la testa della conversazione e la porta davanti. `expand`: apre subito la chat piccola;
   *  `unread`: i messaggi nuovi (l'anteprima resta la notifica, come oggi). */
  fun show(ctx: Context, convId: String, photo: Bitmap?, name: String, expand: Boolean, unread: Int = 0) {
    main.post {
      try {
        app = ctx.applicationContext
        val face = photo ?: appFace(ctx, NotifyModule.HEAD_PX)
        val h = heads.firstOrNull { it.convId == convId }
        if (h != null) {
          heads.remove(h)
          h.name = name
          h.face = face
          if (!expand) h.unread = unread
          heads.add(h)
        } else {
          heads.add(Head(convId, name, face, if (expand) 0 else unread))
          while (heads.size > MAX_HEADS) heads.removeAt(0)
        }
        if (expand) expand(convId)
        else if (expanded) drawRow()
        else drawStack()
      } catch (e: Exception) {
        Log.w(TAG, "testa non mostrata", e)
      }
    }
  }

  /** Nella chat piccola si è aperta un'altra conversazione (dalla lista del «+»): diventa una testa della fila. */
  fun opened(ctx: Context, convId: String, photo: Bitmap?, name: String) {
    main.post {
      if (!expanded) return@post
      current = convId
      val h = heads.firstOrNull { it.convId == convId }
      if (h == null) {
        heads.add(Head(convId, name, photo ?: appFace(ctx, NotifyModule.HEAD_PX), 0))
        while (heads.size > MAX_HEADS) heads.removeAt(0)
      } else h.unread = 0
      drawRow()
    }
  }

  /** Toglie la testa della conversazione (aperta nell'app: niente doppia chat); senza id, tutte. */
  fun hide(convId: String? = null) {
    main.post {
      if (convId == null) return@post dismissAll()
      val h = heads.firstOrNull { it.convId == convId } ?: return@post
      heads.remove(h)
      if (heads.isEmpty()) return@post dismissAll()
      if (expanded && current == convId) closeChat(finish = true) else if (expanded) drawRow() else drawStack()
    }
  }

  /** La conversazione è stata letta (aperta nella chat piccola): via il numero. */
  fun read(convId: String) {
    main.post {
      val h = heads.firstOrNull { it.convId == convId } ?: return@post
      if (h.unread == 0) return@post
      h.unread = 0
      if (expanded) drawRow() else drawStack()
    }
  }

  /** Dove inizia la chat piccola: sotto la fila delle teste, che così non copre i tasti in alto. */
  fun expandedTop(): Int = openY() + box() + dp(8)

  /** La chat piccola è tornata davanti (schermo riacceso, dalle app recenti): di nuovo la fila. */
  fun expandedBack() {
    main.post {
      if (expanded || heads.isEmpty()) return@post
      expanded = true
      removeStack()
      drawRow()
    }
  }

  /** La chat piccola non è più davanti (Indietro, Home, tocco fuori): la fila torna pila. */
  fun expandedGone() {
    main.post {
      if (!expanded) return@post
      expanded = false
      removeRow()
      if (heads.isNotEmpty()) drawStack()
    }
  }

  // ---------------------------------------------------------------- aperta / chiusa

  private fun expand(convId: String) {
    val ctx = app ?: return
    current = convId
    heads.firstOrNull { it.convId == convId }?.unread = 0
    expanded = true
    removeStack()
    drawRow()
    val open = HeadChatActivity.current
    if (open != null && open.isResumedNow()) { open.openConversation(convId); return }
    try {
      val i = Intent(Intent.ACTION_VIEW, NotifyModule.threadUri(convId), ctx, HeadChatActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      ctx.startActivity(i)
      Log.i(TAG, "chat piccola aperta per $convId")
    } catch (e: Exception) {
      Log.w(TAG, "chat piccola non aperta", e)
      expandedGone()
    }
  }

  /** Chiude la chat piccola (le teste restano, tornano pila). */
  private fun closeChat(finish: Boolean = false) {
    HeadChatActivity.current?.let { a -> if (finish) a.finish() else a.moveTaskToBack(true) }
    if (expanded) {
      expanded = false
      removeRow()
      if (heads.isNotEmpty()) drawStack()
    }
  }

  private fun dismissAll() {
    closeChat(finish = true)
    hideTrash()
    removeStack()
    removeRow()
    heads.clear()
    current = null
  }

  // ---------------------------------------------------------------- disegno

  /** Una testa: la foto rotonda, il simbolo dell'app in basso a destra (come la bolla dell'S25), il numero rosso. */
  private fun faceView(ctx: Context, h: Head): FrameLayout {
    val s = size()
    val img = ImageView(ctx).apply {
      setImageBitmap(h.face)
      scaleType = ImageView.ScaleType.CENTER_CROP
      elevation = dp(4).toFloat()
      outlineProvider = object : ViewOutlineProvider() {
        override fun getOutline(view: View, outline: Outline) { outline.setOval(0, 0, view.width, view.height) }
      }
      clipToOutline = true
      contentDescription = "Chat con ${h.name}"
    }
    val box = FrameLayout(ctx).apply {
      val pad = dp(4)
      setPadding(pad, pad, pad, pad)
      clipToPadding = false
      clipChildren = false
      addView(img, FrameLayout.LayoutParams(s, s))
    }
    val mark = ImageView(ctx).apply {
      setImageBitmap(badgeIcon ?: appFace(ctx, dp(20)).also { badgeIcon = it })
      elevation = dp(5).toFloat()
    }
    box.addView(mark, FrameLayout.LayoutParams(dp(20), dp(20), Gravity.BOTTOM or Gravity.END))
    if (h.unread > 0) {
      val dot = TextView(ctx).apply {
        text = if (h.unread > 9) "9+" else h.unread.toString()
        setTextColor(0xFFFFFFFF.toInt())
        textSize = 11f
        gravity = Gravity.CENTER
        typeface = Typeface.DEFAULT_BOLD
        background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(0xFFE53935.toInt()) }
        elevation = dp(6).toFloat()
      }
      box.addView(dot, FrameLayout.LayoutParams(dp(20), dp(20), Gravity.TOP or Gravity.END))
    }
    return box
  }

  private fun overlayParams(w: Int, h: Int, touchable: Boolean = true) = WindowManager.LayoutParams(
    w, h, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
    // coordinate dall'angolo dello schermo (non da sotto la barra di stato), come la finestra della chat piccola
    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or (if (touchable) 0 else WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE),
    PixelFormat.TRANSLUCENT,
  )

  /** La pila chiusa: davanti la testa più recente, dietro un accenno delle altre; il numero è la somma. */
  private fun drawStack() {
    val ctx = app ?: return
    val w = (wm ?: ctx.getSystemService(WindowManager::class.java)?.also { wm = it }) ?: return
    val top = heads.lastOrNull() ?: return
    val total = heads.sumOf { it.unread }
    val frame = stack ?: FrameLayout(ctx).apply { clipChildren = false; setOnTouchListener(Dragger()) }
    frame.removeAllViews()
    // dietro: fino a due teste, spostate di poco verso il basso
    val behind = heads.dropLast(1).takeLast(2)
    behind.forEachIndexed { i, h ->
      val v = faceView(ctx, Head(h.convId, h.name, h.face, 0))
      v.translationY = dp(6 * (behind.size - i)).toFloat()
      v.alpha = 0.9f
      frame.addView(v, FrameLayout.LayoutParams(box(), box()))
    }
    frame.addView(faceView(ctx, Head(top.convId, top.name, top.face, total)), FrameLayout.LayoutParams(box(), box()))
    frame.contentDescription = "Chat a bolla: ${heads.joinToString { it.name }}"
    if (stack == null) {
      val dm = ctx.resources.displayMetrics
      val p = overlayParams(box(), box() + dp(12)).apply {
        gravity = Gravity.TOP or Gravity.START
        x = if (stackX >= 0) stackX else dm.widthPixels - box() - dp(4)
        y = if (stackY >= 0) stackY else dm.heightPixels / 4
      }
      try { w.addView(frame, p) } catch (e: Exception) { Log.w(TAG, "pila non mostrata", e); return }
      stack = frame
      stackParams = p
    }
  }

  private fun removeStack() {
    stackParams?.let { stackX = it.x; stackY = it.y }
    try { stack?.let { wm?.removeView(it) } } catch (_: Exception) { }
    stack = null
    stackParams = null
  }

  /** La fila aperta in alto a destra: le teste (sotto quella aperta una lineetta) e il «+». */
  private fun drawRow() {
    val ctx = app ?: return
    val w = (wm ?: ctx.getSystemService(WindowManager::class.java)?.also { wm = it }) ?: return
    val line = row ?: LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; clipChildren = false }
    line.removeAllViews()
    for (h in heads.reversed()) {
      val cell = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; clipChildren = false }
      cell.addView(faceView(ctx, h), LinearLayout.LayoutParams(box(), box()))
      cell.addView(View(ctx).apply {
        background = GradientDrawable().apply { cornerRadius = dp(2).toFloat(); setColor(0xFFFFFFFF.toInt()) }
        visibility = if (h.convId == current) View.VISIBLE else View.INVISIBLE
      }, LinearLayout.LayoutParams(dp(20), dp(3)).apply { topMargin = dp(1) })
      cell.setOnClickListener { onRowTap(h.convId) }
      line.addView(cell)
    }
    val plus = TextView(ctx).apply {
      text = "+"
      textSize = 28f
      gravity = Gravity.CENTER
      setTextColor(0xFF4FA3FF.toInt())
      background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(0xFF2B2B2E.toInt()) }
      elevation = dp(4).toFloat()
      contentDescription = "Altre chat"
      setOnClickListener {
        // nessuna chat aperta: toccare poi una testa la riapre (non chiude)
        current = null
        drawRow()
        HeadChatActivity.current?.showList()
      }
    }
    val plusCell = FrameLayout(ctx).apply {
      setPadding(dp(4), dp(4), dp(4), dp(4))
      addView(plus, FrameLayout.LayoutParams(size(), size()))
    }
    line.addView(plusCell, LinearLayout.LayoutParams(box(), box()))
    if (row == null) {
      val p = overlayParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT).apply {
        gravity = Gravity.TOP or Gravity.END
        x = dp(4)
        y = openY()
      }
      try { w.addView(line, p) } catch (e: Exception) { Log.w(TAG, "fila non mostrata", e); return }
      row = line
    }
  }

  private fun removeRow() {
    try { row?.let { wm?.removeView(it) } } catch (_: Exception) { }
    row = null
  }

  private fun onRowTap(convId: String) {
    if (convId == current) { closeChat(); return }
    current = convId
    heads.firstOrNull { it.convId == convId }?.unread = 0
    drawRow()
    HeadChatActivity.current?.openConversation(convId)
  }

  /** Altezza della fila aperta: subito sotto la barra di stato. */
  private fun openY(): Int {
    val r = app?.resources ?: return dp(32)
    val id = r.getIdentifier("status_bar_height", "dimen", "android")
    return (if (id > 0) r.getDimensionPixelSize(id) else dp(24)) + dp(4)
  }

  /** Senza foto (gruppo, collega senza foto) e per il simbolo nell'angolo: l'icona dell'app in un cerchio. */
  private fun appFace(ctx: Context, px: Int): Bitmap {
    val out = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
    val c = Canvas(out)
    c.clipPath(Path().apply { addCircle(px / 2f, px / 2f, px / 2f, Path.Direction.CW) })
    c.drawColor(0xFFFFFFFF.toInt())
    val icon = ctx.packageManager.getApplicationIcon(ctx.packageName)
    // un'icona adattiva va allargata: il suo disegno utile sta nelle 72 parti centrali di 108
    val extra = if (icon is AdaptiveIconDrawable) px * 18 / 72 else 0
    icon.setBounds(-extra, -extra, px + extra, px + extra)
    icon.draw(c)
    return out
  }

  // ---------------------------------------------------------------- trascinamento della pila

  /** La «X» in basso durante il trascinamento: la pila lasciata lì si chiude (come le bolle di Android). */
  private fun showTrash(ctx: Context) {
    if (trash != null) return
    val w = wm ?: return
    val t = TextView(ctx).apply {
      text = "✕"
      textSize = 22f
      gravity = Gravity.CENTER
      setTextColor(0xFFFFFFFF.toInt())
      background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(0x99000000.toInt()) }
    }
    val p = overlayParams(dp(64), dp(64), touchable = false).apply {
      gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
      y = dp(48)
    }
    try { w.addView(t, p); trash = t } catch (_: Exception) { }
  }

  private fun hideTrash() {
    try { trash?.let { wm?.removeView(it) } } catch (_: Exception) { }
    trash = null
  }

  private fun overTrash(p: WindowManager.LayoutParams, v: View): Boolean {
    val dm = v.context.resources.displayMetrics
    val cx = p.x + box() / 2f
    val cy = p.y + box() / 2f
    val tx = dm.widthPixels / 2f
    val ty = dm.heightPixels - dp(48) - dp(32).toFloat()
    return Math.hypot((cx - tx).toDouble(), (cy - ty).toDouble()) < dp(80)
  }

  private fun slideTo(x: Int) {
    val p = stackParams ?: return
    val v = stack ?: return
    val sx = p.x
    ValueAnimator.ofFloat(0f, 1f).apply {
      duration = 180
      addUpdateListener { a ->
        p.x = (sx + (x - sx) * (a.animatedValue as Float)).toInt()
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
      val p = stackParams ?: return false
      when (e.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          downX = e.rawX; downY = e.rawY; startX = p.x; startY = p.y; dragging = false
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = e.rawX - downX
          val dy = e.rawY - downY
          if (!dragging && Math.hypot(dx.toDouble(), dy.toDouble()) > ViewConfiguration.get(v.context).scaledTouchSlop) {
            dragging = true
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
            if (overTrash(p, v)) { dismissAll(); return true }
            val dm = v.context.resources.displayMetrics
            p.y = p.y.coerceIn(openY(), dm.heightPixels - box() - dp(48))
            slideTo(if (p.x + box() / 2 > dm.widthPixels / 2) dm.widthPixels - box() - dp(4) else dp(4))
          } else {
            heads.lastOrNull()?.let { expand(it.convId) }
          }
        }
        MotionEvent.ACTION_CANCEL -> if (dragging) hideTrash()
      }
      return true
    }
  }
}
