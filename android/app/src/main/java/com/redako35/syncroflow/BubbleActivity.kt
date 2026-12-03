package com.redako35.syncroflow

import android.os.Bundle
import android.view.View
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

/**
 * La chat a bolla (3 dicembre 2026, richiesta dell'utente, come WhatsApp): la finestrella rotonda che resta sopra le
 * altre app e si apre in una chat piccola. Android la apre dentro la bolla, quindi deve essere un'attività a parte
 * (MainActivity è singleTask e verticale, non si può mettere in una bolla).
 *
 * Mostra il componente `chatBubble` (`src/screens/chat/ChatBubble.tsx`). Non fa partire una seconda chat: legge quella
 * dell'app, che vive nello stesso processo (`ChatBridgeProvider` in `contexts/ChatContext.tsx`). Se l'app non è aperta
 * la bolla lo dice e offre di aprirla.
 */
class BubbleActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // come MainActivity: react-native-screens non sa ripristinare lo stato salvato
    super.onCreate(null)
    // La tastiera nella bolla: la finestrella non parte dal bordo dello schermo, quindi il calcolo di React Native
    // (KeyboardAvoidingView) sbaglia e la casella del messaggio finiva sotto la tastiera (S25, 3/12). Qui Android dice
    // quanta tastiera copre davvero la finestra: la chat si accorcia di quel tanto.
    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { v, insets ->
      val ime = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
      val bars = insets.getInsets(WindowInsetsCompat.Type.navigationBars()).bottom
      v.setPadding(0, 0, 0, if (ime > bars) ime - bars else 0)
      insets
    }
  }

  override fun getMainComponentName(): String = "chatBubble"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    object : DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled) {
      override fun getLaunchOptions(): Bundle =
        Bundle().apply { putString("convId", intent?.data?.getQueryParameter("id") ?: "") }
    }

  // Indietro chiude la bolla e basta: il tasto non deve arrivare alla navigazione dell'app aperta dietro
  override fun onBackPressed() {
    moveTaskToBack(true)
  }
}
