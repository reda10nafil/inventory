// Misura di una busta da 45 KB su questo telefono (prova di velocità, 4/12): con il passaggio vero dei byte tra
// JavaScript e Android del modulo `sf-socket`, se c'è. La usa la schermata e la risposta a un collega (`bq`).
import { benchEnvelope, type BenchResult } from '../../../utils/sync/bench';
import { loadSocketLib } from '../chat/sfSocket';

export function phoneBench(): BenchResult {
  const lib = loadSocketLib();
  return benchEnvelope(45_000, 5, { echo: lib?.echo, lib: lib?.name ?? '' });
}
