import art from './art.json';
import { TAGLI, CARTA, ALLERGENI, PERCORSI, LOCALE } from './dati.js';
import { db } from './store.js';
import * as R from './regole.js';
import { gestionale } from './gestionale.js';
import { creaFilm } from './film.js';
import carne from './foto/carne.webp';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const LAB = [[110, 365], [172, 362], [224, 360], [273, 354], [336, 362], [400, 362], [446, 372], [475, 462], [182, 436], [212, 418], [272, 410], [290, 442], [356, 436], [410, 430], [232, 472], [431, 482]];
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const GG = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const esteso = d => R.giorno(d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

/* ---------- film della bistecca ---------- */
{
  const film = $('#inizio'), cv = $('#scena'), did = $$('[data-da]'), filo = $('#filo');
  let F = null, visto = true, p = 0, gira = false;
  const agg = () => {
    const r = film.getBoundingClientRect(); p = clamp(-r.top / (r.height - innerHeight));
    did.forEach(d => { const on = p >= +d.dataset.da && p <= +d.dataset.a; d.classList.toggle('on', on); d.inert = !on; });
    filo.style.transform = `scaleX(${p})`; document.body.classList.toggle('oltre', r.bottom < 70);
  };
  const ciclo = ms => { if (!visto || document.hidden || $('#sito').hidden) { gira = false; return; } F.render(p, ms); requestAnimationFrame(ciclo); };
  const avvia = () => { if (F && !gira) { gira = true; requestAnimationFrame(ciclo); } };
  F = creaFilm(cv, { quieto, pronto: () => document.body.classList.add('scena-ok'), avanzamento: x => { $('#carico').style.transform = `scaleX(${x})`; if (x >= 1) document.body.classList.add('scena-tutta'); } });
  new IntersectionObserver(e => { visto = e[0].isIntersecting; avvia(); }).observe(film);
  addEventListener('scroll', agg, { passive: true }); addEventListener('resize', () => { F.resize(); agg(); }); document.addEventListener('visibilitychange', avvia); addEventListener('mostrasito', () => { F.resize(); agg(); avvia(); }); agg(); avvia();
}

/* ---------- bovino ---------- */
{
  const m = $('#mucca'), NS = 'http://www.w3.org/2000/svg', C = [278, 410];
  m.innerHTML = `<defs><pattern id="carne" patternUnits="userSpaceOnUse" x="60" y="300" width="150" height="94"><image href="${carne}" width="150" height="94" preserveAspectRatio="none"/></pattern></defs>`;
  const pezzi = TAGLI.map((t, i) => {
    const pts = t.p.split(' ').map(a => a.split(',').map(Number)), g = document.createElementNS(NS, 'g');
    const l = LAB[i];
    g.innerHTML = `<clipPath id="k${i}"><polygon points="${t.p}"/></clipPath><path clip-path="url(#k${i})" d="${art.cow}"/>` + (t.n ? `<text ${t.n === 7 ? 'class="fuori"' : ''} x="${l[0]}" y="${l[1]}">${t.n}</text>` : '');
    if (t.n) { g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', t.n + ', ' + t.nome); g.addEventListener('click', () => scegli(i)); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); scegli(i); } }); }
    m.append(g); return g;
  });
  let sel = 3;
  // ogni pezzo segue la sua posizione con una molla: si separano come sotto il coltello
  const M = pezzi.map(() => ({ x: 0, y: 0, s: 1, vx: 0, vy: 0, vs: 0 })); let viva = false, ultimo = 0;
  const passo = ms => {
    const dt = Math.min(0.032, (ms - ultimo) / 1000 || 0.016); ultimo = ms; let moto = 0;
    pezzi.forEach((g, i) => {
      const d = TAGLI[i].d, o = M[i], su = i === sel ? 1.14 : 1, rit = clamp(k * 1.5 - i * 0.03), X = d[0] * rit * 1.05, Y = d[1] * rit * 1.05, R = quieto ? 1e9 : 0;
      if (R) { o.x = X; o.y = Y; o.s = su; } else { for (const [a, v, z] of [['x', 'vx', X], ['y', 'vy', Y], ['s', 'vs', su]]) { o[v] += ((z - o[a]) * 150 - o[v] * 17) * dt; o[a] += o[v] * dt; moto += Math.abs(o[v]) + Math.abs(z - o[a]); } }
      const [x, y] = LAB[i]; g.setAttribute('transform', `translate(${o.x.toFixed(2)} ${o.y.toFixed(2)}) translate(${x} ${y}) scale(${o.s.toFixed(4)}) translate(${-x} ${-y})`);
    });
    if (moto > 0.02) requestAnimationFrame(passo); else viva = false;
  };
  const posa = () => { if (!viva) { viva = true; requestAnimationFrame(passo); } };
  let k = 0;
  function scegli(i) {
    sel = i; const t = TAGLI[i]; m.append(pezzi[i]); const sc = $('.scheda'); sc.classList.remove('nuova'); void sc.offsetWidth; sc.classList.add('nuova'); pezzi.forEach((g, j) => { g.classList.toggle('sel', j === i); if (TAGLI[j].n) g.setAttribute('aria-pressed', j === i); });
    $('#tnome').textContent = t.nome; $('#ten').textContent = t.en; $('#tt').textContent = t.t;
    const a = $('#tcta'); a.hidden = !t.vai; a.textContent = t.cta || ''; a.dataset.vai = t.vai || ''; posa();
  }
  $('#tprec').onclick = () => scegli(sel <= 1 ? 15 : sel - 1); $('#tsucc').onclick = () => scegli(sel >= 15 ? 1 : sel + 1);
  $('#tcta').addEventListener('click', e => mostraCarta(e.currentTarget.dataset.vai));
  scegli(3);
  const sez = $('#tagli');
  const agg = () => { const r = sez.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const corsa = r.height - innerHeight; k = quieto || corsa < 80 ? 1 : (x => x * x * (3 - 2 * x))(clamp((innerHeight * 0.25 - r.top) / (corsa * 0.75))); posa(); };
  addEventListener('scroll', agg, { passive: true }); addEventListener('resize', agg); agg();
}

/* ---------- carta ---------- */
const mostraCarta = id => {
  const c = CARTA.find(x => x.id === id) || CARTA[0];
  $('#cintro').textContent = c.intro;
  $$('#ctab button').forEach(b => { const on = b.dataset.id === c.id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on) { const l = b.parentElement; l.scrollLeft = b.offsetLeft - l.clientWidth / 2 + b.offsetWidth / 2; } });
  $('#cvoci').setAttribute('aria-labelledby', 'tab-' + c.id);
  $('#cvoci').innerHTML = c.voci.map(v => `<div class="voce"><h3>${esc(v[0])}${v[3] ? ` <small>${v[3].split(',').join(', ')}</small>` : ''}</h3><b>${esc(v[2])}</b>${v[1] ? `<p>${esc(v[1])}</p>` : ''}</div>`).join('');
};
$('#ctab').innerHTML = CARTA.map(c => `<button type="button" role="tab" id="tab-${c.id}" aria-controls="cvoci" data-id="${c.id}">${esc(c.nome)}</button>`).join('');
$('#ctab').onclick = e => { const b = e.target.closest('button'); if (b) mostraCarta(b.dataset.id); };
$('#ctab').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const b = $$('#ctab button'), i = (b.indexOf(document.activeElement) + d + b.length) % b.length; mostraCarta(b[i].dataset.id); b[i].focus(); };
mostraCarta('bistecche');
$('#allerg').innerHTML = ALLERGENI.map(a => `<li>${a}</li>`).join('');
$('#percorsi').innerHTML = PERCORSI.map(x => `<article><h3>${x.nome}</h3><p>${x.t}</p><ol>${x.atti.map(a => `<li><b>${a[0]}</b><span>${a[1]}</span></li>`).join('')}</ol><p class="prezzo"><b>${x.prezzo} €</b> a persona, acqua e coperto inclusi</p></article>`).join('');

