// index.html legge i fotogrammi da foto/. Con --demo crea anche demo.html, un solo file che si apre senza connessione.
import { build } from 'esbuild'; import { readFileSync as r, writeFileSync as w, existsSync } from 'node:fs';
const o = { bundle: true, minify: true, write: false, loader: { '.webp': 'dataurl', '.jpg': 'dataurl', '.woff2': 'dataurl' }, target: 'es2020', legalComments: 'none', logLevel: 'error' };
const [js, css] = await Promise.all([build({ ...o, entryPoints: ['src/app.js'], format: 'iife' }), build({ ...o, entryPoints: ['src/stile.css'] })]);
const art = JSON.parse(r('src/art.json', 'utf8'));
const html = r('src/index.html', 'utf8').replace('/*LOGO*/', () => art.logo).replace('/*CSS*/', () => css.outputFiles[0].text).replace('/*JS*/', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
w('index.html', html); console.log('index.html', Math.round(html.length / 1024) + ' KB');
if (process.argv.includes('--demo')) {
  const serie = d => Array.from({ length: 122 }, (_, i) => `${d}/${String(i).padStart(3, '0')}.webp`).map(p => existsSync(p) ? 'data:image/webp;base64,' + r(p).toString('base64') : null);
  const crea = (nome, f) => { const demo = html.replace('<script', () => `<script>window.FOTOGRAMMI=${JSON.stringify(f)}</script>\n<script`); w(nome, demo); console.log(nome, (demo.length / 1048576).toFixed(1) + ' MB'); };
  crea('demo.html', { v: serie('foto/v'), o: serie('foto/o') });
  if (existsSync('foto-leggere/v')) crea('demo-telefono.html', { v: serie('foto-leggere/v') }); // per le anteprime che non aprono file grandi
}
