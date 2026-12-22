# Capohorn: demo del sito e delle prenotazioni

`index.html` è generato (non modificarlo a mano) e legge i fotogrammi del filmato da `foto/v` (telefono) e `foto/o` (schermi larghi).

- `src/dati.js` carta, tagli, contatti
- `src/regole.js` orari, capienza, lista d'attesa del sabato (provate da `test/`)
- `src/store.js` archivio: **nella demo resta nel browser di chi la usa**. Per la versione vera va riscritto su un database condiviso, con accesso per lo staff
- `src/gestionale.js` pannello del locale · `src/film.js` filmato guidato dallo scroll
- `render/` scena Blender da cui nascono i fotogrammi

`npm install`, poi `npm test` e `npm run build`. `npm run build -- --demo` crea anche `demo.html`, un solo file con tutto dentro, da mandare a chi vuoi.

## Rifare i fotogrammi

In `render/`, con Python 3.13 e `pip install bpy numpy scipy scikit-image pillow OpenEXR` in un ambiente `v`: `node logo.cjs`, `bake.py` (texture), `mesh.py` (forme), `flame.py 60` (fiamme), `run.sh` (rendering, un paio d'ore), infine `pub.py v 0-121` e `pub.py o 0-121` (colore e WebP).
