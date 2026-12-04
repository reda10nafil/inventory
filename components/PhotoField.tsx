// Foto del prodotto nel modulo (31/11, richiesta dell'utente): **una parte sola** per Aggiungi e Modifica. Galleria con
// i comandi per la foto scelta («‹ Sposta», «Sposta ›», «Foto principale», «Elimina») e in fondo alle miniature due
// riquadri, Galleria e Fotocamera. In Aggiungi c'era ancora la schermata vecchia («Importa» con un avviso a quattro
// pulsanti, che su Android ne mostra al massimo tre). Ogni errore del selettore si dice con un avviso: prima una
// promessa rifiutata non diceva niente e il tocco sembrava non rispondere.
import React from 'react';
import { Pressable } from 'react-native';
import * as ImagePicker from '../src/lib/imagePicker';
import { PhotoGallery } from './PhotoGallery';
import { AppIcon } from './ui/AppIcon';
import { Text } from './ui/Text';
import { formStyles } from './ui/formStyles';
import { makeStyles, useTheme } from '../contexts/ThemeContext';
import { toWebFormat } from '../utils/photoCloud';
import { addPhotos, MAX_PHOTOS, type Photos } from '../utils/photos';

import { toast } from '../utils/feedback';
interface Props {
  photos: Photos;
  onChange: (next: Photos) => void;
  index: number;
  onIndexChange: (index: number) => void;
  width: number;
  height?: number;
}

/** Permesso dato? Una risposta mancante (il modulo nativo non risponde) non blocca: decide il selettore. */
const granted = (answer: { status?: string; granted?: boolean } | undefined | null) =>
  !answer || answer.granted === true || answer.status === 'granted';

export function PhotoField({ photos, onChange, index, onIndexChange, width, height = 280 }: Props) {
  const styles = useStyles();
  const t = useTheme();
  const images = photos.images;
  // Le foto scelte si aggiungono a quelle che ci sono quando il selettore risponde (non a quelle di quando si è aperto)
  const latest = React.useRef(photos);
  latest.current = photos;

  const add = async (uris: string[]) => {
    if (!uris.length) return;
    const webp = await toWebFormat(uris); // 26/11: WebP subito; una foto che non si converte resta com'è
    const next = addPhotos(latest.current, webp);
    onChange(next);
    onIndexChange(Math.max(0, next.images.length - 1)); // si vede l'ultima foto aggiunta
  };

  // 4/12: la galleria non chiede permessi (il selettore di Android dà solo le foto toccate). Il permesso di Expo sotto
  // Android 13 voleva anche la scrittura e rispondeva «negato» sul Poco X3 Pro: vedi `pickPhotos` in src/lib/imagePicker.ts
  const fromGallery = async () => {
    try {
      const result: any = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
        selectionLimit: MAX_PHOTOS - images.length,
      });
      if (result && !result.canceled) await add((result.assets ?? []).map((a: { uri: string }) => a.uri).filter(Boolean));
    } catch (error) {
      console.warn('Galleria:', error);
      toast.info('Galleria', `Non riesco ad aprire la galleria: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const fromCamera = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted(permission)) {
        toast.error('Permesso negato', 'Abilita l\'accesso alla fotocamera nelle impostazioni del telefono.');
        return;
      }
      const result: any = await ImagePicker.launchCameraAsync({ quality: 0.8 });
      if (result && !result.canceled) await add((result.assets ?? []).map((a: { uri: string }) => a.uri).filter(Boolean).slice(0, 1));
    } catch (error) {
      console.warn('Fotocamera:', error);
      toast.info('Fotocamera', `Non riesco ad aprire la fotocamera: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  return (
    <>
      <Text style={styles.label}>
        Foto prodotto <Text style={styles.labelMuted}>{images.length}/{MAX_PHOTOS}</Text>
      </Text>
      {/* Galleria (GAL): la miniatura porta alla foto; sotto la foto i comandi per quella scelta (Sposta, principale,
          Elimina con conferma) */}
      <PhotoGallery
        variant="modulo"
        images={images}
        index={index}
        onIndexChange={onIndexChange}
        width={width}
        height={height}
        edit={{ paths: photos.storageImagePaths, onChange: (next, i) => { onChange(next); onIndexChange(i); } }}
        thumbnails
        thumbnailsExtra={images.length < MAX_PHOTOS && (
          <>
            <Pressable style={styles.photoAdd} onPress={fromGallery} accessibilityRole="button" accessibilityLabel="Aggiungi foto dalla galleria">
              <AppIcon name="add-photo-alternate" size={26} color={t.colors.accentInk} />
              <Text style={styles.photoAddText}>Galleria</Text>
            </Pressable>
            <Pressable style={styles.photoAdd} onPress={fromCamera} accessibilityRole="button" accessibilityLabel="Scatta una foto con la fotocamera">
              <AppIcon name="camera-alt" size={26} color={t.colors.accentInk} />
              <Text style={styles.photoAddText}>Fotocamera</Text>
            </Pressable>
          </>
        )}
      />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  ...formStyles(t),
}));
