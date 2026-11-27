// CAMPI (MOD1 + MOD2 + MCAT + MSET, ticket 24, 25, 31): i casi principali dei quattro blocchi, dai piani di verifica.
// MOD1: scheda Modulo con la bozza (Salva, Annulla, domanda uscendo), regole, Modifica e Scheda che seguono il modulo.
// Uso: node campi-modulo.cjs [nome-scenario]
const { scenario } = require('./lib.cjs');
const solo = process.argv[2];
const run = (name, fn, opts) => (!solo || name.includes(solo) ? scenario(name, fn, opts) : null);

const LAYOUT = 'furinventory_layout_config:local';
const PRODUCTS = 'inventory:v1:local:products';
const vis = (l, id) => (l.fields.find((f) => f.id === id) || {}).visible;
const nascondi = async (h, campo) => { await h.page.getByLabel(`Nascondi ${campo}`).click(); await h.page.waitForTimeout(400); };
const sposta = async (h, campo, voce) => { await h.page.getByLabel(`Sposta ${campo}`).click(); await h.page.waitForTimeout(500); await h.click(voce); };
const pesoInAggiungi = async (h) => (await h.page.getByPlaceholder('1,2').count()) > 0;
const setStore = (h, key, value) => h.page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, value]);
// Ordine verticale di alcuni testi a vista (la prima occorrenza di ognuno)
const ordine = (h, testi) => h.page.evaluate((ts) => ts.map((t) => {
  const el = [...document.querySelectorAll('div')].find((d) => d.offsetParent && d.children.length === 0 && (d.innerText || '').trim() === t);
  return [t, el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : null];
}).filter(([, y]) => y != null).sort((a, b) => a[1] - b[1]).map(([t]) => t), testi);

