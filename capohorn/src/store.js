// Archivio della DEMO: tutto resta nel browser di chi la prova.
// Per andare in produzione si riscrive solo questo file (stesse funzioni) su un database condiviso.
import { CONFIG, adesso, piuGiorni, servizi, fasce, codice, giorno } from './regole.js';
const K = 'capohorn-demo-2';
let mem = null; const ascolta = new Set();
const leggi = () => { try { return JSON.parse(localStorage.getItem(K)); } catch { return null; } };
const scrivi = () => { try { localStorage.setItem(K, JSON.stringify(mem)); } catch { /* memoria non disponibile: resta valido finché la pagina è aperta */ } ascolta.forEach(f => f()); };

function esempi() {
  let s = 41; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(r() * a.length)];
  const N = 'Esposito,Russo,Romano,De Luca,Coppola,Marino,Greco,Gallo,Conte,Ferrara,Testa,Costa,Carbone,Amato,Sorrentino,Grasso,Palumbo,Vitale,Caputo,Monti,Parisi,Longo,Leone,Martino'.split(',');
  const l = [], usati = new Set(), q = adesso();
  for (let g = 0; g < 21; g++) {
    const data = piuGiorni(q.data, g), dow = giorno(data).getDay();
    for (const sv of servizi(data)) {
      const n = Math.round((dow === 6 ? 25 : dow === 5 || dow === 0 ? 15 : 8) * (g < 7 ? 1 : 0.55));
      for (let i = 0; i < n; i++) {
        const persone = pick([2, 2, 2, 3, 4, 4, 5, 6, 8]);
        const ok = fasce(data, sv.id, persone, l, CONFIG, {}, new Date(2000, 0, 1)).filter(f => f.tipo === 'tavolo' && ['libero', 'ultimi'].includes(f.stato));
        if (!ok.length) continue;
        const pesi = ok.concat(ok.filter(f => f.t >= sv.apre + 60 && f.t <= sv.apre + 120), ok.filter(f => f.t === sv.apre + 60)); const c = codice(usati, r); usati.add(c);
        l.push({ id: c, codice: c, data, servizio: sv.id, t: pick(pesi).t, tipo: 'tavolo', persone, nome: pick(N), tel: '', origine: pick(['online', 'online', 'online', 'telefono']), stato: 'confermata', note: r() < 0.14 ? pick(['Compleanno', 'Seggiolone', 'Tavolo tranquillo se possibile', 'Una persona celiaca']) : '', creato: 1000 + i, esempio: true });
      }
      if (sv.lista) for (let i = 0; i < 5; i++) { const c = codice(usati, r); usati.add(c); l.push({ id: c, codice: c, data, servizio: sv.id, t: 1350 + 30 * (i % 3), tipo: 'lista', persone: pick([2, 2, 3, 4]), nome: pick(N), tel: '', origine: 'online', stato: 'confermata', note: '', creato: 2000 + i, esempio: true }); }
    }
  }
  return { v: 1, creato: q.data, cfg: { ...CONFIG }, chiusure: {}, prenotazioni: l };
}
export const db = {
  get dati() { if (!mem) { mem = leggi(); if (!mem || mem.v !== 1) { mem = esempi(); scrivi(); } } return mem; },
  aggiungi(b) { const c = codice(new Set(this.dati.prenotazioni.map(x => x.codice))); const n = { note: '', stato: 'confermata', origine: 'online', ...b, id: c, codice: c, creato: Date.now() }; this.dati.prenotazioni.push(n); scrivi(); return n; },
  modifica(id, o) { const b = this.dati.prenotazioni.find(x => x.id === id); if (b) { Object.assign(b, o); scrivi(); } return b; },
  trova(c) { c = String(c).trim().toUpperCase(); return this.dati.prenotazioni.find(x => x.codice === c && !x.esempio); },
  config(o) { Object.assign(this.dati.cfg, o); scrivi(); },
  chiudi(k, v) { if (v) this.dati.chiusure[k] = true; else delete this.dati.chiusure[k]; scrivi(); },
  azzera() { mem = esempi(); scrivi(); },
  ascolta(f) { ascolta.add(f); },
};
addEventListener('storage', e => { if (e.key === K) { mem = leggi() || mem; ascolta.forEach(f => f()); } });
