// Foto del profilo (ACC1, ticket 32): una foto scelta dalla galleria, ridotta al quadrato centrale 480×480 (prima
// 160, poi 320: aperta in grande nel team era sfocata; se non sta nella busta del team scende a 400 e 320) e salvata come
// `data:image/jpeg;base64,…`. Un indirizzo `blob:` (web) o di cache (telefono) non resta dopo una ricarica, e lo
// storage del browser ha la stessa quota dell'inventario: per questo si salva piccola. Sul telefono non provato.
import { Platform } from 'react-native';
import * as ImagePicker from './imagePicker';
import * as ImageManipulator from './imageManipulator';
import * as FileSystem from './fileSystem';
import { isProfilePhoto } from '../../utils/profile';
import { LIMITS } from '../../utils/chat/wire';

/** lati provati in ordine: il più grande che con una qualità decente sta in una busta del team (`LIMITS.photo`) */
const SIDES = [480, 400, 320];
const SIDE = SIDES[0];
/** qualità JPEG provate per ogni lato finché la foto non sta nella busta */
const QUALITIES = [0.82, 0.7, 0.58, 0.46];
/** ultima prova, al lato più piccolo */
const LAST_QUALITY = 0.36;
const fits = (photo: string) => photo.length <= LIMITS.photo;

export type PhotoResult = { photo: string } | { canceled: true } | { error: string };

/** Ritaglio centrale quadrato con un canvas (solo web). */
function squareOnWeb(uri: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new (globalThis as any).Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      if (!side) { reject(new Error('vuota')); return; }
      let out = '';
      for (const target of SIDES) {
        const canvas = document.createElement('canvas');
        canvas.width = target;
        canvas.height = target;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('canvas')); return; }
        ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, target, target);
        for (const q of QUALITIES) { out = canvas.toDataURL('image/jpeg', q); if (fits(out)) { resolve(out); return; } }
        if (target === SIDES[SIDES.length - 1]) out = canvas.toDataURL('image/jpeg', LAST_QUALITY);
      }
      resolve(out);
    };
    img.onerror = () => reject(new Error('non leggibile'));
    img.src = uri;
  });
}

/** Azioni per il quadrato centrale: il lato corto a `SIDE` (mai ingrandito), poi il ritaglio. Senza misure: solo la larghezza. */
export function squareActions(w?: number, h?: number, target: number = SIDE): any[] {
  if (!w || !h || w <= 0 || h <= 0) return [{ resize: { width: target } }];
  const scale = Math.min(1, target / Math.min(w, h));
  const rw = Math.max(1, Math.round(w * scale));
  const rh = Math.max(1, Math.round(h * scale));
  const side = Math.min(rw, rh);
  return [
    { resize: { width: rw, height: rh } },
    { crop: { originX: Math.floor((rw - side) / 2), originY: Math.floor((rh - side) / 2), width: side, height: side } },
  ];
}

async function squareOnPhone(uri: string, w?: number, h?: number): Promise<string> {
  const encode = async (actions: any[], q: number) => {
    const out: any = await ImageManipulator.manipulateAsync(uri, actions, {
      compress: q, format: ImageManipulator.SaveFormat.JPEG, base64: true,
    });
    const base64 = out?.base64 || await FileSystem.readAsStringAsync(out.uri, { encoding: FileSystem.EncodingType.Base64 });
    return `data:image/jpeg;base64,${base64}`;
  };
  for (const target of SIDES) {
    const actions = squareActions(w, h, target);
    for (const q of QUALITIES) {
      const photo = await encode(actions, q);
      if (fits(photo)) return photo;
    }
  }
  return encode(squareActions(w, h, SIDES[SIDES.length - 1]), LAST_QUALITY);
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
