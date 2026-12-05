  componentDidMount() {
    this.t = setInterval(() => this.setState((s) => ({ tick: s.tick + 1 })), 1000);
  }
  componentWillUnmount() { clearInterval(this.t); }
  renderVals() { return this.vals(); }
  rnd(i, s) { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); }
  wave(i, s) { return 0.5 + 0.5 * Math.sin(i / 2.6 + s) * Math.cos(i / 5.3 + s * 2) + 0.25 * (this.rnd(i, s) - 0.5); }
  smooth(p) { let d = 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1); for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], m = ((a[0] + b[0]) / 2).toFixed(1); d += ' C' + m + ' ' + a[1].toFixed(1) + ' ' + m + ' ' + b[1].toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1); } return d; }
  th(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  nf(v, d) { const s = v.toFixed(d).split('.'); return this.th(Number(s[0])) + (s[1] ? ',' + s[1] : ''); }
  ms(v) { return v === null || v === undefined ? '—' : (v < 10 ? this.nf(v, 1) : this.th(v)) + ' ms'; }
  by(v) { return v >= 1e6 ? this.nf(v / 1e6, 1) + ' MB' : v >= 10000 ? this.th(v / 1000) + ' KB' : v >= 1000 ? this.nf(v / 1000, 1) + ' KB' : this.th(v) + ' byte'; }
  kb(v) { return v >= 1000 ? this.nf(v / 1000, 1) + ' MB/s' : Math.round(v) + ' KB/s'; }
  idx(e, n, a = 0, b = 340, vw = 340) { const r = e.currentTarget.getBoundingClientRect(); const vx = ((e.clientX - r.left) / r.width) * vw; return Math.max(0, Math.min(n - 1, Math.round(((vx - a) / (b - a)) * (n - 1)))); }
  word(v) { return v < 40 ? 'leggero' : v < 75 ? 'medio' : 'collo di bottiglia'; }
  col(v) { return v < 40 ? '%%good%%' : v < 75 ? '%%mid%%' : '%%bad%%'; }
  colF(v) { return v < 40 ? '%%goodF%%' : v < 75 ? '%%midF%%' : '%%badF%%'; }
  FD() {
    return {
      per: { n: 'Periodo', o: ['30 s', '60 s', '5 min', '1 h', '24 h', '7 giorni', '30 giorni', '1 anno'], s: [30, 60, 300, 3600, 86400, 604800, 2592000, 31536000] },
      quando: { n: 'Data e ora', o: ['Adesso, dal vivo', 'Oggi alle 09:00', 'Ieri alle 18:30', '1 settimana fa', '2 settimane fa', '3 settimane fa', '1 mese fa', '3 mesi fa', '6 mesi fa', '1 anno fa'] },
      tipo: { n: 'Tipo di dato', o: ['Tutti', 'Modifiche', 'Chat', 'Foto', 'Video', 'Recupero', 'Controllo'] },
      coll: { n: 'Collega', o: ['Tutti', 'Anna', 'Mario', 'Luca', 'Sara', 'Marco'] },
      via: { n: 'Strada', o: ['Tutte', 'Rete locale', 'tramite Anna', 'Cloud', 'Collegamento diretto'] },
    };
  }
  flt(key, kinds, def) {
    const F = this.FD(), st = this.state.f, open = this.state.fo, d = def || {};
    const val = (k) => (st[key + k] !== undefined ? st[key + k] : d[k] || 0);
    const ok = kinds.find((k) => open === key + k);
    return {
      v: Object.fromEntries(kinds.map((k) => [k, val(k)])),
      chips: kinds.map((k) => ({ k: F[k].n, v: F[k].o[val(k)], bd: open === key + k || val(k) !== (d[k] || 0) ? '%%acc%%' : '%%insBd%%', bg: val(k) !== (d[k] || 0) ? '%%accBg%%' : '%%insBg%%', tap: () => this.setState({ fo: open === key + k ? null : key + k }) })),
      isOpen: !!ok,
      opts: ok ? F[ok].o.map((t, i) => ({ t, bd: i === val(ok) ? '%%acc%%' : '%%insBd%%', bg: i === val(ok) ? '%%acc%%' : 'transparent', fg: i === val(ok) ? '%%onAcc%%' : '%%tx%%', pick: () => this.setState({ f: { ...st, [key + ok]: i }, fo: null }) })) : [],
    };
  }
  dur(s) { const u = (n, a, b) => n + ' ' + (n === 1 ? a : b); return s < 100 ? Math.round(s) + ' s' : s < 3600 ? Math.round(s / 60) + ' min' : s < 86400 ? u(Math.round(s / 3600), 'ora', 'ore') : s < 2592000 ? u(Math.round(s / 86400), 'giorno', 'giorni') : s < 31536000 ? u(Math.round(s / 2592000), 'mese', 'mesi') : '1 anno'; }
  ago(i, n, fv) { const s = ((n - 1 - i) / (n - 1)) * this.FD().per.s[fv.per]; return i === n - 1 ? (fv.quando ? 'alla fine' : 'adesso') : this.dur(s) + (fv.quando ? ' prima' : ' fa'); }
  endL(fv) { return fv.quando ? this.FD().quando.o[fv.quando].toLowerCase() : 'adesso'; }
  startL(fv) { return this.dur(this.FD().per.s[fv.per]) + (fv.quando ? ' prima' : ' fa'); }
  seg(list, cur, set) { return list.map((t, i) => ({ t: Array.isArray(t) ? t[0] : t, s: Array.isArray(t) ? t[1] : '', bg: i === cur ? '%%acc%%' : 'transparent', fg: i === cur ? '%%onAcc%%' : '%%tx%%', pick: () => set(i) })); }
