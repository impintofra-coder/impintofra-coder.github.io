// index.html legge i fotogrammi da foto/. Con --demo crea anche demo.html, un solo file che si apre senza connessione.
import { build } from 'esbuild'; import { readFileSync as r, writeFileSync as w, existsSync } from 'node:fs';
const o = { bundle: true, minify: true, write: false, loader: { '.webp': 'dataurl', '.jpg': 'dataurl', '.woff2': 'dataurl' }, target: 'es2020', legalComments: 'none', logLevel: 'error' };
const [js, css] = await Promise.all([build({ ...o, entryPoints: ['src/app.js'], format: 'iife' }), build({ ...o, entryPoints: ['src/stile.css'] })]);
const art = JSON.parse(r('src/art.json', 'utf8'));
const html = r('src/index.html', 'utf8').replace('/*LOGO*/', () => art.logo).replace('/*CSS*/', () => css.outputFiles[0].text).replace('/*JS*/', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
w('index.html', html); console.log('index.html', Math.round(html.length / 1024) + ' KB');
if (process.argv.includes('--demo')) {
  const serie = f => Array.from({ length: 122 }, (_, i) => `foto/${f}/${String(i).padStart(3, '0')}.webp`).map(p => existsSync(p) ? 'data:image/webp;base64,' + r(p).toString('base64') : null);
  const demo = html.replace('<script', () => `<script>window.FOTOGRAMMI=${JSON.stringify({ v: serie('v'), o: serie('o') })}</script>\n<script`);
  w('demo.html', demo); console.log('demo.html', (demo.length / 1048576).toFixed(1) + ' MB');
}
