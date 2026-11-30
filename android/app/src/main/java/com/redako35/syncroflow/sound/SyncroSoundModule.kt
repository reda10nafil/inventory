package com.redako35.syncroflow.sound

// Suoni e notifiche (30/11): toni generati in JS (`utils/tone.ts`) suonati con AudioTrack, selettore delle suonerie
// di Android (anche quelle Samsung) e riproduzione di suonerie e file con un tempo massimo. Un suono nuovo ferma
// quello prima, come il beep dei palmari.

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.media.MediaPlayer
import android.media.Ringtone
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class SyncroSoundModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = "SyncroSound"

  private val main = Handler(Looper.getMainLooper())
  private val tones = HashMap<String, Pair<ShortArray, Int>>()
  private var track: AudioTrack? = null
  private var player: MediaPlayer? = null
  private var ringtone: Ringtone? = null
  private var stopTask: Runnable? = null
  private var pickPromise: Promise? = null
  /** Cresce a ogni stop: il thread che scrive un tono si ferma se nel frattempo è partito un altro suono. */
  @Volatile private var generation = 0

  private val listener: ActivityEventListener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != PICK_REQUEST) return
      val promise = pickPromise ?: return
      pickPromise = null
      if (resultCode != Activity.RESULT_OK || data == null) {
        promise.resolve(null)
        return
      }
      @Suppress("DEPRECATION")
      val uri: Uri? = data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
      if (uri == null) {
        promise.resolve(null)
        return
      }
      val out = Arguments.createMap()
      out.putString("uri", uri.toString())
      out.putString("title", titleOf(uri))
      promise.resolve(out)
    }
  }

  init {
    ctx.addActivityEventListener(listener)
  }

  private fun titleOf(uri: Uri): String =
    try {
      RingtoneManager.getRingtone(ctx, uri)?.getTitle(ctx) ?: "Suono"
    } catch (e: Exception) {
      "Suono"
    }

  private fun attributes(channel: String?): AudioAttributes {
    val b = AudioAttributes.Builder()
    when (channel) {
      "alarm" -> b.setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      "notification" -> b.setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      else -> b.setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    }
    return b.build()
  }

  /** Nel logcat (tag SyncroSound) dove va il suono: uscita, modalità e volume del canale, per capire dal telefono
   *  perché un suono si sente poco. */
  private fun logTrack(t: AudioTrack, channel: String?, what: String) {
    try {
      val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      val stream = when (channel) {
        "alarm" -> AudioManager.STREAM_ALARM
        "notification" -> AudioManager.STREAM_NOTIFICATION
        else -> AudioManager.STREAM_MUSIC
      }
      val perf = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) t.performanceMode else -1
      Log.i(
        TAG,
        "$what: stato ${t.state}, uscita ${t.routedDevice?.type}, prestazioni $perf, " +
          "volume ${am.getStreamVolume(stream)}/${am.getStreamMaxVolume(stream)} ($channel)",
      )
    } catch (_: Exception) {}
  }

  private fun stopAll() {
    generation += 1
    stopTask?.let { main.removeCallbacks(it) }
    stopTask = null
    track?.let {
      try { it.pause(); it.flush(); it.release() } catch (_: Exception) {}
    }
    track = null
    player?.let {
      try { it.stop() } catch (_: Exception) {}
      try { it.release() } catch (_: Exception) {}
    }
    player = null
    ringtone?.let { try { it.stop() } catch (_: Exception) {} }
    ringtone = null
  }

  private fun stopAfter(ms: Long) {
    val task = Runnable { stopAll() }
    stopTask = task
    main.postDelayed(task, ms)
  }

  /** Tiene in memoria i campioni di un tono (PCM 16 bit mono, base64): si suonano poi per chiave senza ripassarli. */
  @ReactMethod
  fun loadTone(key: String, pcmBase64: String, sampleRate: Int, promise: Promise) {
    try {
      val bytes = Base64.decode(pcmBase64, Base64.NO_WRAP)
      val samples = ShortArray(bytes.size / 2)
      for (i in samples.indices) {
        samples[i] = ((bytes[2 * i].toInt() and 0xff) or (bytes[2 * i + 1].toInt() shl 8)).toShort()
      }
      tones[key] = Pair(samples, sampleRate)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("E_TONE", e.message, e)
    }
  }

  @ReactMethod
  fun hasTone(key: String, promise: Promise) {
    promise.resolve(tones.containsKey(key))
  }

  @ReactMethod
  fun playTone(key: String, channel: String, promise: Promise) {
    val tone = tones[key]
    if (tone == null) {
      promise.resolve(false)
      return
    }
    main.post {
      try {
        stopAll()
        val (samples, rate) = tone
        if (samples.isEmpty()) {
          promise.resolve(true)
          return@post
        }
        val format = AudioFormat.Builder()
          .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
          .setSampleRate(rate)
          .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
          .build()
        // Canale veloce (30/11): con MODE_STATIC il tono finiva sull'uscita «deep buffer» della musica, dove i Samsung
        // applicano Dolby e SoundAlive, e a 4 metri non si sentiva. Le app generatore di frequenze usano bassa latenza
        // e 48 kHz e suonano forte: si fa lo stesso, in streaming.
        val minBuf = AudioTrack.getMinBufferSize(rate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val builder = AudioTrack.Builder()
          .setAudioAttributes(attributes(channel))
          .setAudioFormat(format)
          .setTransferMode(AudioTrack.MODE_STREAM)
          .setBufferSizeInBytes(maxOf(minBuf, 2048))
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          builder.setPerformanceMode(AudioTrack.PERFORMANCE_MODE_LOW_LATENCY)
        }
        val t = builder.build()
        track = t
        t.play()
        val gen = generation
        Thread {
          var off = 0
          try {
            while (off < samples.size && gen == generation) {
              val n = t.write(samples, off, minOf(samples.size - off, 4096), AudioTrack.WRITE_BLOCKING)
              if (n <= 0) break
              off += n
            }
            if (gen == generation) t.stop() // suona quello che resta nel buffer, poi si ferma
          } catch (_: Exception) {}
          Log.i(TAG, "tono $key: scritti $off/${samples.size} a $rate Hz")
        }.start()
        logTrack(t, channel, "tono")
        stopAfter(samples.size * 1000L / rate + 400)
        promise.resolve(true)
      } catch (e: Exception) {
        promise.reject("E_PLAY", e.message, e)
      }
    }
  }

  /** Suona un suono del telefono (`system`, con la classe Ringtone che sa leggere le suonerie di sistema) o un file
   *  (`file`, con MediaPlayer), fermandolo dopo `maxMs`. */
  @ReactMethod
  fun playUri(uri: String, kind: String, channel: String, volume: Double, maxMs: Int, promise: Promise) {
    main.post {
      try {
        stopAll()
        val parsed = Uri.parse(uri)
        val v = volume.toFloat().coerceIn(0f, 1f)
        if (kind == "system") {
          val r = RingtoneManager.getRingtone(ctx, parsed)
          if (r == null) {
            promise.resolve(false)
            return@post
          }
          r.audioAttributes = attributes(channel)
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            r.volume = v
            r.isLooping = false
          }
          r.play()
          ringtone = r
        } else {
          val p = MediaPlayer()
          p.setAudioAttributes(attributes(channel))
          p.setDataSource(ctx, parsed)
          p.setVolume(v, v)
          p.setOnPreparedListener { it.start() }
          p.setOnCompletionListener { stopAll() }
          p.prepareAsync()
          player = p
        }
        stopAfter(maxMs.toLong())
        promise.resolve(true)
      } catch (e: Exception) {
        stopAll()
        promise.reject("E_PLAY", e.message, e)
      }
    }
  }

  @ReactMethod
  fun stop() {
    main.post { stopAll() }
  }

  /** Selettore delle suonerie di Android. `type`: all, ringtone, notification, alarm. Risolve {uri, title} o null. */
  @ReactMethod
  fun pickSystemSound(type: String, currentUri: String?, promise: Promise) {
    val activity = ctx.currentActivity
    if (activity == null) {
      promise.reject("E_ACTIVITY", "Nessuna schermata attiva")
      return
    }
    pickPromise?.resolve(null)
    pickPromise = promise
    val kind = when (type) {
      "ringtone" -> RingtoneManager.TYPE_RINGTONE
      "notification" -> RingtoneManager.TYPE_NOTIFICATION
      "alarm" -> RingtoneManager.TYPE_ALARM
      else -> RingtoneManager.TYPE_ALL
    }
    val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER).apply {
      putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, kind)
      putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
      putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, false)
      putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Scegli il suono")
      if (!currentUri.isNullOrEmpty()) putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, Uri.parse(currentUri))
    }
    try {
      activity.startActivityForResult(intent, PICK_REQUEST)
    } catch (e: Exception) {
      pickPromise = null
      promise.reject("E_PICKER", e.message, e)
    }
  }

  override fun invalidate() {
    main.post { stopAll() }
    super.invalidate()
  }

  companion object {
    private const val PICK_REQUEST = 47301
    private const val TAG = "SyncroSound"
  }
}
