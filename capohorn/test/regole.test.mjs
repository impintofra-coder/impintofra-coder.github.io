import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../src/regole.js';
const LUN = '2027-01-11', SAB = '2027-01-09', DOM = '2027-01-10', now = new Date(2027, 0, 1, 12);
const b = (o) => ({ data: SAB, servizio: 'cena', tipo: 'tavolo', stato: 'confermata', origine: 'online', persone: 2, nome: 'A', tel: '3335550101', creato: 1, ...o });
const f = (d, s, l = [], p = 2, n = now, c = {}) => R.fasce(d, s, p, l, R.CONFIG, c, n);
test('orari dei servizi', () => {
  assert.deepEqual(R.servizi(LUN).map(s => [s.id, R.ora(s.apre), R.ora(s.chiude)]), [['cena', '19:30', '00:00']]);
  assert.deepEqual(R.servizi(SAB).map(s => [s.id, R.ora(s.apre), R.ora(s.chiude)]), [['cena', '19:30', '01:00']]);
  assert.deepEqual(R.servizi(DOM).map(s => [s.id, R.ora(s.apre), R.ora(s.chiude)]), [['pranzo', '12:30', '15:30'], ['cena', '19:30', '00:00']]);
});
test('sabato: tavoli fino alle 22, poi lista', () => {
  const x = f(SAB, 'cena');
  assert.equal(R.ora(x.filter(a => a.tipo === 'tavolo').at(-1).t), '22:00');
  assert.deepEqual(x.filter(a => a.tipo === 'lista').map(a => R.ora(a.t)), ['22:30', '23:00', '23:30', '00:00']);
  assert.ok(f(LUN, 'cena').every(a => a.tipo === 'tavolo'));
});
test('la sala piena blocca anche le fasce che si sovrappongono', () => {
  const l = [1170, 1200, 1230, 1260].map(t => b({ t, persone: 20 }));
  const x = Object.fromEntries(f(SAB, 'cena', l).map(a => [R.ora(a.t), a.stato]));
  assert.equal(x['19:30'], 'pieno'); assert.equal(x['21:00'], 'pieno'); assert.equal(x['21:30'], 'libero');
});
test('limite di arrivi per fascia', () => {
  const x = f(LUN, 'cena', [b({ data: LUN, t: 1200, persone: 23 })]).find(a => a.t === 1200);
  assert.equal(x.liberi, 1); assert.equal(x.stato, 'pieno');
});
test('annullate e lista in attesa non occupano posti', () => {
  assert.equal(R.copertiAlle([b({ t: 1200, stato: 'annullata' }), b({ t: 1350, tipo: 'lista' })], SAB, 'cena', 1350), 0);
  assert.equal(R.copertiAlle([b({ t: 1350, tipo: 'lista', stato: 'tavolo' })], SAB, 'cena', 1350), 2);
});
test('dopo mezzanotte è ancora il servizio di sabato', () => {
  assert.deepEqual(R.adesso(new Date(2027, 0, 10, 0, 20)), { data: SAB, t: 1460 });
});
test('orari passati e turni chiusi', () => {
  assert.equal(f(LUN, 'cena', [], 2, new Date(2027, 0, 11, 20, 0)).find(a => a.t === 1200).stato, 'passato');
  assert.ok(f(LUN, 'cena', [], 2, now, { [LUN + '|cena']: true }).every(a => a.stato === 'chiuso'));
});
test('in lista chi ha prenotato passa davanti a chi arriva alla porta', () => {
  const l = [b({ nome: 'porta', tipo: 'lista', origine: 'porta', stato: 'arrivato', arrivo: 10, t: 1350 }), b({ nome: 'online', tipo: 'lista', stato: 'arrivato', arrivo: 20, t: 1380 }), b({ nome: 'futuro', tipo: 'lista', t: 1350 })];
  assert.deepEqual(R.ordineLista(l, SAB).map(x => x.nome), ['online', 'porta', 'futuro']);
});
test('verifica finale', () => {
  assert.equal(R.verifica(b({ t: 1200 }), [], R.CONFIG, {}, now), null);
  assert.match(R.verifica(b({ t: 1200, tel: '12' }), [], R.CONFIG, {}, now), /telefono/);
  assert.match(R.verifica(b({ t: 1350 }), [], R.CONFIG, {}, now), /disponibile/);
  assert.match(R.verifica(b({ t: 1200, persone: 12 }), [], R.CONFIG, {}, now), /gruppi/);
});
