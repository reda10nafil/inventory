// Fase 3: expo-image-picker -> react-native-image-picker. 4/12: react-native-image-picker non è installato, quindi la
// galleria e la fotocamera passano da expo-image-picker (sotto, dopo il controllo `RNImagePicker`).
let RNImagePicker: any = null;
try { RNImagePicker = require('react-native-image-picker'); } catch {}

import * as ExpoImagePicker from 'expo-image-picker';

export const MediaTypeOptions = { All: 'All', Images: 'Images', Videos: 'Videos' };

export async function launchImageLibraryAsync(options?: any) {
  if (RNImagePicker && RNImagePicker.launchImageLibrary) {
    return new Promise((resolve) => {
      RNImagePicker.launchImageLibrary({ mediaType: 'photo', selectionLimit: options?.allowsMultipleSelection ? 10 : 1, quality: options?.quality ?? 0.8 }, (res: any) => {
        if (res.assets) resolve({ canceled: false, assets: res.assets.map((a: any) => ({ uri: a.uri, width: a.width, height: a.height })) });
        else resolve({ canceled: true, assets: [] });
      });
    });
  }
  return (ExpoImagePicker as any).launchImageLibraryAsync(options);
}

export async function launchCameraAsync(options?: any) {
  if (RNImagePicker && RNImagePicker.launchCamera) {
    return new Promise((resolve) => {
      RNImagePicker.launchCamera({ mediaType: 'photo', quality: 0.8 }, (res: any) => {
        if (res.assets) resolve({ canceled: false, assets: res.assets });
        else resolve({ canceled: true, assets: [] });
      });
    });
  }
  return (ExpoImagePicker as any).launchCameraAsync(options);
}

export async function requestMediaLibraryPermissionsAsync() {
  return (ExpoImagePicker as any).requestMediaLibraryPermissionsAsync?.();
}
export async function requestCameraPermissionsAsync() {
  return (ExpoImagePicker as any).requestCameraPermissionsAsync?.() || { status: 'granted' };
}

const permissionGranted = (answer: { status?: string; granted?: boolean } | undefined | null) =>
  !answer || answer.granted === true || answer.status === 'granted';

/**
 * 3/12 (difetto urgente, campo Foto nell'editor e nei campi personalizzati): galleria o fotocamera con un errore detto a
 * voce. Prima il campo apriva la galleria senza `try`: se qualcosa non andava, il tocco non faceva niente. Restituisce i
 * link delle foto scelte ([] se annullato o negato).
 *
 * 4/12: la galleria NON chiede permessi. Il selettore di Android (PickVisualMedia; su Android 12 il ripiego di Google o
 * OPEN_DOCUMENT) dà all'app solo le foto toccate, senza permesso. `requestMediaLibraryPermissionsAsync` di Expo invece
 * sotto Android 13 chiede READ e WRITE_EXTERNAL_STORAGE e risponde «negato» se non li ha tutti e due: avviso «Permesso
 * negato» anche col permesso di lettura dato a mano (Poco X3 Pro, Android 12). Solo la fotocamera chiede il permesso.
 */
export async function pickPhotos(from: 'gallery' | 'camera', max: number, say: (title: string, text: string) => void): Promise<string[]> {
  try {
    if (from === 'camera' && !permissionGranted(await requestCameraPermissionsAsync())) {
      say('Permesso negato', 'Abilita l\'accesso alla fotocamera nelle impostazioni del telefono.');
      return [];
    }
    const result: any = from === 'camera'
      ? await launchCameraAsync({ quality: 0.8 })
      : await launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: max > 1, quality: 0.8, selectionLimit: max });
    if (!result || result.canceled) return [];
    return (result.assets ?? []).map((a: { uri?: string }) => a.uri).filter(Boolean).slice(0, max) as string[];
  } catch (error) {
    console.warn(from === 'camera' ? 'Fotocamera:' : 'Galleria:', error);
    say(from === 'camera' ? 'Fotocamera' : 'Galleria',
      `Non riesco ad aprire ${from === 'camera' ? 'la fotocamera' : 'la galleria'}: ${error instanceof Error ? error.message : String(error)}`);
    return [];
  }
}
