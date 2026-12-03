// Che cosa si apre dopo la lettura di un codice: il prodotto (con suono e «scansionato» in cronologia), la posizione,
// lo scaffale, la categoria o l'automazione. Era dentro lo Scanner; dal 3/12 lo usa anche la pagina che si apre
// avvicinando un tag ad app chiusa (`NfcOpenScreen`), così le due strade aprono le stesse cose nello stesso modo.
import { useCallback } from 'react';
import { useRouter } from '../src/navigation/compat';
import { useInventory } from '../contexts/InventoryContext';
import { useCodeReader } from './useCodeReader';
import type { CodeRef, CodeResult } from '../utils/codes';
import { soundService } from '../services/SoundService';
import { toast } from '../utils/feedback';

/** Da dove arriva un codice letto: fotocamera, tag NFC, o a mano (`null`, senza suono). */
export type ReadVia = 'camera' | 'nfc' | null;

const readEvent = (via: 'camera' | 'nfc') => (via === 'nfc' ? 'scanner.nfc' : 'scanner.camera');

/**
 * `push`: la cosa letta si apre sopra la pagina (Scanner). `replace`: prende il posto della pagina, così Indietro non
 * ci torna (la pagina del tag letto ad app chiusa non deve rileggerlo).
 */
export function useCodeOpener(how: 'push' | 'replace' = 'push') {
  const router = useRouter();
  const { products, scanProduct } = useInventory();
  const { choose, name } = useCodeReader();
  const go = how === 'replace' ? router.replace : router.push;

  // Suoni e notifiche (30/11): `via` dice da dove arriva il codice (fotocamera o tag NFC), ognuno col suo suono;
  // scaffali e posizioni hanno il loro, il prodotto fragile il suo. A mano nessun suono, come prima.
  const openRef = useCallback((ref: CodeRef, via: ReadVia) => {
    if (ref.kind === 'product') {
      const product = products.find((p) => p.id === ref.id);
      if (via) void soundService.play(product?.isFragile ? 'scanner.fragile' : readEvent(via));
      // «scansionato» in cronologia anche dalla fotocamera, come a mano (P26)
      scanProduct(ref.id);
      go({ pathname: '/scanner-action', params: { type: 'product', id: ref.id } });
      return;
    }
    if (via) void soundService.play(ref.kind === 'location' || ref.kind === 'shelf' ? 'place.read' : readEvent(via));
    if (ref.kind === 'automation') {
      go({ pathname: '/automations/custom-runner', params: { id: ref.id } } as any);
      return;
    }
    go({ pathname: '/scanner-action', params: { type: ref.kind === 'category' ? 'library' : ref.kind, id: ref.id } });
  }, [products, scanProduct, go]);

  /** Un risultato del lettore che non è «sconosciuto»: apre, rifiuta il cestino o chiede quale (mai il primo a caso). */
  const answer = useCallback((result: CodeResult, via: ReadVia, onCancel?: () => void) => {
    if (result.status === 'trashed') {
      // Un prodotto nel cestino non si apre per spostarlo o venderlo (P06)
      if (via) void soundService.play('scanner.unknown');
      toast.warning('Nel cestino', `${name(result)} è nel cestino: ripristinalo da Impostazioni › Cestino.`);
    } else if (result.status === 'ambiguous') {
      choose(result.candidates, (ref) => openRef(ref, via), onCancel);
    } else if (result.status === 'found') {
      openRef(result, via);
    }
  }, [choose, name, openRef]);

  return { openRef, answer };
}
