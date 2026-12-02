// Foto del profilo (ACC1, ticket 32): una foto scelta dalla galleria, ridotta al quadrato centrale 320×320 (prima
// 160: ingrandita nel team era sfocata) e salvata come
// `data:image/jpeg;base64,…`. Un indirizzo `blob:` (web) o di cache (telefono) non resta dopo una ricarica, e lo
// storage del browser ha la stessa quota dell'inventario: per questo si salva piccola. Sul telefono non provato.
import { Platform } from 'react-native';
import * as ImagePicker from './imagePicker';
import * as ImageManipulator from './imageManipulator';
import * as FileSystem from './fileSystem';
import { isProfilePhoto } from '../../utils/profile';
import { LIMITS } from '../../utils/chat/wire';

const SIDE = 320;
/** qualità JPEG provate in ordine finché la foto non sta in una busta del team (`LIMITS.photo`) */
const QUALITIES = [0.82, 0.7, 0.58, 0.46, 0.36];
const fits = (photo: string) => photo.length <= LIMITS.photo;

export type PhotoResult = { photo: string } | { canceled: true } | { error: string };

/** Ritaglio centrale quadrato con un canvas (solo web). */
function squareOnWeb(uri: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new (globalThis as any).Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      if (!side) { reject(new Error('vuota')); return; }
      const canvas = document.createElement('canvas');
      canvas.width = SIDE;
      canvas.height = SIDE;
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('canvas')); return; }
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIDE, SIDE);
      let out = '';
      for (const q of QUALITIES) { out = canvas.toDataURL('image/jpeg', q); if (fits(out)) break; }
      resolve(out);
    };
    img.onerror = () => reject(new Error('non leggibile'));
    img.src = uri;
  });
}

/** Azioni per il quadrato centrale: il lato corto a `SIDE` (mai ingrandito), poi il ritaglio. Senza misure: solo la larghezza. */
export function squareActions(w?: number, h?: number): any[] {
  if (!w || !h || w <= 0 || h <= 0) return [{ resize: { width: SIDE } }];
  const scale = Math.min(1, SIDE / Math.min(w, h));
  const rw = Math.max(1, Math.round(w * scale));
  const rh = Math.max(1, Math.round(h * scale));
  const side = Math.min(rw, rh);
  return [
    { resize: { width: rw, height: rh } },
    { crop: { originX: Math.floor((rw - side) / 2), originY: Math.floor((rh - side) / 2), width: side, height: side } },
  ];
}

async function squareOnPhone(uri: string, w?: number, h?: number): Promise<string> {
  const actions = squareActions(w, h);
  let photo = '';
  for (const q of QUALITIES) {
    const out: any = await ImageManipulator.manipulateAsync(uri, actions, {
      compress: q, format: ImageManipulator.SaveFormat.JPEG, base64: true,
    });
    const base64 = out?.base64 || await FileSystem.readAsStringAsync(out.uri, { encoding: FileSystem.EncodingType.Base64 });
    photo = `data:image/jpeg;base64,${base64}`;
    if (fits(photo)) break;
  }
  return photo;
}

/** Sceglie una foto dalla galleria e la rende pronta da salvare; errori in parole. */
export async function pickProfilePhoto(): Promise<PhotoResult> {
  try {
    // Niente richiesta di permesso: su Android expo-image-picker apre il selettore di foto del sistema, che dà
    // all'app solo la foto scelta e non chiede nulla. Prima si chiedeva il permesso delle foto e, se negato
    // (finestra chiusa col tasto Indietro), il profilo non prendeva più nessuna immagine.
    const result: any = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsMultipleSelection: false, quality: 1,
    });
    const asset = result?.assets?.[0];
    const uri: string | undefined = asset?.uri;
    if (result?.canceled || !uri) return { canceled: true };
    let photo: string;
    try {
      photo = Platform.OS === 'web' ? await squareOnWeb(uri) : await squareOnPhone(uri, asset?.width, asset?.height);
    } finally {
      // sul web l'indirizzo `blob:` della scelta non serve più
      if (Platform.OS === 'web' && uri.startsWith('blob:')) URL.revokeObjectURL(uri);
    }
    if (!isProfilePhoto(photo)) return { error: 'Foto non salvata: prova con un\'altra immagine.' };
    return { photo };
  } catch {
    return { error: 'Foto non letta: prova con un\'altra immagine.' };
  }
}
