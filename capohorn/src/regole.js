// Regole delle prenotazioni: nessun accesso a pagina o database, così si possono provare da sole (test/regole.test.mjs).
// Gli orari sono minuti dalla mezzanotte del giorno di servizio: 24:30 = 1470 resta nel sabato sera.
export const CONFIG = { coperti: 80, durata: 120, maxGruppo: 10, arriviPerFascia: 24, passo: 30, anticipo: 60, preavviso: 30 };

const H = (h, m = 0) => h * 60 + m;
export const ora = t => String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
export const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const giorno = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const piuGiorni = (s, n) => { const d = giorno(s); d.setDate(d.getDate() + n); return iso(d); };

// Fino alle 3 di notte siamo ancora nel servizio della sera prima.
export function adesso(now = new Date()) {
  const m = now.getHours() * 60 + now.getMinutes();
  return m < 180 ? { data: piuGiorni(iso(now), -1), t: m + 1440 } : { data: iso(now), t: m };
}

export function servizi(data) {
  const g = giorno(data).getDay(), out = [];
  if (g === 0) out.push({ id: 'pranzo', nome: 'Pranzo', apre: H(12, 30), chiude: H(15, 30), ultimo: H(14, 30) });
  if (g === 6) out.push({ id: 'cena', nome: 'Cena', apre: H(19, 30), chiude: H(25), ultimo: H(22), lista: [H(22, 30), H(24)] });
  else out.push({ id: 'cena', nome: 'Cena', apre: H(19, 30), chiude: H(24), ultimo: H(22, 30) });
  return out;
}

const VIVE = ['confermata', 'arrivato', 'tavolo'];
export const occupaPosto = b => b.tipo === 'tavolo' ? VIVE.includes(b.stato) : b.stato === 'tavolo';
const del = (l, data, servizio) => l.filter(b => b.data === data && b.servizio === servizio);

// Coperti seduti a un certo orario
export const copertiAlle = (l, data, servizio, t, cfg = CONFIG) =>
  del(l, data, servizio).filter(b => occupaPosto(b) && b.t <= t && t < b.t + cfg.durata).reduce((n, b) => n + b.persone, 0);

export function fasce(data, servizio, persone, lista, cfg = CONFIG, chiusure = {}, now = new Date()) {
  const s = servizi(data).find(x => x.id === servizio); if (!s) return [];
  const q = adesso(now), chiuso = !!chiusure[data + '|' + servizio];
  const passata = t => data < q.data || (data === q.data && t < q.t + cfg.preavviso);
  const out = [];
  for (let t = s.apre; t <= s.ultimo; t += cfg.passo) {
    let max = 0;
    for (let k = t; k < t + cfg.durata; k += cfg.passo) max = Math.max(max, copertiAlle(lista, data, servizio, k, cfg));
    const arrivi = del(lista, data, servizio).filter(b => occupaPosto(b) && b.t === t).reduce((n, b) => n + b.persone, 0);
    const liberi = Math.max(0, Math.min(cfg.coperti - max, cfg.arriviPerFascia - arrivi));
    out.push({ t, tipo: 'tavolo', liberi, stato: chiuso ? 'chiuso' : passata(t) ? 'passato' : liberi < persone ? 'pieno' : liberi < persone + 6 ? 'ultimi' : 'libero' });
  }
  if (s.lista) for (let t = s.lista[0]; t <= s.lista[1]; t += cfg.passo)
    out.push({ t, tipo: 'lista', liberi: null, stato: chiuso ? 'chiuso' : passata(t) ? 'passato' : 'libero' });
  return out;
}

// Chi chiamare per primo in lista: prima chi è già alla porta (e tra questi chi si è prenotato online o per telefono,
// poi chi è passato senza avvisare), poi chi deve ancora arrivare, in ordine di orario.
export function ordineLista(lista, data) {
  return lista.filter(b => b.data === data && b.tipo === 'lista' && ['confermata', 'arrivato'].includes(b.stato)).sort((a, b) => {
    const pa = a.stato === 'arrivato' ? 0 : 1, pb = b.stato === 'arrivato' ? 0 : 1;
    if (pa !== pb) return pa - pb;
    const wa = a.origine === 'porta' ? 1 : 0, wb = b.origine === 'porta' ? 1 : 0;
    if (wa !== wb) return wa - wb;
    return pa === 0 ? (a.arrivo || 0) - (b.arrivo || 0) || a.creato - b.creato : a.t - b.t || a.creato - b.creato;
  });
}

export function codice(usati, rnd = Math.random) {
  const A = 'ABCDEFGHJKLMNPQRTUVWXYZ2346789'; let c;
  do { c = ''; for (let i = 0; i < 5; i++) c += A[Math.floor(rnd() * A.length)]; } while (usati.has(c));
  return c;
}
export const telefonoValido = s => /^\+?\d{8,14}$/.test(String(s).replace(/[\s./-]/g, ''));

// Controllo finale prima di salvare: restituisce un messaggio di errore oppure null.
export function verifica(b, lista, cfg = CONFIG, chiusure = {}, now = new Date()) {
  if (!b.nome || !b.nome.trim()) return 'Scrivi un nome per la prenotazione.';
  if (!telefonoValido(b.tel)) return 'Controlla il numero di telefono: serve per avvisarti.';
  if (!(b.persone >= 1 && b.persone <= cfg.maxGruppo)) return 'Per gruppi oltre ' + cfg.maxGruppo + ' persone chiamaci.';
  const f = fasce(b.data, b.servizio, b.persone, lista, cfg, chiusure, now).find(x => x.t === b.t && x.tipo === b.tipo);
  if (!f || !['libero', 'ultimi'].includes(f.stato)) return 'Questo orario non è più disponibile. Scegline un altro.';
  return null;
}
