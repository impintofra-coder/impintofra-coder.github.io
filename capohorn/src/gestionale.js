// Lato del locale: chi arriva, a che ora, quanti posti restano, lista d'attesa del sabato.
import { db } from './store.js';
import * as R from './regole.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const st = { data: null, servizio: null, form: false, imp: false, q: '', errore: '', bozza: null };
let el = null, legato = false;
const STATI = { confermata: 'Attesi', arrivato: 'Alla porta', tavolo: 'Al tavolo', noshow: 'Non venuti', annullata: 'Annullate' };
const wa = b => { let n = b.tel.replace(/\D/g, ''); if (!n) return ''; if (!b.tel.trim().startsWith('+') && n.length <= 10) n = '39' + n; const m = `Ciao ${b.nome}, qui Capohorn. ${b.tipo === 'lista' ? 'Il tuo tavolo è pronto, ti aspettiamo all’ingresso.' : `Ti confermiamo il tavolo per ${b.persone} ${R.giorno(b.data).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })} alle ${R.ora(b.t)}.`}`; return `https://wa.me/${n}?text=${encodeURIComponent(m)}`; };

function riga(b, i) {
  const btn = (s, t, c = '') => `<button type="button" class="${c}" data-stato="${s}" data-id="${b.id}">${t}</button>`;
  const az = b.stato === 'confermata' ? (b.tipo === 'lista' ? btn('arrivato', 'È qui', 'si') : btn('tavolo', 'Al tavolo', 'si')) + btn('noshow', 'Non venuto') + btn('annullata', 'Annulla')
    : b.stato === 'arrivato' ? btn('tavolo', 'Al tavolo', 'si') + btn('noshow', 'Andato via') : btn('confermata', 'Ripristina');
  const dett = [b.origine === 'porta' ? 'alla porta' : b.origine === 'telefono' ? 'telefono' : 'online', b.note].filter(Boolean).map(esc).join(' · ');
  return `<li class="s-${b.stato}">${i != null ? `<i>${i + 1}</i>` : ''}<b class="t">${R.ora(b.t)}</b><span class="n"><b>${esc(b.nome)}</b> <em>${b.persone} pers.</em><small>${dett}</small>${b.tel ? `<small><a href="tel:${esc(b.tel.replace(/[^\d+]/g, ''))}">${esc(b.tel)}</a> · <a target="_blank" rel="noopener" href="${esc(wa(b))}">WhatsApp</a></small>` : ''}</span><span class="az">${az}</span></li>`;
}
function disegna() {
  if (!el || el.hidden) return;
  const D = db.dati, q = R.adesso(); st.data ||= q.data; const sv = R.servizi(st.data); if (!sv.some(s => s.id === st.servizio)) st.servizio = sv.length > 1 && !(st.data === q.data && q.t > 930) ? 'pranzo' : 'cena';
  const s = sv.find(x => x.id === st.servizio), k = st.data + '|' + s.id, chiuso = !!D.chiusure[k], cfg = D.cfg;
  const l = D.prenotazioni.filter(b => b.data === st.data && b.servizio === s.id), vive = l.filter(R.occupaPosto), cop = vive.reduce((n, b) => n + b.persone, 0);
  const cerca = b => !st.q || (b.nome + ' ' + b.tel + ' ' + b.codice).toLowerCase().includes(st.q.toLowerCase());
  const coda = R.ordineLista(D.prenotazioni, st.data), ore = []; for (let t = s.apre; t < s.chiude; t += cfg.passo) ore.push(t);
  const gruppi = ['confermata', 'tavolo', 'noshow', 'annullata'].map(g => [g, l.filter(b => b.stato === g && (b.tipo === 'tavolo' || g !== 'confermata') && cerca(b)).sort((a, b) => a.t - b.t || a.creato - b.creato)]).filter(g => g[1].length);
  const z = st.bozza || {};
  el.innerHTML = `<header><svg viewBox="107 28 381 143" role="img" aria-label="Capohorn"><use href="#logo"/></svg>
    <div class="data"><button type="button" data-g="-1" aria-label="Giorno precedente">‹</button><h1>${st.data === q.data ? 'Oggi, ' : ''}${R.giorno(st.data).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}</h1><button type="button" data-g="1" aria-label="Giorno successivo">›</button><input type="date" id="gdata" value="${st.data}" aria-label="Vai al giorno"></div>
    <div class="cmd"><button type="button" class="btn" data-c="form">Aggiungi</button><button type="button" class="btn vuoto" data-c="imp">Impostazioni</button></div></header>
  <div class="corpo">
    ${sv.length > 1 ? `<div class="turni">${sv.map(x => `<button type="button" data-s="${x.id}" aria-pressed="${x.id === s.id}">${x.nome}</button>`).join('')}</div>` : ''}
    ${st.form ? `<form id="gform" novalidate><h2>Nuova prenotazione</h2><div class="campi"><label>Nome<input id="gn" name="nome" value="${esc(z.nome)}"></label><label>Telefono<input id="gt" name="tel" type="tel" value="${esc(z.tel)}"></label><label>Persone<input id="gp" name="persone" type="number" min="1" max="40" value="${esc(z.persone || 2)}"></label><label>Ora<select id="go" name="t">${R.fasce(st.data, s.id, 1, D.prenotazioni, cfg).map(f => `<option value="${f.t}|${f.tipo}" ${z.t === f.t + '|' + f.tipo ? 'selected' : ''}>${R.ora(f.t)}${f.tipo === 'lista' ? ', lista' : `, ${f.liberi} liberi`}</option>`).join('')}</select></label><label>Come<select id="gc" name="origine"><option value="telefono">Telefono</option><option value="porta" ${z.origine === 'porta' ? 'selected' : ''}>È alla porta</option></select></label><label>Note<input id="gno" name="note" value="${esc(z.note)}"></label></div><p class="errore" role="alert">${esc(st.errore)}</p><div class="azioni"><button class="btn">Salva</button><button type="button" class="link" data-c="form">Chiudi</button></div></form>` : ''}
    ${st.imp ? `<form id="gimp"><h2>Impostazioni</h2><div class="campi">${[['coperti', 'Posti in sala', 10, 400], ['durata', 'Durata tavolo (minuti)', 60, 240, 30], ['arriviPerFascia', 'Arrivi massimi ogni mezz’ora', 2, 200], ['maxGruppo', 'Gruppo massimo online', 2, 20], ['anticipo', 'Giorni prenotabili in anticipo', 7, 90]].map(c => `<label>${c[1]}<input id="i-${c[0]}" name="${c[0]}" type="number" required min="${c[2]}" max="${c[3]}" step="${c[4] || 1}" value="${cfg[c[0]]}"></label>`).join('')}</div><div class="azioni"><button class="btn">Salva</button><button type="button" class="link" data-c="imp">Chiudi</button><button type="button" class="link" data-c="azzera">Ripristina i dati di esempio</button></div></form>` : ''}
    <div class="riepilogo"><p><b>${cop}</b> coperti prenotati</p><p><b>${vive.length}</b> tavoli</p>${s.lista ? `<p><b>${coda.length}</b> in lista</p>` : ''}<button type="button" class="${chiuso ? 'btn' : 'link'}" data-c="chiudi">${chiuso ? 'Riapri le prenotazioni online' : 'Chiudi le prenotazioni online'}</button></div>
    <figure><figcaption>Posti occupati ora per ora, su ${cfg.coperti}</figcaption><div class="barre">${ore.map(t => { const n = R.copertiAlle(D.prenotazioni, st.data, s.id, t, cfg); return `<div><span>${n}</span><i style="--n:${Math.min(1, n / cfg.coperti)}"></i><small>${R.ora(t)}</small></div>`; }).join('')}</div></figure>
    <label class="cerca">Cerca per nome, telefono o codice<input id="gq" type="search" value="${esc(st.q)}"></label>
    <div class="colonne ${s.lista ? 'due' : ''}">
      <div>${gruppi.map(([g, r]) => `<section><h2>${g === 'confermata' ? 'Attesi' : STATI[g]} <span>${r.length}</span></h2><ul>${r.map(b => riga(b)).join('')}</ul></section>`).join('') || `<p class="nessuno">${st.q ? 'Nessun risultato.' : 'Nessuna prenotazione per questo turno. Quelle fatte dal sito compaiono qui da sole.'}</p>`}</div>
      ${s.lista ? `<div class="attesa"><h2>Lista d’attesa <span>${coda.length}</span></h2><p>In cima chi è già qui; a parità, chi si è segnato prima di venire.</p><ul>${coda.map(riga).join('') || '<li class="nessuno">Lista vuota.</li>'}</ul></div>` : ''}
    </div>
    <p class="nota">Nomi e numeri già presenti sono dati di esempio.</p>
  </div>`;
}
function ridisegna(fuoco) { const y = scrollY; disegna(); scrollTo(0, y); if (fuoco) document.getElementById(fuoco)?.focus({ preventScroll: true }); }
export function gestionale(nodo) {
  el = nodo; disegna(); if (legato) return; legato = true;
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.g) st.data = R.piuGiorni(st.data, +d.g); else if (d.s) st.servizio = d.s;
    else if (d.stato) { const o = { stato: d.stato }; if (d.stato === 'arrivato') o.arrivo = Date.now(); db.modifica(d.id, o); return; }
    else if (d.c === 'form') { st.form = !st.form; st.imp = false; st.errore = ''; st.bozza = null; } else if (d.c === 'imp') { st.imp = !st.imp; st.form = false; }
    else if (d.c === 'chiudi') { const k = st.data + '|' + st.servizio; db.chiudi(k, !db.dati.chiusure[k]); return; }
    else if (d.c === 'azzera') { if (!d.ok) { d.ok = 1; b.textContent = 'Cancella le mie prove e ripristina'; return; } db.azzera(); return; } else return;
    ridisegna(d.c === 'form' && st.form ? 'gn' : null);
  });
  el.addEventListener('change', e => { if (e.target.id === 'gdata' && e.target.value) { st.data = e.target.value; ridisegna(); } });
  el.addEventListener('input', e => { if (e.target.id === 'gq') { st.q = e.target.value; const p = e.target.selectionStart; ridisegna('gq'); document.getElementById('gq').setSelectionRange?.(p, p); } });
  el.addEventListener('submit', e => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(e.target));
    if (e.target.id === 'gimp') { st.imp = false; db.config(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, +x]))); return; }
    const [t, tipo] = v.t.split('|'), porta = v.origine === 'porta';
    st.bozza = v;
    if (!v.nome.trim() || !(+v.persone >= 1)) { st.errore = 'Servono almeno nome e numero di persone.'; return ridisegna('gn'); }
    st.form = false; st.errore = ''; st.bozza = null;
    db.aggiungi({ data: st.data, servizio: st.servizio, t: +t, tipo, nome: v.nome.trim(), tel: v.tel.trim(), persone: +v.persone, origine: v.origine, note: v.note.trim(), ...(porta && tipo === 'lista' ? { stato: 'arrivato', arrivo: Date.now() } : {}) });
  });
  db.ascolta(() => ridisegna());
}
