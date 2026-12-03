package com.redako35.syncroflow.notify

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Shader
import android.net.Uri
import android.os.Build
import android.util.Base64
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.redako35.syncroflow.MainActivity

/**
 * Pop-up dei messaggi della chat (3 dicembre 2026, richiesta dell'utente): si vedono anche fuori dall'app, con la foto
 * di chi scrive; toccandoli si apre la conversazione (`syncroflow://chat/thread?id=…`).
 *
 * - Canale «Messaggi della chat» ad alta importanza (compare in alto sullo schermo) ma muto: il suono lo fa l'app, quello
 *   scelto in Suoni e notifiche › Chat, così suono e pop-up non si sovrappongono.
 * - Stile «conversazione» di Android (MessagingStyle + scorciatoia della persona): una notifica per conversazione con
 *   gli ultimi messaggi, la foto rotonda e il posto tra le conversazioni del telefono.
 * - La foto arriva come `data:image/…` e si rimpicciolisce a 128 px: una foto grande nella notifica può superare il
 *   limite di Android sui dati tra processi e la notifica non partirebbe.
 */
class NotifyModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = "SyncroNotify"

  // JS legge `SyncroNotify.bubbles` per mostrare o no il tasto bolla
  override fun getConstants(): MutableMap<String, Any> = hashMapOf("bubbles" to BUBBLES_WORK)

  @ReactMethod
  fun showMessage(m: ReadableMap, promise: Promise) {
    promise.resolve(post(m, bubbleNow = false))
  }

  /**
   * Il tasto «bolla» dentro una conversazione: la chat diventa la finestrella rotonda sopra le altre app. Risponde
   * `ok`, `off` (bolle spente per l'app: si aprono le impostazioni) o `unsupported` (Android sotto l'11).
   */
  @ReactMethod
  fun bubble(m: ReadableMap, promise: Promise) {
    // la bolla la disegna l'app (ChatHeads) su tutti i telefoni, se può comparire sopra le altre app; senza permesso
    // risponde `overlay` e la chat lo chiede. `square`: l'utente ha scelto la bolla del telefono.
    val square = m.hasKey("square") && m.getBoolean("square")
    if (BUBBLES_WORK && !square) {
      if (!ChatHeads.canDraw(ctx)) return promise.resolve("overlay")
      val convId = m.getString("convId") ?: return promise.resolve("error")
      val name = m.getString("group")?.ifEmpty { null } ?: m.getString("senderName") ?: "Collega"
      ChatHeads.show(ctx, convId, headFace(m), name, expand = true)
      ctx.currentActivity?.let { a -> a.runOnUiThread { a.moveTaskToBack(true) } }
      return promise.resolve("ok")
    }
    val state = bubbleState(m.getString("convId") ?: "")
    if (state != "ok") {
      if (state == "off") openBubbleSettings()
      return promise.resolve(state)
    }
    if (!post(m, bubbleNow = true)) return promise.resolve("error")
    // l'app va dietro: resta la bolla aperta sopra quello che c'è sotto, come il tasto bolla di WhatsApp
    ctx.currentActivity?.let { a -> a.runOnUiThread { a.moveTaskToBack(true) } }
    promise.resolve("ok")
  }

  /** Nella chat piccola della bolla tonda dell'app si è aperta una conversazione (anche dalla lista del «+»): diventa
   *  una testa della fila. Fuori dalla bolla tonda (S25, bolla di sistema) non fa niente. */
  @ReactMethod
  fun headOpened(m: ReadableMap) {
    if (!ChatHeads.expanded) return
    val convId = m.getString("convId") ?: return
    val name = m.getString("group")?.ifEmpty { null } ?: m.getString("senderName") ?: "Collega"
    ChatHeads.opened(ctx, convId, headFace(m), name)
  }

  /** La pagina «Mostra sopra le altre app» di Syncro Flow: serve alla bolla tonda dell'app (ChatHeads). */
  @ReactMethod
  fun openOverlaySettings() {
    // Da Android 11 la pagina apre la lista di tutte le app: la pagina della sola app (azione nascosta
    // MANAGE_APP_OVERLAY_PERMISSION) Android la apre solo al sistema e da un'app rimanda alla lista (provato sul Poco il
    // 3/12; da adb invece si apriva). Un avviso dice cosa cercare.
    try {
      val i = Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${ctx.packageName}"))
      ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      if (Build.VERSION.SDK_INT >= 30) {
        android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({
          android.widget.Toast.makeText(ctx, "Cerca «Syncro Flow» nella lista e accendi l'interruttore", android.widget.Toast.LENGTH_LONG).show()
        }, 600)
      }
    } catch (e: Exception) {
      Log.w(TAG, "impostazione «sopra le altre app» non aperta", e)
      try {
        ctx.startActivity(Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (_: Exception) { }
    }
  }

  /**
   * La schermata Permessi e autorizzazioni (3/12), per ogni telefono Android: cosa è acceso adesso. `notifApp`: notifiche
   * dell'app; `overlay`: sopra le altre app (bolla tonda); `battery`: fuori dal risparmio batteria e senza il limite
   * «Limitata» sull'attività in background; `nfc`: on / off / none (il telefono non ce l'ha); `autostart`: il telefono
   * ha una sua pagina «Avvio automatico» (Xiaomi, Huawei, Honor, Oppo, Realme, OnePlus, Vivo, Asus...), che però non si
   * può leggere; `updated`: quando l'app è stata installata o aggiornata (alcuni telefoni spengono il permesso della
   * bolla a ogni aggiornamento, così la schermata si ripropone).
   */
  @ReactMethod
  fun permissions(promise: Promise) {
    try {
      val m = com.facebook.react.bridge.Arguments.createMap()
      m.putBoolean("notifApp", NotificationManagerCompat.from(ctx).areNotificationsEnabled())
      m.putBoolean("overlay", ChatHeads.canDraw(ctx))
      val pm = ctx.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager
      val unrestricted = Build.VERSION.SDK_INT < 28 ||
        !(ctx.getSystemService(Context.ACTIVITY_SERVICE) as android.app.ActivityManager).isBackgroundRestricted
      m.putBoolean("battery", unrestricted && (Build.VERSION.SDK_INT < 23 || pm.isIgnoringBatteryOptimizations(ctx.packageName)))
      val nfc = android.nfc.NfcAdapter.getDefaultAdapter(ctx)
      m.putString("nfc", if (nfc == null) "none" else if (nfc.isEnabled) "on" else "off")
      m.putBoolean("autostart", autostartIntent() != null)
      @Suppress("DEPRECATION")
      m.putDouble("updated", ctx.packageManager.getPackageInfo(ctx.packageName, 0).lastUpdateTime.toDouble())
      promise.resolve(m)
    } catch (e: Exception) {
      promise.reject("perm", e)
    }
  }

  /** Il riquadro del telefono «Consenti a Syncro Flow di restare attiva in background?»; altrimenti la lista. */
  @ReactMethod
  fun openBatterySettings() {
    try {
      ctx.startActivity(Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${ctx.packageName}"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: Exception) {
      Log.w(TAG, "richiesta batteria non aperta", e)
      openFirst(Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
    }
  }

  /** La pagina delle notifiche dell'app (interruttore generale). */
  @ReactMethod
  fun openAppNotificationSettings() {
    openFirst(Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, ctx.packageName))
  }

  /** La pagina «Avvio automatico» del telefono, se la marca ne ha una; altrimenti le informazioni dell'app. */
  @ReactMethod
  fun openAutostartSettings() {
    openFirst(autostartIntent() ?: appDetails())
  }

  /** Le impostazioni NFC del telefono (l'app non può accenderlo da sola). */
  @ReactMethod
  fun openNfcSettings() {
    openFirst(Intent(android.provider.Settings.ACTION_NFC_SETTINGS))
  }

  /** Le informazioni dell'app, con la voce Autorizzazioni: da qui si toglie anche un permesso già dato. */
  @ReactMethod
  fun openAppSettings() {
    openFirst(appDetails())
  }

  private fun appDetails() = Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}"))

  /** Le pagine «Avvio automatico» note delle varie marche: la prima che il telefono ha e che si può aprire.
   *  I pacchetti sono dichiarati in <queries> del manifest, se no da Android 11 non si vedono. */
  private fun autostartIntent(): Intent? {
    for ((pkg, cls) in AUTOSTART) {
      val i = Intent().setClassName(pkg, cls)
      val info = try { ctx.packageManager.resolveActivity(i, 0) } catch (_: Exception) { null } ?: continue
      if (info.activityInfo?.exported == true) return i
    }
    return null
  }

  private fun openFirst(i: Intent) {
    try {
      ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: Exception) {
      Log.w(TAG, "pagina non aperta: ${i.action ?: i.component}", e)
      try {
        ctx.startActivity(Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (_: Exception) { }
    }
  }

  @ReactMethod
  fun bubbleStatus(convId: String, promise: Promise) {
    promise.resolve(bubbleState(convId))
  }

  private fun bubbleState(convId: String): String {
    if (!BUBBLES_WORK) return "unsupported"
    return try {
      val nm = ctx.getSystemService(NotificationManager::class.java) ?: return "unsupported"
      if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return "off"
      ensureChannel(ctx)
      if (Build.VERSION.SDK_INT >= 31) {
        when (nm.bubblePreference) {
          NotificationManager.BUBBLE_PREFERENCE_ALL -> "ok"
          NotificationManager.BUBBLE_PREFERENCE_SELECTED ->
            if (nm.getNotificationChannel(CHANNEL_ID, "conv-$convId")?.canBubble() == true) "ok" else "off"
          else -> "off"
        }
      } else {
        @Suppress("DEPRECATION")
        if (nm.areBubblesAllowed()) "ok" else "off"
      }
    } catch (e: Exception) {
      Log.w(TAG, "stato delle bolle non letto", e)
      "off"
    }
  }

  private fun openBubbleSettings() {
    try {
      val i = if (Build.VERSION.SDK_INT >= 30) {
        Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_BUBBLE_SETTINGS)
          .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, ctx.packageName)
      } else {
        Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
          .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, ctx.packageName)
      }
      ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: Exception) {
      Log.w(TAG, "impostazioni delle bolle non aperte", e)
      openSettings()
    }
  }

  /** Pubblica la notifica della conversazione. `bubbleNow`: dal tasto bolla, la bolla si apre subito e la notifica
   *  non compare (niente messaggio nuovo da mostrare). Senza, è il pop-up di un messaggio arrivato; se l'utente ha
   *  acceso le bolle per l'app, Android lo mostra come bolla con la foto. */
  private fun post(m: ReadableMap, bubbleNow: Boolean): Boolean {
    try {
      val convId = m.getString("convId") ?: return false
      val group = m.getString("group") ?: ""
      val senderId = m.getString("senderId") ?: ""
      val senderName = m.getString("senderName") ?: "Collega"
      val photo = m.getString("senderPhoto") ?: ""
      val text = m.getString("text") ?: ""
      val at = if (m.hasKey("at")) m.getDouble("at").toLong() else System.currentTimeMillis()
      ensureChannel(ctx)

      val icon = avatar(photo)
      val sender = Person.Builder().setName(senderName).setKey(senderId).also { b -> icon?.let { b.setIcon(it) } }.build()
      val me = Person.Builder().setName("Tu").setKey("me").build()
      val list = synchronized(history) {
        val l = history.getOrPut(convId) { mutableListOf() }
        if (!bubbleNow && text.isNotEmpty()) l.add(Line(senderId, senderName, photo, text, at))
        while (l.size > KEEP) l.removeAt(0)
        l.toList()
      }
      val style = NotificationCompat.MessagingStyle(me)
      if (group.isNotEmpty()) style.setConversationTitle(group).setGroupConversation(true)
      for (line in list) {
        val p = if (line.senderId == senderId) sender else Person.Builder().setName(line.name).setKey(line.senderId).build()
        style.addMessage(NotificationCompat.MessagingStyle.Message(line.text, line.at, p))
      }
      // lo stile «conversazione» vuole almeno un messaggio: dal tasto bolla senza niente di nuovo, una riga muta
      if (list.isEmpty()) style.addMessage(NotificationCompat.MessagingStyle.Message("Chat a bolla", at, sender))

      val shortcutId = "conv-$convId"
      // la faccia della bolla: sui telefoni a bolla tonda (S25) la foto rotonda di sempre; dove la bolla è quadrata
      // (Poco, MIUI) una foto che riempie tutta la tessera, senza bordo bianco né angoli neri
      val face = (if (ROUND_SHAPE) icon else squareFace(photo)) ?: IconCompat.createWithResource(ctx, ctx.applicationInfo.icon)
      try {
        val shortcut = ShortcutInfoCompat.Builder(ctx, shortcutId)
          .setShortLabel(group.ifEmpty { senderName })
          .setLongLived(true)
          .setPerson(sender)
          .setIcon(face)
          .setIntent(Intent(Intent.ACTION_VIEW, threadUri(convId), ctx, MainActivity::class.java))
          .build()
        ShortcutManagerCompat.pushDynamicShortcut(ctx, shortcut)
      } catch (e: Exception) {
        Log.w(TAG, "scorciatoia della conversazione non creata", e)
      }

      val b = NotificationCompat.Builder(ctx, CHANNEL_ID)
        .setSmallIcon(android.R.drawable.stat_notify_chat)
        .setStyle(style)
        .setShortcutId(shortcutId)
        .setContentTitle(group.ifEmpty { senderName })
        .setContentText(text.ifEmpty { "Chat a bolla" })
        .setCategory(NotificationCompat.CATEGORY_MESSAGE)
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setContentIntent(openIntent(ctx, convId))
        .setAutoCancel(true)
        // niente setSilent: su Android 12 (Poco, MIUI 13) la notifica «silenziosa» non fa né pop-up né bolla
        // («suppressed due to group alert behavior»). Il suono lo fa l'app; il canale è già senza suono e vibrazione.
        .setSound(null)
        .setVibrate(null)
        .setWhen(at)
        .setNumber(list.size)
      // se l'app può comparire sopra le altre la bolla è quella dell'app (ChatHeads): la notifica resta l'anteprima,
      // senza bolla di sistema (se no se ne vedrebbero due)
      val heads = !bubbleNow && ChatHeads.wanted(ctx)
      if (heads) ChatHeads.show(ctx, convId, headFace(m), group.ifEmpty { senderName }, expand = false, unread = list.size)
      if (BUBBLES_WORK && !heads) {
        val meta = NotificationCompat.BubbleMetadata.Builder(bubbleIntent(ctx, convId), face)
          .setDesiredHeight(BUBBLE_HEIGHT_DP)
          .setAutoExpandBubble(bubbleNow)
          .setSuppressNotification(bubbleNow)
          .build()
        b.setBubbleMetadata(meta)
      }
      if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return false
      NotificationManagerCompat.from(ctx).notify(convId, NOTIFICATION_ID, b.build())
      return true
    } catch (e: SecurityException) {
      Log.w(TAG, "permesso delle notifiche mancante", e)
      return false
    } catch (e: Exception) {
      Log.w(TAG, "pop-up del messaggio non riuscito", e)
      return false
    }
  }

  /** Avviso del telefono (batteria bassa): canale «Avvisi dell'app», muto (il suono lo fa l'app). */
  @ReactMethod
  fun showInfo(tag: String, title: String, text: String, promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT >= 26) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        if (nm?.getNotificationChannel(INFO_CHANNEL_ID) == null) {
          val ch = NotificationChannel(INFO_CHANNEL_ID, "Avvisi dell'app", NotificationManager.IMPORTANCE_HIGH)
          ch.description = "Batteria bassa e altri avvisi. Il suono si sceglie nell'app, in Suoni e notifiche › Avvisi del telefono."
          ch.setSound(null, null)
          ch.enableVibration(false)
          nm?.createNotificationChannel(ch)
        }
      }
      val open = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.let {
        PendingIntent.getActivity(ctx, tag.hashCode(), it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      }
      val n = NotificationCompat.Builder(ctx, INFO_CHANNEL_ID)
        .setSmallIcon(android.R.drawable.stat_sys_warning)
        .setContentTitle(title)
        .setContentText(text)
        .setStyle(NotificationCompat.BigTextStyle().bigText(text))
        .setPriority(NotificationCompat.PRIORITY_HIGH)
        .setCategory(NotificationCompat.CATEGORY_STATUS)
        // niente setSilent: su Android 12 (Poco, MIUI 13) la notifica «silenziosa» non fa né pop-up né bolla
        // («suppressed due to group alert behavior»). Il suono lo fa l'app; il canale è già senza suono e vibrazione.
        .setSound(null)
        .setVibrate(null)
        .setAutoCancel(true)
        .setContentIntent(open)
        .build()
      if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return promise.resolve(false)
      NotificationManagerCompat.from(ctx).notify("info-$tag", NOTIFICATION_ID, n)
      promise.resolve(true)
    } catch (e: Exception) {
      Log.w(TAG, "avviso non mostrato", e)
      promise.resolve(false)
    }
  }

  /** Chi è davanti: "app", "bubble" o "none". La chat sa così quale conversazione si sta guardando. */
  @ReactMethod
  fun front(promise: Promise) {
    promise.resolve(frontName())
  }

  private fun frontName(): String = when (com.redako35.syncroflow.frontReactActivity()) {
    null -> "none"
    is com.redako35.syncroflow.BubbleActivity -> "bubble"
    else -> "app"
  }

  init {
    // a ogni passaggio tra app e bolla la chat riceve «syncroFront» (vedi SharedHostDelegate)
    com.redako35.syncroflow.frontChanged = {
      try { if (ctx.hasActiveReactInstance()) ctx.emitDeviceEvent("syncroFront", frontName()) } catch (_: Exception) { }
    }
  }

  /** La conversazione è stata aperta: il pop-up e i suoi messaggi si tolgono. Se è aperta nell'app (non nella bolla)
   *  si toglie anche la sua bolla (di sistema o la testa tonda dell'app), come WhatsApp: se no la stessa chat compare due volte, una sopra l'altra (S25, 3/12). */
  @ReactMethod
  fun clear(convId: String) {
    synchronized(history) { history.remove(convId) }
    try {
      // aperta nella bolla: la notifica resta, toglierla chiuderebbe la bolla che si sta usando
      val inApp = com.redako35.syncroflow.frontReactActivity() is com.redako35.syncroflow.MainActivity
      // la bolla tonda dell'app (Poco): aperta nell'app si toglie, aperta nella chat piccola perde il numero
      if (inApp) ChatHeads.hide(convId) else ChatHeads.read(convId)
      if (!inApp && Build.VERSION.SDK_INT >= 30) {
        val active = ctx.getSystemService(NotificationManager::class.java)?.activeNotifications.orEmpty()
        if (active.any { it.tag == convId && it.id == NOTIFICATION_ID && (it.notification.flags and android.app.Notification.FLAG_BUBBLE) != 0 }) return
      }
      NotificationManagerCompat.from(ctx).cancel(convId, NOTIFICATION_ID)
    } catch (_: Exception) { }
  }

  /** true se i pop-up possono comparire (permesso delle notifiche dato e canale non spento dall'utente). */
  @ReactMethod
  fun status(promise: Promise) {
    try {
      ensureChannel(ctx)
      val nm = NotificationManagerCompat.from(ctx)
      var ok = nm.areNotificationsEnabled()
      if (ok && Build.VERSION.SDK_INT >= 26) {
        val ch = ctx.getSystemService(NotificationManager::class.java)?.getNotificationChannel(CHANNEL_ID)
        ok = ch == null || ch.importance >= NotificationManager.IMPORTANCE_DEFAULT
      }
      promise.resolve(ok)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  /** Impostazioni delle notifiche dell'app (per riaccenderle o scegliere come compaiono). */
  @ReactMethod
  fun openSettings() {
    try {
      val i = if (Build.VERSION.SDK_INT >= 26) {
        Intent(android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
          .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, ctx.packageName)
          .putExtra(android.provider.Settings.EXTRA_CHANNEL_ID, CHANNEL_ID)
      } else {
        Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}"))
      }
      ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: Exception) {
      Log.w(TAG, "impostazioni non aperte", e)
    }
  }

  private fun avatar(dataUri: String): IconCompat? {
    if (!dataUri.startsWith("data:image")) return null
    return try {
      val comma = dataUri.indexOf(',')
      if (comma < 0) return null
      val bytes = Base64.decode(dataUri.substring(comma + 1), Base64.DEFAULT)
      val raw = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
      IconCompat.createWithBitmap(round(raw, AVATAR_PX))
    } catch (e: Exception) {
      Log.w(TAG, "foto non letta", e)
      null
    }
  }

  /** La foto per la bolla dei telefoni con icone quadrate (Poco, MIUI 13): icona adattiva piena, senza trasparenze
   *  (MIUI le dipinge di nero e un'immagine normale la mette su un riquadro bianco). La foto quadrata sta nelle 84
   *  parti centrali di 108; il bordo, che il telefono taglia, prende il colore medio della foto. Mai usata sull'S25. */
  private fun squareFace(dataUri: String): IconCompat? {
    if (!dataUri.startsWith("data:image")) return null
    return try {
      val comma = dataUri.indexOf(',')
      if (comma < 0) return null
      val bytes = Base64.decode(dataUri.substring(comma + 1), Base64.DEFAULT)
      val raw = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
      val full = AVATAR_PX * 108 / 72
      val photoPx = full * 84 / 108
      val side = minOf(raw.width, raw.height)
      val square = Bitmap.createBitmap(raw, (raw.width - side) / 2, (raw.height - side) / 2, side, side)
      val photo = Bitmap.createScaledBitmap(square, photoPx, photoPx, true)
      val out = Bitmap.createBitmap(full, full, Bitmap.Config.ARGB_8888)
      val canvas = Canvas(out)
      canvas.drawColor(Bitmap.createScaledBitmap(photo, 1, 1, true).getPixel(0, 0) or 0xFF000000.toInt())
      val inset = (full - photoPx) / 2f
      canvas.drawBitmap(photo, inset, inset, null)
      IconCompat.createWithAdaptiveBitmap(out)
    } catch (e: Exception) {
      Log.w(TAG, "foto della bolla non letta", e)
      null
    }
  }

  /** La faccia della bolla tonda dell'app (ChatHeads), come l'avatar dell'app: un gruppo è il suo cerchio colorato con
   *  le persone; un collega la sua foto, o le iniziali sul suo colore. */
  private fun headFace(m: ReadableMap): Bitmap? {
    val group = m.hasKey("faceGroup") && m.getBoolean("faceGroup")
    if (!group) headPhoto(m.getString("senderPhoto") ?: "")?.let { return it }
    val color = try { android.graphics.Color.parseColor(m.getString("faceColor") ?: "") } catch (_: Exception) { return null }
    val px = HEAD_PX
    val out = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
    val c = Canvas(out)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color }
    c.drawCircle(px / 2f, px / 2f, px / 2f, paint)
    paint.color = 0xFFFFFFFF.toInt()
    if (group) {
      // tre persone, come l'icona «groups» dell'app: quella in mezzo davanti, le altre due dietro e più piccole
      fun person(cx: Float, cy: Float, r: Float) {
        c.drawCircle(cx, cy, r, paint)
        c.drawRoundRect(android.graphics.RectF(cx - r * 1.7f, cy + r * 1.3f, cx + r * 1.7f, cy + r * 3.2f), r, r, paint)
      }
      paint.alpha = 200
      person(px * 0.27f, px * 0.36f, px * 0.075f)
      person(px * 0.73f, px * 0.36f, px * 0.075f)
      paint.alpha = 255
      person(px * 0.5f, px * 0.33f, px * 0.095f)
    } else {
      paint.textSize = px * 0.38f
      paint.typeface = android.graphics.Typeface.DEFAULT_BOLD
      paint.textAlign = Paint.Align.CENTER
      val text = m.getString("faceText")?.ifEmpty { null } ?: "?"
      c.drawText(text, px / 2f, px / 2f - (paint.descent() + paint.ascent()) / 2f, paint)
    }
    return out
  }

  /** La foto della bolla tonda dell'app (ChatHeads): rotonda, abbastanza grande per 56 dp. */
  private fun headPhoto(dataUri: String): Bitmap? {
    if (!dataUri.startsWith("data:image")) return null
    return try {
      val comma = dataUri.indexOf(',')
      if (comma < 0) return null
      val bytes = Base64.decode(dataUri.substring(comma + 1), Base64.DEFAULT)
      val raw = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
      round(raw, HEAD_PX)
    } catch (e: Exception) {
      Log.w(TAG, "foto della testa non letta", e)
      null
    }
  }

  private fun round(src: Bitmap, size: Int): Bitmap {
    val side = minOf(src.width, src.height)
    val square = Bitmap.createBitmap(src, (src.width - side) / 2, (src.height - side) / 2, side, side)
    val scaled = Bitmap.createScaledBitmap(square, size, size, true)
    val out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = BitmapShader(scaled, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) }
    Canvas(out).drawCircle(size / 2f, size / 2f, size / 2f, paint)
    return out
  }

  private data class Line(val senderId: String, val name: String, val photo: String, val text: String, val at: Long)

  companion object {
    private val AUTOSTART = listOf(
      "com.miui.securitycenter" to "com.miui.permcenter.autostart.AutoStartManagementActivity",
      "com.huawei.systemmanager" to "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
      "com.huawei.systemmanager" to "com.huawei.systemmanager.optimize.process.ProtectActivity",
      "com.hihonor.systemmanager" to "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
      "com.coloros.safecenter" to "com.coloros.safecenter.permission.startup.StartupAppListActivity",
      "com.coloros.safecenter" to "com.coloros.safecenter.startupapp.StartupAppListActivity",
      "com.oplus.safecenter" to "com.oplus.safecenter.startupapp.StartupAppListActivity",
      "com.oppo.safe" to "com.oppo.safe.permission.startup.StartupAppListActivity",
      "com.vivo.permissionmanager" to "com.vivo.permissionmanager.activity.BgStartUpManagerActivity",
      "com.iqoo.secure" to "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager",
      "com.asus.mobilemanager" to "com.asus.mobilemanager.autostart.AutoStartActivity",
      "com.letv.android.letvsafe" to "com.letv.android.letvsafe.AutobootManageActivity",
    )

    const val TAG = "SyncroNotify"
    const val CHANNEL_ID = "chat-messages"
    const val INFO_CHANNEL_ID = "app-alerts"
    const val NOTIFICATION_ID = 4790
    const val KEEP = 6
    const val AVATAR_PX = 128
    const val HEAD_PX = 192
    const val BUBBLE_HEIGHT_DP = 560
    private val history = HashMap<String, MutableList<Line>>()

    /** Bolle da Android 11, su tutti i telefoni (3/12: l'utente le vuole anche sul Poco). */
    val BUBBLES_WORK: Boolean = Build.VERSION.SDK_INT >= 30

    /** true dove il telefono disegna la bolla rotonda (S25): lì la bolla resta com'è. */
    val ROUND_SHAPE: Boolean by lazy { systemShapeIsRound() }

    /**
     * La bolla di sistema la disegna il telefono, con la forma delle sue icone: rotonda sull'S25, quadrata sul Poco
     * (MIUI, 3/12). La bolla dell'S25 non si tocca; dove la forma è quadrata la foto si prepara in modo diverso
     * (`squareFace`). Si guarda la forma, non la marca: nell'angolo un cerchio è vuoto, un quadrato (anche
     * arrotondato) è pieno.
     */
    private fun systemShapeIsRound(): Boolean {
      return try {
        val mask = android.graphics.drawable.AdaptiveIconDrawable(
          android.graphics.drawable.ColorDrawable(0), android.graphics.drawable.ColorDrawable(0)).iconMask
        val b = android.graphics.RectF()
        mask.computeBounds(b, true)
        val clip = android.graphics.Region(0, 0, b.right.toInt() + 2, b.bottom.toInt() + 2)
        val region = android.graphics.Region().apply { setPath(mask, clip) }
        val c = (b.width() * 0.1f).toInt()
        val round = !region.contains(b.left.toInt() + c, b.top.toInt() + c)
        Log.i(TAG, "forma delle icone: ${b.width()}x${b.height()}, angolo pieno=${!round} -> bolla ${if (round) "tonda" else "quadrata"}")
        round
      } catch (e: Exception) {
        Log.w(TAG, "forma delle icone non letta", e)
        true
      }
    }

    fun threadUri(convId: String): Uri = Uri.parse("syncroflow://chat/thread?id=${Uri.encode(convId)}")

    fun openIntent(ctx: Context, convId: String): PendingIntent {
      val i = Intent(Intent.ACTION_VIEW, threadUri(convId), ctx, MainActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
      return PendingIntent.getActivity(ctx, convId.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    /** La chat dentro la bolla: BubbleActivity con la conversazione nell'indirizzo. Android vuole un intent
     *  modificabile per le bolle (ci scrive le dimensioni della finestrella). */
    fun bubbleIntent(ctx: Context, convId: String): PendingIntent {
      val i = Intent(Intent.ACTION_VIEW, threadUri(convId), ctx, com.redako35.syncroflow.BubbleActivity::class.java)
      val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
      return PendingIntent.getActivity(ctx, convId.hashCode() + 1, i, flags)
    }

    fun ensureChannel(ctx: Context) {
      if (Build.VERSION.SDK_INT < 26) return
      val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
      if (nm.getNotificationChannel(CHANNEL_ID) != null) return
      val ch = NotificationChannel(CHANNEL_ID, "Messaggi della chat", NotificationManager.IMPORTANCE_HIGH)
      ch.description = "Messaggi dei colleghi: compaiono in alto anche fuori dall'app. Il suono si sceglie nell'app, in Suoni e notifiche › Chat."
      ch.setSound(null, null)
      ch.enableVibration(false)
      ch.setShowBadge(true)
      if (Build.VERSION.SDK_INT >= 29) ch.setAllowBubbles(true)
      nm.createNotificationChannel(ch)
    }
  }
}
