package com.redako35.syncroflow.teamlink

import android.content.Intent
import android.util.Log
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
}
