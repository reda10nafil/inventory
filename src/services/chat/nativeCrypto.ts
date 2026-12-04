// Web e test: niente libreria nativa, la busta la chiude tweetnacl (vedi `nativeCrypto.native.ts`).
export function enableNativeCrypto(): { on: boolean; note: string } {
  return { on: false, note: 'tweetnacl (nessuna libreria nativa qui)' };
}
