// N1 (ticket 22, NG11): «Proponi di scrivere il tag» di Scanner e NFC. Dopo «Prodotto aggiunto» il toast ha l'azione
// «Scrivi il tag», che apre la finestra del tag col suo SKU (ticket 34: il toast ha preso il posto dell'avviso con
// «OK»). Solo con l'interruttore acceso, con l'NFC e non in «Fotocamera» (`offerTagWrite`): sul web non compare mai.
import React, { useState } from 'react';
import type { ToastAction } from '../utils/feedback';
import { NfcSheet } from '../components/NfcSheet';
import { useHardwareConfig } from '../contexts/HardwareConfigContext';
import { useInventory } from '../contexts/InventoryContext';
import { useNfcUsable } from './useNfcUsable';
import { offerTagWrite } from '../utils/nfcTag';

export function useTagOffer() {
  const { hwConfig } = useHardwareConfig();
  const { products } = useInventory();
  const nfcHere = useNfcUsable();
  const [pending, setPending] = useState<{ sku: string; after?: () => void } | null>(null);

  /** L'azione «Scrivi il tag» del toast di «Prodotto aggiunto»; `undefined` se qui non si propone. */
  const actionFor = (sku: string): ToastAction | undefined =>
    offerTagWrite(hwConfig, nfcHere) ? { label: 'Scrivi il tag', onPress: () => setPending({ sku }) } : undefined;

  const close = () => {
    const after = pending?.after;
    setPending(null);
    after?.();
  };
  const product = pending ? products.find((p) => p.sku === pending.sku && !p.deletedAt) : undefined;
  const sheet = pending ? (
    <NfcSheet
      visible
      mode="scrivi"
      code={pending.sku}
      self={product ? { kind: 'product', id: product.id } : undefined}
      onClose={close}
      onDone={close}
    />
  ) : null;

  return { actionFor, sheet };
}
