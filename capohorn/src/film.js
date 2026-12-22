// Film guidato dallo scroll: fotogrammi resi in Blender (render/), piu' tizzoni e calore disegnati dal vivo.
const TOT = 122, STACCHI = [18, 48, 72, 104];
// scroll (0-1) -> fotogramma: ogni inquadratura ha il suo ritmo
const RITMO = [[0, 0], [0.12, 17.49], [0.121, 17.5], [0.40, 47.49], [0.401, 47.5], [0.57, 71.49], [0.571, 71.5], [0.86, 103.49], [0.861, 103.5], [0.97, 121], [1, 121]];
export const fotogramma = p => { for (let i = 1; i < RITMO.length; i++) { const [a, x] = RITMO[i - 1], [b, y] = RITMO[i]; if (p <= b) return x + (y - x) * (p - a) / (b - a); } return TOT - 1; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function creaFilm(canvas, { quieto, pronto, avanzamento }) {
  const cx = canvas.getContext('2d', { alpha: false }); let W = 0, H = 0, D = 1, set = null; const serie = {};
  const url = (s, i) => window.FOTOGRAMMI ? window.FOTOGRAMMI[s]?.[i] : `foto/${s}/${String(i).padStart(3, '0')}.webp`;
  function carica(s) {
    if (serie[s]) return serie[s]; const S = serie[s] = { img: new Array(TOT), n: 0 };
    // prima uno ogni otto, poi si infittisce: lo scroll funziona subito
    const ord = [], visto = new Set(); for (const k of [8, 4, 2, 1]) for (let i = 0; i < TOT; i += k) if (!visto.has(i)) { visto.add(i); ord.push(i); }
    let j = 0; const prossimo = () => {
      if (j >= ord.length) return; const i = ord[j++], im = new Image(); im.decoding = 'async';
      const fine = ok => { if (ok) S.img[i] = im; S.n++; avanzamento?.(S.n / TOT); if (i === 0 && ok) pronto?.(); sporco = true; prossimo(); };
      im.onload = () => (im.decode ? im.decode() : Promise.resolve()).then(() => fine(true), () => fine(true)); im.onerror = () => fine(false); im.src = url(s, i);
    };
    for (let k = 0; k < 6; k++) prossimo(); return S;
  }
  const vicino = i => { const a = serie[set].img; if (a[i]) return a[i]; for (let d = 1; d < TOT; d++) { if (a[i - d]) return a[i - d]; if (a[i + d]) return a[i + d]; } return null; };
  function disegna(im, al = 1) { const k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; cx.globalAlpha = al; cx.drawImage(im, (W - w) / 2, (H - h) * 0.42, w, h); cx.globalAlpha = 1; }
  // bagliore morbido per i tizzoni
  const luce = document.createElement('canvas'); luce.width = luce.height = 64; { const g = luce.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,238,190,1)'); r.addColorStop(0.12, 'rgba(255,170,60,.95)'); r.addColorStop(0.35, 'rgba(255,80,10,.28)'); r.addColorStop(1, 'rgba(255,40,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
  const T = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), v: 0.05 + Math.random() * 0.12, s: 0.25 + Math.random() ** 3 * 1.3, f: Math.random() * 6.28, d: Math.random() * 0.06 - 0.03 }));
  let sporco = true, liscio = null, prima = 0, vel = 0;
  function resize() { D = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth * D; H = canvas.clientHeight * D; canvas.width = W; canvas.height = H; set = W / H < 1 || (window.FOTOGRAMMI && !window.FOTOGRAMMI.o) ? 'v' : 'o'; carica(set); sporco = true; }
  function render(p, ms) {
    const dt = Math.min(0.05, (ms - prima) / 1000 || 0.016); prima = ms; let f = fotogramma(p);
    if (liscio === null || quieto) liscio = f; const a = liscio; liscio += (f - liscio) * (1 - Math.exp(-dt * 11)); if (Math.abs(f - liscio) < 0.004) liscio = f; vel = Math.abs(liscio - a) / dt;
    let q = liscio; const t = ms / 1000, eroe = quieto ? 0 : 1 - clamp(q / 5); if (eroe > 0) q += eroe * (3.2 + 2.6 * Math.sin(t * 0.7));  // la costata oscilla da ferma
    q = clamp(q, 0, TOT - 1);
    const fuoco = clamp((q - 17.5) * 2) * clamp((71.8 - q) * 2); if (!sporco && liscio === f && !eroe && !fuoco) return; sporco = false;
    const i = Math.floor(q), k = q - i, A = vicino(i); if (!A) return;
    const taglio = STACCHI.includes(i + 1), azione = (i >= 18 && i < 26) || (i >= 48 && i < 104);
    if (taglio || azione || i + 1 >= TOT) disegna(k > 0.5 && !taglio && serie[set].img[i + 1] ? serie[set].img[i + 1] : A); else { disegna(A); const B = serie[set].img[i + 1]; if (B && k > 0.02) disegna(B, k); }
    if (fuoco && !quieto) {
      cx.globalCompositeOperation = 'lighter';
      const g = cx.createLinearGradient(0, H, 0, H * 0.35), u = 0.055 + 0.03 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + 0.02 * Math.sin(t * 17); g.addColorStop(0, `rgba(255,96,16,${u * 2.2 * fuoco})`); g.addColorStop(1, 'rgba(255,60,0,0)'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      for (const e of T) { e.y -= e.v * dt * (1 + Math.min(3, vel * 0.05)); if (e.y < -0.05) { e.y = 1; e.x = Math.random(); } const y = e.y, x = e.x + Math.sin(t * 0.9 + e.f + y * 5) * 0.03 + e.d * (1 - y), r = e.s * 11 * D * (0.6 + y * 0.6); cx.globalAlpha = fuoco * clamp((1 - y) * 6) * clamp(y * 1.6) * (0.6 + 0.4 * Math.sin(t * 13 + e.f * 9)); cx.drawImage(luce, x * W - r, y * H - r, r * 2, r * 2); }
      cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    }
    // stacco: breve passaggio dal nero
    const b = Math.max(...STACCHI.map(s => clamp(1 - Math.abs(q - (s - 0.5)) / 0.9))); if (b > 0) { cx.fillStyle = `rgba(12,3,4,${b})`; cx.fillRect(0, 0, W, H); }
  }
  resize(); return { render, resize };
}
