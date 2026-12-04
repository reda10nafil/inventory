// 4/12 (richiesta dell'utente: video nei prodotti, per misurare quanto impiegano sul Wi-Fi del team). Un video si
// prende dalla galleria (selettore di Android, senza permessi, come le foto dal commit b385270) o si gira con la
// fotocamera. Limiti dichiarati: al massimo `MAX_VIDEO_SECONDS` secondi e `MAX_VIDEO_BYTES` di file, detti con un
// avviso quando si superano. Se il compressore nativo c'è (react-native-compressor) il video si rimpicciolisce
// («auto»: lato lungo verso i 720 px circa); se manca resta com'è. Il file finisce in `<documenti>/video/`, nella
// cartella dell'app: resta dopo «Svuota cache» ed è lo stesso percorso sugli altri telefoni (rete del team).
import { Platform } from 'react-native';
import * as ExpoImagePicker from 'expo-image-picker';
import * as FS from 'expo-file-system/legacy';
import { MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS } from '../../utils/photos';

type Say = (title: string, text: string) => void;

let compressor: { compress(uri: string, options?: Record<string, unknown>): Promise<string> } | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('react-native-compressor');
  compressor = mod?.Video ?? null;
} catch { compressor = null; }

const mb = (bytes: number) => `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} MB`;

async function sizeOf(uri: string): Promise<number> {
  try {
    const info: any = await FS.getInfoAsync(uri);
    return info?.exists && typeof info.size === 'number' ? info.size : 0;
  } catch { return 0; }
}

/** Il video rimpicciolito, o null se il compressore non c'è o non riesce (resta l'originale). */
async function compress(uri: string): Promise<string | null> {
  if (!compressor || Platform.OS === 'web') return null;
  try {
    const out = await compressor.compress(uri, { compressionMethod: 'auto' });
    return typeof out === 'string' && out ? (out.startsWith('file:') || out.startsWith('content:') ? out : `file://${out}`) : null;
  } catch (error) {
    console.warn('Video: compressione non riuscita, resta l\'originale', error);
    return null;
  }
}

/** Copia nella cartella dell'app (`<documenti>/video/<istante>_<n>.<ext>`). */
async function keep(uri: string, ext: string): Promise<string> {
  const dir = `${FS.documentDirectory}video/`;
  await FS.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
  const dest = `${dir}${Date.now()}_${Math.floor(Math.random() * 1e6)}.${ext}`;
  await FS.copyAsync({ from: uri, to: dest });
  return dest;
}

export interface PickedVideo {
  uri: string;
  /** byte del file tenuto, secondi del video, se è stato compresso e quanto pesava prima */
  bytes: number;
  seconds: number;
  compressed: boolean;
  before: number;
}

/**
 * Un video dalla galleria o dalla fotocamera, già controllato e copiato nella cartella dell'app. null se annullato,
 * negato o fuori limite (l'avviso lo dice `say`). `onWork`: inizio e fine della preparazione (per «Preparo il video…»).
 */
export async function pickVideo(from: 'gallery' | 'camera', say: Say, onWork?: (on: boolean) => void): Promise<PickedVideo | null> {
  const label = from === 'camera' ? 'Fotocamera' : 'Galleria';
  try {
    if (from === 'camera') {
      const answer: any = await (ExpoImagePicker as any).requestCameraPermissionsAsync?.();
      if (answer && answer.granted !== true && answer.status !== 'granted') {
        say('Permesso negato', 'Abilita l\'accesso alla fotocamera nelle impostazioni del telefono.');
        return null;
      }
    }
    const result: any = from === 'camera'
      ? await ExpoImagePicker.launchCameraAsync({ mediaTypes: ['videos'], videoMaxDuration: MAX_VIDEO_SECONDS })
      : await ExpoImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], allowsMultipleSelection: false });
    if (!result || result.canceled) return null;
    const asset = result.assets?.[0];
    if (!asset?.uri) return null;
    // `duration` è in millisecondi; sul web può mancare
    const seconds = typeof asset.duration === 'number' && asset.duration > 0 ? asset.duration / 1000 : 0;
    if (seconds > MAX_VIDEO_SECONDS + 0.5) {
      say('Video troppo lungo', `Al massimo ${MAX_VIDEO_SECONDS} secondi: questo dura ${Math.round(seconds)} secondi. Taglialo nella galleria del telefono e riprova.`);
      return null;
    }
    if (Platform.OS === 'web') {
      // sul web il file resta nel browser: si segna come video (`#.mp4`, ignorato dal browser) per la galleria
      const uri = /^blob:/i.test(asset.uri) ? `${asset.uri}#.mp4` : asset.uri;
      return { uri, bytes: asset.fileSize ?? 0, seconds, compressed: false, before: asset.fileSize ?? 0 };
    }
    onWork?.(true);
    try {
      const before = asset.fileSize ?? (await sizeOf(asset.uri));
      const c0 = Date.now();
      const small = await compress(asset.uri);
      const squeezeMs = Date.now() - c0;
      const smallSize = small ? await sizeOf(small) : 0;
      const useSmall = !!small && smallSize > 0 && smallSize < before;
      const source = useSmall ? small! : asset.uri;
      const bytes = useSmall ? smallSize : before;
      if (bytes > MAX_VIDEO_BYTES) {
        say('Video troppo pesante', `Al massimo ${mb(MAX_VIDEO_BYTES)}: questo pesa ${mb(bytes)}. Scegli un video più corto.`);
        return null;
      }
      const ext = useSmall ? 'mp4' : (asset.uri.match(/\.([a-z0-9]{2,4})(?:[?#]|$)/i)?.[1]?.toLowerCase() ?? 'mp4');
      const uri = await keep(source, /^(mp4|m4v|mov|3gp|webm|mkv)$/.test(ext) ? ext : 'mp4');
      console.log(`[video] ${label}: ${Math.round(seconds)} s, ${mb(before)} → ${mb(bytes)}${useSmall ? ` (compresso in ${(squeezeMs / 1000).toFixed(1).replace('.', ',')} s)` : ' (originale)'}`);
      return { uri, bytes, seconds, compressed: useSmall, before };
    } finally {
      onWork?.(false);
    }
  } catch (error) {
    console.warn(`${label} (video):`, error);
    say(label, `Non riesco a prendere il video: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}
