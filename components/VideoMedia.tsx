// Video di un prodotto nella galleria (4/12, richiesta dell'utente: «caricare e visualizzare anche i video»).
// Tutto da expo-video, niente disegnato a mano: `VideoView` con i comandi nativi (play, pausa, barra, tutto schermo)
// per il video scelto; per le miniature e la Scheda un fotogramma (`generateThumbnailsAsync`, a mezzo secondo)
// mostrato da expo-image con il simbolo del play sopra. Un solo lettore alla volta: lo crea solo la pagina scelta e
// sparisce quando si passa a un'altra foto (così il video si ferma).
import React, { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { createVideoPlayer, useVideoPlayer, VideoView, type VideoThumbnail } from 'expo-video';
import { Image as ExpoImage } from 'expo-image';
import { AppIcon } from './ui/AppIcon';
import { useTheme } from '../contexts/ThemeContext';
import { withAlpha } from '../utils/color';

/** Fotogrammi già presi (per indirizzo): le miniature non rifanno il lavoro a ogni disegno. */
const posters = new Map<string, Promise<VideoThumbnail | null>>();

function posterOf(uri: string): Promise<VideoThumbnail | null> {
  let p = posters.get(uri);
  if (!p) {
    p = (async () => {
      const player = createVideoPlayer(uri);
      try {
        const [thumb] = await player.generateThumbnailsAsync([0.5], { maxWidth: 640, maxHeight: 640 });
        return thumb ?? null;
      } catch {
        return null;
      } finally {
        try { player.release(); } catch { /* già chiuso */ }
      }
    })();
    posters.set(uri, p);
    // non riuscito (per esempio il video sta ancora arrivando dal Wi-Fi): si riprova alla prossima apertura
    void p.then((x) => { if (!x && posters.get(uri) === p) posters.delete(uri); });
    if (posters.size > 30) posters.delete(posters.keys().next().value as string);
  }
  return p;
}

interface PosterProps {
  uri: string;
  style: StyleProp<ViewStyle>;
  fit: 'cover' | 'contain';
  /** grandezza del simbolo del play */
  iconSize: number;
}

/** Fotogramma del video con il play sopra; mentre si prepara (o se non riesce) un riquadro scuro con la cinepresa. */
export function VideoPoster({ uri, style, fit, iconSize }: PosterProps) {
  const t = useTheme();
  const [thumb, setThumb] = useState<VideoThumbnail | null>(null);
  useEffect(() => {
    let alive = true;
    void posterOf(uri).then((x) => { if (alive) setThumb(x); });
    return () => { alive = false; };
  }, [uri]);
  return (
    <View style={[style, styles.posterBox, { backgroundColor: t.colors.shadow }]} accessibilityLabel="Video">
      {thumb ? (
        <ExpoImage source={thumb} style={StyleSheet.absoluteFill} contentFit={fit} />
      ) : (
        <AppIcon name="videocam" size={iconSize} color={withAlpha(t.colors.onData, 0.7)} />
      )}
      <View style={[styles.play, { width: iconSize * 1.4, height: iconSize * 1.4, borderRadius: iconSize * 0.7, backgroundColor: t.colors.scrimStrong }]} pointerEvents="none">
        <AppIcon name="play-arrow" size={iconSize} color={t.colors.onData} />
      </View>
    </View>
  );
}

/** Il video che si riproduce, con i comandi nativi di expo-video. Parte fermo: si avvia col play. */
export function VideoPlayerView({ uri, style, fit }: { uri: string; style: StyleProp<ViewStyle>; fit: 'cover' | 'contain' }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = false; });
  return (
    <VideoView
      player={player}
      style={style}
      contentFit={fit}
      nativeControls
      allowsFullscreen
      allowsPictureInPicture={false}
    />
  );
}

const styles = StyleSheet.create({
  posterBox: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  play: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