(async () => {
  // 1. Bozza: Peso nascosto senza salvare. Tasto del browser → domanda (Annulla: si resta, la bozza c'è ancora);
  //    «Annulla» della barra torna al salvato; di nuovo nascosto, freccia indietro → domanda (Esci) → Aggiungi com'era
  await run('mod-bozza-domanda', async (h) => {
    // dentro l'app (un indirizzo aperto dal browser è una pagina nuova: il suo Indietro lascia l'app)
    await h.tab('Impostazioni');
    await h.click('Campi Personalizzati');
    await h.click('Modulo');
    await nascondi(h, 'Peso');
    await h.page.goBack(); await h.page.waitForTimeout(1200);
    const restaNelModulo = (await h.page.getByLabel('Mostra Peso').count()) > 0;
    await h.click('Annulla');
    const dopoAnnulla = (await h.page.getByLabel('Nascondi Peso').count()) > 0;
    await nascondi(h, 'Peso');
    await h.page.goBack(); await h.page.waitForTimeout(1200);
    const salvato = await h.store(LAYOUT, 0);
    await h.go('add');
    return { restaNelModulo, dopoAnnulla, pesoSalvatoVisibile: vis(salvato, 'weight'), pesoInAggiungi: await pesoInAggiungi(h), url: new URL(h.page.url()).pathname };
  }, { dialogs: ['cancel', 'ok'] });

  // 2. CAM-L2: con una bozza aperta si applica un modello: il modulo salvato riceve i campi nuovi ma non la bozza
  await run('mod-modello-con-bozza', async (h) => {
    await h.go('settings/layout-builder');
    await nascondi(h, 'Peso');
    await h.click('Modelli');
    await h.click('Elettronica & Tech');
    await h.page.waitForTimeout(1500);
    const salvato = await h.store(LAYOUT, 0);
    const nellaBozza = (await h.page.getByLabel('Nascondi Brand/Produttore').count()) > 0;
    const pesoNascostoNellaBozza = (await h.page.getByLabel('Mostra Peso').count()) > 0;
    return { pesoSalvatoVisibile: vis(salvato, 'weight'), campiNuoviSalvati: salvato.fields.length, nellaBozza, pesoNascostoNellaBozza };
  }, { dialogs: ['ok', 'ok', 'ok'] });

  // 3. CAM-L3: Posizione non si nasconde; un modulo salvato con Posizione nascosta la mostra lo stesso in Aggiungi
  await run('mod-posizione', async (h) => {
    await h.go('settings/layout-builder');
    const occhio = await h.page.getByLabel('Nascondi Posizione', { exact: true }).count();
    const lucchetto = await h.page.getByLabel('Posizione è sempre visibile').count();
    const l = await h.store(LAYOUT, 0);
    l.fields = l.fields.map((f) => (f.id === 'location' ? { ...f, visible: false } : f));
    await setStore(h, LAYOUT, l);
    await h.go('add');
    const inAggiungi = await h.page.getByLabel('Scelte di Posizione').count();
    // il salvato non si riscrive da solo: Posizione resta nascosta lì finché non si salva il modulo
    const nascostaNelSalvato = vis(await h.store(LAYOUT, 0), 'location') === false;
    return { occhio, lucchetto, inAggiungi, nascostaNelSalvato };
  });

  // 4. CAM-L4: la sezione nuova va in fondo; «Sposta sotto la sezione…»; CAM-L5: la dimensione solo dove vale
  await run('mod-sezione-sposta-dimensione', async (h) => {
    await h.go('settings/layout-builder');
    await h.click('Sezione');
    await sposta(h, 'Prezzo Vendita', 'Dati prodotto');
    await h.click('Taglia');
    const taglia = { piccolo: await h.has('Piccolo', true), riga: await h.has('Prende sempre la riga intera.', true) };
    await h.click('Taglia');
    await h.click('Posizione');
    const posizione = await h.has('Prende la riga intera perché è un binario.', true);
    await h.click('Posizione');
    await h.click('Lunghezza');
    const lunghezza = await h.has('Piccolo', true);
    await h.click('Salva');
    const ids = (await h.store(LAYOUT)).fields.map((f) => f.id);
    const sezione = ids.indexOf('section_prodotto');
    const prossima = ids.findIndex((id, i) => i > sezione && id.startsWith('section_'));
    return { ultima: ids[ids.length - 1].startsWith('section_'), venditaInDatiProdotto: ids.indexOf('sellPrice') > sezione && ids.indexOf('sellPrice') < prossima, taglia, posizione, lunghezza };
  }, { dialogs: ['ok'] });

  // 5. CAM-L6: Modifica segue il modulo (sezioni e ordine); Peso nascosto non c'è, salvo il prodotto con un peso.
  //    CAM-L7 e CAM-L12: la Scheda (e il PDF, `pdfFieldOrder`) nell'ordine del modulo
  await run('mod-modifica-scheda', async (h) => {
    await h.go('settings/layout-builder');
    await nascondi(h, 'Peso');
    await sposta(h, 'Fornitore', 'In cima');
    await h.click('Salva');
    const prodotti = await h.store(PRODUCTS, 0);
    await setStore(h, PRODUCTS, prodotti.map((p) => (p.id === 'cmp-6' ? { ...p, weight: undefined } : p)));
    await h.go('product/edit/cmp-6');
    const senzaPeso = { peso: await h.has('Peso', true), sezioni: await ordine(h, ['Dati prodotto', 'Dati economici', 'Misure', 'DETTAGLI DEL CAPO', 'Note']) };
    await h.go('product/edit/cmp-1');
    const conPeso = await h.has('Peso', true);
    const ordineModifica = await ordine(h, ['Fornitore', 'Dati prodotto']);
    await h.go('product/cmp-1');
    const ordineScheda = await ordine(h, ['Fornitore', 'Taglia']);
    return { senzaPeso, conPeso, ordineModifica, ordineScheda };
  }, { dialogs: ['ok'] });

  // 6. «Ripristina il modulo predefinito» (con conferma, vale con Salva) e ricarica: tutto come salvato
  await run('mod-ripristina-ricarica', async (h) => {
    await h.go('settings/layout-builder');
    await nascondi(h, 'Peso');
    await h.click('Salva');
    await h.page.reload(); await h.page.waitForTimeout(2500);
    await h.click('Modulo').catch(() => {});
    const dopoRicarica = (await h.page.getByLabel('Mostra Peso').count()) > 0;
    await h.click('Ripristina il modulo predefinito');
    await h.click('Salva');
    const l = await h.store(LAYOUT);
    return { dopoRicarica, pesoDopoRipristino: vis(l, 'weight'), campiPersonalizzatiRestano: l.fields.filter((f) => f.type === 'custom').length, version: l.version };
  }, { dialogs: ['ok', 'ok', 'ok'] });

  // 7. CAM-L11: un modulo di version 3 si migra senza perdere le voci (in memoria: il salvato non si riscrive)
  await run('mod-migrazione', async (h) => {
    const l = await h.store(LAYOUT, 0);
    const vecchio = { version: 3, fields: l.fields.filter((f) => f.id !== 'sellPrice') };
    await setStore(h, LAYOUT, vecchio);
    await h.go('add');
    const fornitore = await h.has('Fornitore', true);
    const vendita = (await h.page.getByPlaceholder('4200').count()) > 0;
    const salvato = await h.store(LAYOUT, 0);
    return { fornitore, venditaInAggiungi: vendita, salvatoUguale: JSON.stringify(salvato) === JSON.stringify(vecchio) };
  });

  // 8. L'indirizzo vecchio apre la scheda Modulo; da Impostazioni la voce non c'è più
  await run('mod-indirizzo', async (h) => {
    await h.go('settings/layout-builder');
    const scelta = await h.page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].filter((e) => e.getAttribute('aria-selected') === 'true').map((e) => e.innerText.trim()));
    await h.go('settings');
    return { scelta, voceVecchia: await h.has('Configura Layout Aggiungi', true) };
  });
})();