/* ---------- orari ---------- */
{
  const o = R.adesso(), oggi = R.giorno(o.data).getDay();
  $('#orari').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(g => `<tr${g === oggi ? ' class="oggi"' : ''}><th scope="row">${['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'][g]}${g === oggi ? ' (oggi)' : ''}</th><td>${g === 0 ? '12:30 – 15:30<br>19:30 – 24:00' : g === 6 ? '19:30 – 01:00' : '19:30 – 24:00'}</td></tr>`).join('');
}

/* ---------- prenotazione ---------- */
{
  const f = $('#foglio'); let q = R.adesso();
  const st = { persone: 2, data: q.data, servizio: 'cena', scelta: null, nome: '', tel: '', note: '', errore: '' };
  const disp = d => R.servizi(d).flatMap(s => R.fasce(d, s.id, st.persone, db.dati.prenotazioni, db.dati.cfg, db.dati.chiusure));
  const buono = x => x.stato === 'libero' || x.stato === 'ultimi';
  function modulo() {
    q = R.adesso(); if (st.data < q.data) st.data = q.data;
    const cfg = db.dati.cfg, sv = R.servizi(st.data); if (!sv.some(s => s.id === st.servizio)) st.servizio = 'cena';
    const fs = R.fasce(st.data, st.servizio, st.persone, db.dati.prenotazioni, cfg, db.dati.chiusure);
    if (st.scelta && !fs.some(x => x.t === st.scelta.t && x.tipo === st.scelta.tipo && buono(x))) st.scelta = null;
    const giorni = Array.from({ length: cfg.anticipo + 1 }, (_, i) => R.piuGiorni(q.data, i));
    const sx = $('.giorni', f)?.scrollLeft;
    const chip = x => `<button type="button" class="ora ${x.stato}" data-t="${x.t}" data-tipo="${x.tipo}" ${buono(x) ? '' : 'disabled'} aria-pressed="${!!st.scelta && st.scelta.t === x.t && st.scelta.tipo === x.tipo}">${R.ora(x.t)}${x.stato === 'ultimi' ? '<small>ultimi posti</small>' : x.stato === 'pieno' ? '<small>completo</small>' : ''}</button>`;
    const tav = fs.filter(x => x.tipo === 'tavolo'), lis = fs.filter(x => x.tipo === 'lista'), chiuso = fs.every(x => x.stato === 'chiuso'), l = st.scelta?.tipo === 'lista';
    f.innerHTML = `<form novalidate>
      <fieldset><legend>In quanti siete?</legend><div class="persone">${Array.from({ length: cfg.maxGruppo }, (_, i) => `<button type="button" data-p="${i + 1}" aria-pressed="${st.persone === i + 1}">${i + 1}</button>`).join('')}</div><p class="aiuto">Più di ${cfg.maxGruppo}? <a href="tel:+393270213199">Chiamaci</a>, organizziamo la tavolata.</p></fieldset>
      <fieldset><legend>Che giorno?</legend><div class="giorni" tabindex="-1">${giorni.map((d, i) => { const g = R.giorno(d), no = !disp(d).some(buono); return `<button type="button" data-d="${d}" ${no ? 'disabled' : ''} aria-pressed="${d === st.data}" aria-label="${esteso(d)}${no ? ', completo' : ''}"><span>${i === 0 ? 'oggi' : GG[g.getDay()]}</span><b>${g.getDate()}</b><span>${g.toLocaleDateString('it-IT', { month: 'short' })}</span></button>`; }).join('')}</div></fieldset>
      <fieldset><legend>A che ora? <span>${esteso(st.data)}</span></legend>
        ${sv.length > 1 ? `<div class="turni">${sv.map(s => `<button type="button" data-s="${s.id}" aria-pressed="${s.id === st.servizio}">${s.nome}</button>`).join('')}</div>` : ''}
        ${chiuso ? '<p class="vuoto-ore">Per questo turno non prendiamo prenotazioni online. Prova un altro giorno.</p>' : `<div class="ore">${tav.map(chip).join('')}</div>${lis.length ? `<div class="lista"><p><b>Dopo le 22, lista d’attesa.</b> Il tavolo non ha un’ora garantita, ma chi si segna ha la precedenza.</p><div class="ore">${lis.map(chip).join('')}</div></div>` : ''}`}
      </fieldset>
      <fieldset class="dati" ${st.scelta ? '' : 'hidden'}><legend>A nome di chi?</legend>
        <label>Nome e cognome<input id="pnome" name="nome" autocomplete="name" value="${esc(st.nome)}"></label>
        <label>Cellulare<input id="ptel" name="tel" type="tel" inputmode="tel" autocomplete="tel" value="${esc(st.tel)}"></label>
        <label class="lungo">Richieste, se ne hai<textarea id="pnote" name="note" rows="2" maxlength="200" placeholder="Compleanno, seggiolone, esigenze a tavola">${esc(st.note)}</textarea></label>
      </fieldset>
      <p class="errore" role="alert">${esc(st.errore)}</p>
      <button class="btn grande conferma" ${st.scelta ? '' : 'disabled'}>${st.scelta ? (l ? 'Mettimi in lista' : 'Conferma') + `: ${st.persone} ${st.persone === 1 ? 'persona' : 'persone'}, ${GG[R.giorno(st.data).getDay()]} ${R.giorno(st.data).getDate()} alle ${R.ora(st.scelta.t)}` : 'Scegli un orario'}</button>
    </form>`;
    const g = $('.giorni', f); if (sx != null) g.scrollLeft = sx;
    st.errore = '';
  }
  f.addEventListener('input', e => { if (e.target.name) st[e.target.name] = e.target.value; });
  f.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset; let sel;
    if (d.p) { st.persone = +d.p; sel = `[data-p="${d.p}"]`; } else if (d.d) { st.data = d.d; sel = `[data-d="${d.d}"]`; if (!R.fasce(d.d, st.servizio, st.persone, db.dati.prenotazioni, db.dati.cfg, db.dati.chiusure).some(buono)) st.servizio = R.servizi(d.d).find(s => R.fasce(d.d, s.id, st.persone, db.dati.prenotazioni, db.dati.cfg, db.dati.chiusure).some(buono))?.id || 'cena'; }
    else if (d.s) { st.servizio = d.s; sel = `[data-s="${d.s}"]`; } else if (d.t) { st.scelta = { t: +d.t, tipo: d.tipo }; sel = `.ora[data-t="${d.t}"]`; }
    else if (d.az) return azione(d.az, d.id); else return;
    modulo(); $(sel, f)?.focus({ preventScroll: true });
  });
  f.addEventListener('submit', e => {
    e.preventDefault();
    if (e.target.id === 'cerca') { const b = db.trova($('#pcod').value); if (b) biglietto(b); else $('.errore', f).textContent = 'Nessuna prenotazione con questo codice. Controlla le cinque lettere e cifre.'; return; }
    if (!st.scelta) return;
    const b = { data: st.data, servizio: st.servizio, persone: st.persone, nome: st.nome.trim(), tel: st.tel.trim(), note: st.note.trim(), ...st.scelta };
    const err = R.verifica(b, db.dati.prenotazioni, db.dati.cfg, db.dati.chiusure);
    if (err) { st.errore = err; modulo(); (/telefono/.test(err) ? $('#ptel') : /nome/.test(err) ? $('#pnome') : $('.errore', f)).focus?.(); return; }
    const n = db.aggiungi(b); st.scelta = null; st.note = ''; biglietto(n, true);
  });
  let aperto = null;
  function biglietto(b, nuovo) {
    aperto = b.id; const lista = b.tipo === 'lista', via = b.stato === 'annullata', pos = lista ? R.ordineLista(db.dati.prenotazioni, b.data).findIndex(x => x.id === b.id) + 1 : 0;
    f.innerHTML = `<div class="biglietto" tabindex="-1"><h3>${via ? 'Prenotazione annullata' : lista ? 'Sei in lista' : nuovo ? 'Tavolo prenotato' : 'La tua prenotazione'}</h3>
      <p class="quando"><b>${R.ora(b.t)}</b><span>${esteso(b.data)}<br>${b.persone} ${b.persone === 1 ? 'persona' : 'persone'}, a nome ${esc(b.nome)}</span></p>
      ${via ? '<p>Il posto è di nuovo libero. Grazie per averci avvisato.</p>' : lista ? `<p>Quando arrivi, di’ il tuo nome all’ingresso: passi davanti a chi non si è segnato.${pos ? ` Per ora in lista online sei il numero ${pos}.` : ''}</p>` : `<p>Ti aspettiamo in ${LOCALE.via}, Pozzuoli. Se fate tardi, avvisaci.</p>`}
      <p class="cod">Codice <b>${b.codice}</b></p>
      <div class="azioni">${via ? '' : `<button type="button" class="btn" data-az="cal" data-id="${b.id}">Aggiungi al calendario</button><button type="button" class="btn vuoto" data-az="ann" data-id="${b.id}">Annulla prenotazione</button>`}<button type="button" class="link" data-az="nuova">Nuova prenotazione</button></div></div>`;
    $('.biglietto', f).focus({ preventScroll: true }); if (f.getBoundingClientRect().top < 0 || f.getBoundingClientRect().top > innerHeight * .6) f.scrollIntoView({ block: 'start', behavior: quieto ? 'auto' : 'smooth' });
  }
  function azione(az, id) {
    const b = db.dati.prenotazioni.find(x => x.id === id);
    if (az === 'nuova') { aperto = null; modulo(); posiziona(); }
    if (az === 'ann') { const t = $('[data-az=ann]', f); if (!t.dataset.ok) { t.dataset.ok = 1; t.textContent = 'Sì, annulla davvero'; return; } biglietto(db.modifica(id, { stato: 'annullata' })); }
    if (az === 'cal') {
      const F = t => { const d = R.giorno(b.data); d.setMinutes(t); return R.iso(d).replace(/-/g, '') + 'T' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + '00'; };
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Capohorn//IT', 'BEGIN:VEVENT', 'UID:' + b.codice + '@capohorn', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART:' + F(b.t), 'DTEND:' + F(b.t + db.dati.cfg.durata), 'SUMMARY:Capohorn\\, ' + b.persone + ' persone', 'LOCATION:Via Campi Flegrei 16\\, Pozzuoli', 'DESCRIPTION:Codice ' + b.codice, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'capohorn-' + b.codice + '.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  }
  $('#ritrova').onclick = () => { aperto = 'cerca'; f.innerHTML = `<form id="cerca" novalidate><fieldset class="dati"><legend>Ritrova la prenotazione</legend><label class="lungo">Codice di 5 caratteri<input id="pcod" autocomplete="off" autocapitalize="characters" maxlength="5"></label></fieldset><p class="errore" role="alert"></p><div class="azioni"><button class="btn grande">Cerca</button><button type="button" class="link" data-az="nuova">Torna alla prenotazione</button></div></form>`; f.scrollIntoView({ block: 'nearest' }); $('#pcod').focus({ preventScroll: true }); };
  const posiziona = () => { const g = $('.giorni', f), b = g && $('[aria-pressed=true]', g); if (b) g.scrollLeft = b.offsetLeft - 60; };
  // primo giorno con posto
  st.data = Array.from({ length: 20 }, (_, i) => R.piuGiorni(q.data, i)).find(d => disp(d).some(buono)) || q.data;
  modulo(); posiziona();
  db.ascolta(() => { if (!aperto && !f.contains(document.activeElement)) modulo(); });
  addEventListener('mostrasito', () => { if (!aperto) modulo(); });
}

/* ---------- sito / lato locale ---------- */
{
  let y = 0; const sito = $('#sito'), g = $('#gestionale'), b = $('#cambia');
  const vai = (loc, primo) => { if (loc && !sito.hidden) y = scrollY; sito.hidden = loc; g.hidden = !loc; document.body.classList.toggle('in-sala', loc); b.textContent = loc ? 'Torna al sito' : 'Vedi il lato del locale'; if (loc) { gestionale(g); scrollTo(0, 0); } else if (!primo) { scrollTo({ top: y, behavior: 'instant' }); dispatchEvent(new Event('mostrasito')); } };
  b.onclick = () => vai(!sito.hidden);
  if (location.hash === '#gestionale') vai(true, true);
}
