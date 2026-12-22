# Capohorn: demo del sito e delle prenotazioni

`index.html` contiene tutto (3D, caratteri, logo) e si apre anche da solo. Non modificarlo a mano: si rigenera.

- `src/dati.js` carta, tagli, contatti
- `src/regole.js` orari, capienza, lista d'attesa del sabato (provate da `test/`)
- `src/store.js` archivio: **nella demo resta nel browser di chi la usa**. Per la versione vera va riscritto su un database condiviso, con accesso per lo staff
- `src/gestionale.js` pannello del locale · `src/scene.js` scena 3D · `src/tex/` texture generate

`npm install`, poi `npm test` e `npm run build`.
