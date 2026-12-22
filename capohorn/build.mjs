// Produce un unico index.html che contiene tutto: si apre anche senza connessione.
import { build } from 'esbuild'; import { readFileSync as r, writeFileSync as w } from 'node:fs';
const o = { bundle: true, minify: true, write: false, loader: { '.jpg': 'dataurl', '.woff2': 'dataurl' }, target: 'es2020', legalComments: 'none', logLevel: 'error' };
const [js, css] = await Promise.all([build({ ...o, entryPoints: ['src/app.js'], format: 'iife' }), build({ ...o, entryPoints: ['src/stile.css'] })]);
const art = JSON.parse(r('src/art.json', 'utf8'));
const html = r('src/index.html', 'utf8').replace('/*LOGO*/', () => art.logo).replace('/*CSS*/', () => css.outputFiles[0].text).replace('/*JS*/', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
w('index.html', html); console.log('index.html', Math.round(html.length / 1024) + ' KB');
