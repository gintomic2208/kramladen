// Schauplätze: Bühne je Edition (Unterm Sofa, Hinterhof, Dachboden), Wetter und Beiwerk je Element.
// Ferne und Vordergrund entstehen klein und werden hochgezogen, das ergibt Tiefenschärfe ohne teuren Filter.
import { rng } from './ink.js';

const TAU = Math.PI * 2;
const HUE = { glut: [12, 74], tropf: [208, 66], moos: [108, 42], knister: [42, 78], staub: [282, 30], reif: [192, 56] };
const STAGE = { sofa: [28, 0.16], hof: [238, 0.34], dach: [30, 0.3] }; // Grundton der Edition und sein Anteil
const mix = (h, t, k) => h + ((((t - h) % 360) + 540) % 360 - 180) * k;

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w); c.height = Math.round(h);
  return c;
}

/** Zeichnet den Schauplatz in (0, 0, w, h) */
export function scene(ctx, set, element, seed, w, h) {
  const r = rng(seed + 11), [eh, es] = HUE[element], [sh, sk] = STAGE[set];
  const hue = mix(eh, sh, element === 'knister' ? sk * 0.1 : sk) + r() * 10 - 5, night = set === 'hof';
  const tone = (l, a = 1, s = 1) => `hsla(${hue},${es * s}%,${l}%,${a})`;
  const hor = h * 0.73, mx = w * (0.5 + (r() - 0.5) * 0.16);
  const fill = (c, col, pts) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); };
  const disc = (c, x, y, d, col, d2 = d) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, d, d2, 0, 0, TAU); c.fill(); };
  const line = (c, col, lw, fn) => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); fn(c); c.stroke(); };
  const halo = (c, x, y, d, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, d); g.addColorStop(0, col(a)); g.addColorStop(0.5, col(a * 0.35)); g.addColorStop(1, col(0)); c.fillStyle = g; c.fillRect(x - d, y - d, d * 2, d * 2); };
  const soft = (k, draw) => { const s = canvas(w * k, h * k), c = s.getContext('2d'); c.scale(k, k); draw(c); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(s, 0, 0, w, h); };
  const warm = a => `rgba(255,226,150,${a})`, own = a => `hsla(${eh},95%,78%,${a})`;

  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();

  // --- Ferne (unscharf) ---
  soft(0.16, c => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, tone(night ? 11 : 17)); g.addColorStop(0.55, tone(night ? 32 : 44)); g.addColorStop(0.75, tone(night ? 50 : 68)); g.addColorStop(1, tone(20));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (set === 'sofa') { // helles Zimmer hinter dem Sofa: Tapete, Fußleiste, Schrankbein
      for (let x = 10; x < w; x += 44) fill(c, tone(76, 0.12), [[x, 0], [x + 18, 0], [x + 18, hor], [x, hor]]);
      fill(c, tone(82, 0.8), [[0, hor - 34], [w, hor - 34], [w, hor - 8], [0, hor - 8]]);
      fill(c, tone(26, 0.7), [[w * 0.3, 0], [w * 0.36, 0], [w * 0.35, hor], [w * 0.31, hor]]);
      disc(c, w * (0.66 + r() * 0.14), hor - 6, 30, tone(30, 0.75)); // Ball, Bauklötze und Buch, die auch keiner sucht
      const k = w * (0.12 + r() * 0.12); fill(c, tone(28, 0.75), [[k, hor - 40], [k + 38, hor - 40], [k + 38, hor + 12], [k, hor + 12]]); fill(c, tone(38, 0.75), [[k + 12, hor - 74], [k + 40, hor - 78], [k + 44, hor - 42], [k + 14, hor - 40]]); fill(c, tone(24, 0.75), [[k + 44, hor - 6], [k + 104, hor - 6], [k + 104, hor + 12], [k + 44, hor + 12]]);
    } else if (night) { // Häuser mit erleuchteten Fenstern
      let x = -20; while (x < w) { const b = 50 + r() * 50, t = h * (0.12 + r() * 0.26); fill(c, tone(13 + r() * 7, 0.95), [[x, t], [x + b * 0.5, t - 22], [x + b, t], [x + b, hor], [x, hor]]); for (let y = t + 24; y < hor - 24; y += 38) for (let u = x + 10; u < x + b - 14; u += 26) if (r() < 0.45) fill(c, r() < 0.7 ? '#ffd873' : own(0.8), [[u, y], [u + 13, y], [u + 13, y + 20], [u, y + 20]]); x += b + 4; }
    } else { // Stapel im Halbdunkel
      for (let i = 0; i < 8; i++) { const x = i * w / 7 - 30, t = hor - 40 - r() * 90; fill(c, tone(24 + r() * 14, 0.8), [[x, t], [x + 60, t - 6], [x + 62, hor], [x, hor]]); }
    }
    halo(c, mx, h * 0.46, w * 0.62, own, 0.85);
  });

  // --- Mittelgrund ---
  if (set === 'sofa') {
    for (const [x, b] of [[w * 0.035, 34], [w * 0.88, 40]]) { const m = x + b / 2, y = t => t * (hor + 30); fill(ctx, tone(14), [[m - 24, 0], [m + 24, 0], [m + 20, y(0.3)], [m + 9, y(0.4)], [m + 13, y(0.7)], [m + 7, y(0.93)], [m - 7, y(0.93)], [m - 13, y(0.7)], [m - 9, y(0.4)], [m - 20, y(0.3)]]); for (const [t, d] of [[0.31, 23], [0.4, 14], [0.7, 17], [0.95, 13]]) { disc(ctx, m, y(t), d, tone(11), d * 0.42); disc(ctx, m - d * 0.3, y(t) - d * 0.12, d * 0.45, tone(46, 0.7), d * 0.12); } line(ctx, tone(42, 0.6), 4, c => { c.moveTo(m - 13, 0); c.lineTo(m - 12, y(0.27)); c.moveTo(m - 6, y(0.46)); c.lineTo(m - 7, y(0.66)); }); }
    fill(ctx, tone(11), [[0, 0], [w, 0], [w, h * 0.1], [w * 0.5, h * 0.145], [0, h * 0.1]]); line(ctx, tone(40, 0.8), 2.5, c => { c.moveTo(0, h * 0.1); c.quadraticCurveTo(w * 0.5, h * 0.19, w, h * 0.1); });
    for (let x = 4; x < w; x += 11) { const y = h * (0.1 + 0.045 * Math.sin(x / w * Math.PI)); line(ctx, tone(24 + r() * 20), 3.4, c => { c.moveTo(x, y); c.quadraticCurveTo(x + r() * 6 - 3, y + 12, x + r() * 8 - 4, y + 20 + r() * 8); }); }
  } else if (night) {
    const m = [w * (0.16 + r() * 0.68), h * (0.15 + r() * 0.08)]; halo(ctx, m[0], m[1], 120, warm, 0.7); disc(ctx, m[0], m[1], 31, '#fff2c0'); disc(ctx, m[0] - 9, m[1] - 5, 6, 'rgba(214,180,100,.45)'); disc(ctx, m[0] + 10, m[1] + 9, 8, 'rgba(214,180,100,.4)'); disc(ctx, m[0] + 6, m[1] - 14, 4, 'rgba(214,180,100,.4)');
    for (let i = 0; i < 26; i++) disc(ctx, r() * w, r() * h * 0.42, 0.6 + r() * 1.5, `rgba(255,248,220,${0.4 + r() * 0.6})`);
    const y0 = h * 0.27; line(ctx, tone(74, 0.7), 1.8, c => { c.moveTo(0, y0); c.quadraticCurveTo(w * 0.5, y0 + 36, w, y0 - 14); });
    for (const [t, q] of [[0.07, 330], [0.17, 190], [0.8, 48], [0.91, 280]]) { const x = w * t, y = y0 + 30 * Math.sin(t * Math.PI) - 12 * t; ctx.fillStyle = `hsl(${q},34%,46%)`; ctx.beginPath(); ctx.moveTo(x - 15, y); ctx.lineTo(x + 15, y); ctx.quadraticCurveTo(x + 18 + r() * 6, y + 26, x + 14, y + 46); ctx.quadraticCurveTo(x, y + 38, x - 14, y + 46); ctx.closePath(); ctx.fill(); fill(ctx, 'rgba(255,255,255,.18)', [[x - 13, y + 2], [x - 7, y + 2], [x - 7, y + 40], [x - 12, y + 42]]); }
    for (const [x, b] of [[-14, 62], [w - 54, 70]]) { fill(ctx, tone(10), [[x, hor - 66], [x + b, hor - 66], [x + b - 6, hor + 22], [x + 6, hor + 22]]); fill(ctx, tone(17), [[x - 5, hor - 76], [x + b + 5, hor - 76], [x + b, hor - 64], [x, hor - 64]]); for (let u = x + 14; u < x + b - 6; u += 13) line(ctx, tone(25, 0.8), 2, c => { c.moveTo(u, hor - 56); c.lineTo(u, hor + 12); }); }
  } else {
    const wx = w * (r() < 0.5 ? 0.26 : 0.74), wy = h * 0.23; halo(ctx, wx, wy, 150, warm, 0.7); disc(ctx, wx, wy, 47, tone(14)); disc(ctx, wx, wy, 39, '#ffeebb'); line(ctx, tone(14), 6, c => { c.moveTo(wx - 40, wy); c.lineTo(wx + 40, wy); c.moveTo(wx, wy - 40); c.lineTo(wx, wy + 40); });
    const g = ctx.createLinearGradient(wx, wy, w - wx, h); g.addColorStop(0, warm(0.5)); g.addColorStop(1, warm(0)); fill(ctx, g, [[wx - 38, wy], [wx + 38, wy - 10], [w - wx + 130, h], [w - wx - 110, h]]);
    for (const s of [0, 1]) { ctx.save(); if (s) { ctx.translate(w, 0); ctx.scale(-1, 1); } fill(ctx, tone(12), [[-10, h * 0.42], [w * 0.47, -20], [w * 0.56, -20], [-10, h * 0.53]]); fill(ctx, tone(34, 0.6), [[-10, h * 0.42], [w * 0.47, -20], [w * 0.485, -20], [-10, h * 0.438]]); fill(ctx, tone(10), [[0, h * 0.42], [24, h * 0.4], [24, hor + 10], [0, hor + 10]]); ctx.restore(); }
    for (const [x, b, t] of [[12, 74, 50], [w - 92, 84, 62]]) { fill(ctx, tone(18), [[x, hor - t], [x + b, hor - t], [x + b, hor + 20], [x, hor + 20]]); fill(ctx, tone(27), [[x, hor - t], [x + 8, hor - t - 15], [x + b - 8, hor - t - 15], [x + b, hor - t]]); for (const k of [0.18, 0.76]) fill(ctx, 'hsla(38,50%,42%,.85)', [[x + b * k, hor - t], [x + b * k + 7, hor - t], [x + b * k + 7, hor + 20], [x + b * k, hor + 20]]); }
  }

  // --- Boden in Fluchtperspektive ---
  const g = ctx.createLinearGradient(0, hor, 0, h); g.addColorStop(0, tone(night ? 26 : 42)); g.addColorStop(1, tone(night ? 9 : 14));
  ctx.fillStyle = g; ctx.fillRect(0, hor + 8, w, h);
  if (night) for (let y = hor + 14, k = 0; y < h + 14; y += 9 + k * 2.4, k++) for (let x = (k % 2) * 14 - 16; x < w + 20; x += 27 + k * 3) disc(ctx, x + r() * 4, y, 12 + k * 1.5, tone(17 + r() * 10 - k, 0.9), 3.6 + k * 1.1);
  else for (let i = -9; i <= 9; i++) line(ctx, tone(9, 0.6), 2, c => { c.moveTo(w / 2 + i * 26, hor + 8); c.lineTo(w / 2 + i * 74, h); });
  ctx.save(); ctx.translate(w / 2, h * 0.9); ctx.scale(1, 0.22); halo(ctx, 0, 0, w * 0.44, own, 0.6); ctx.restore();

  // --- Beiwerk des Elements ---
  if (element === 'glut') {
    halo(ctx, w * 0.08, h, 170, a => `rgba(255,110,30,${a})`, 0.8); halo(ctx, w * 0.94, h, 150, a => `rgba(255,140,40,${a})`, 0.7);
    for (let i = 0; i < 34; i++) { const x = r() * w, y = r() * h, s = 0.8 + r() * 2.2; halo(ctx, x, y, s * 5, a => `rgba(255,150,40,${a})`, 0.6); disc(ctx, x, y, s, '#ffe9a0'); }
  } else if (element === 'tropf') {
    line(ctx, tone(20), 19, c => { c.moveTo(-10, h * 0.33); c.lineTo(w * 0.13, h * 0.33); c.quadraticCurveTo(w * 0.19, h * 0.33, w * 0.19, h * 0.26); c.lineTo(w * 0.19, -10); }); line(ctx, tone(62, 0.6), 4, c => { c.moveTo(-10, h * 0.318); c.lineTo(w * 0.125, h * 0.318); c.quadraticCurveTo(w * 0.176, h * 0.318, w * 0.176, h * 0.26); c.lineTo(w * 0.176, -10); });
    for (const [x, y, d] of [[0.14, 0.93, 60], [0.86, 0.88, 52]]) { disc(ctx, w * x, h * y, d, 'rgba(150,215,255,.45)', d * 0.17); disc(ctx, w * x - 8, h * y - 2, d * 0.6, 'rgba(230,250,255,.4)', d * 0.07); }
    for (let i = 0; i < 20; i++) { const x = r() * w, y = r() * h * 0.85, s = 2.5 + r() * 8; ctx.strokeStyle = 'rgba(235,250,255,.7)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.stroke(); disc(ctx, x - s * 0.35, y - s * 0.35, s * 0.2, '#fff'); }
  } else if (element === 'moos') {
    const blatt = (x, y, l, a, q) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(l * 0.5, -l * 0.42, l, 0); ctx.quadraticCurveTo(l * 0.5, l * 0.42, 0, 0); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,220,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(l * 0.8, 0); ctx.stroke(); ctx.restore(); };
    for (let i = 0; i < 9; i++) { const x = (i < 5 ? r() * 0.3 : 0.7 + r() * 0.3) * w, l = h * (0.16 + r() * 0.36); line(ctx, 'hsl(120,34%,18%)', 2.4, c => { c.moveTo(x, -5); c.quadraticCurveTo(x + 14, l * 0.5, x, l); }); for (let y = 12; y < l; y += 13) blatt(x + 7 * Math.sin(y / l * Math.PI), y, 15 + r() * 8, r() < 0.5 ? 0.6 : 2.5, `hsl(${92 + r() * 40},44%,${22 + r() * 22}%)`); }
    for (let x = 0; x < w; x += 9) if (Math.abs(x - w / 2) > w * 0.2) blatt(x, h * 0.99, 26 + r() * 34, -Math.PI / 2 + (r() - 0.5) * 0.9, `hsl(${96 + r() * 30},46%,${16 + r() * 20}%)`);
    for (let i = 0; i < 16; i++) halo(ctx, r() * w, r() * h * 0.8, 5 + r() * 7, a => `rgba(225,255,150,${a})`, 0.8);
  } else if (element === 'knister') {
    for (let i = 0; i < 5; i++) { const y = r() * h * 0.2, s = h * (0.16 + r() * 0.24), q = ['#1d1830', '#3a2140', '#2a2a14'][i % 3], f = c => { c.moveTo(-10, y); c.bezierCurveTo(w * 0.3, y + s, w * 0.65, y + s, w + 10, y * 0.6); }; line(ctx, q, 8, f); ctx.translate(0, -2); line(ctx, 'rgba(255,240,190,.25)', 1.6, f); ctx.translate(0, 2); }
    for (let i = 0; i < 6; i++) { let x = (i % 2 ? 0.78 : 0.02) * w + r() * w * 0.18, y = h * (0.18 + r() * 0.42); halo(ctx, x, y + 16, 46, a => `rgba(255,236,120,${a})`, 0.6); ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 5; k++) ctx.lineTo(x += r() * 22 - 11, y += 9); ctx.lineJoin = 'miter'; ctx.strokeStyle = '#ffe45c'; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.3; ctx.stroke(); }
  } else if (element === 'staub') {
    const q = ctx.createLinearGradient(0, 0, 0, h); q.addColorStop(0, warm(0.55)); q.addColorStop(1, warm(0)); fill(ctx, q, [[w * 0.56, -5], [w * 0.76, -5], [w * 0.62, h], [w * 0.1, h]]);
    for (let i = 0; i < 60; i++) disc(ctx, r() * w, r() * h, 0.6 + r() * 2.2, `rgba(255,242,214,${0.25 + r() * 0.6})`);
    line(ctx, 'rgba(255,255,255,.4)', 1.1, c => { for (let i = 0; i <= 4; i++) { c.moveTo(w, 0); c.lineTo(w - 104 * Math.cos(i * 0.39), 104 * Math.sin(i * 0.39)); } for (const d of [30, 56, 84]) for (let i = 0; i < 4; i++) { const a = i * 0.39; c.moveTo(w - d * Math.cos(a), d * Math.sin(a)); c.quadraticCurveTo(w - d * 0.86 * Math.cos(a + 0.2), d * 0.86 * Math.sin(a + 0.2), w - d * Math.cos(a + 0.39), d * Math.sin(a + 0.39)); } });
    for (const x of [0.07, 0.17, 0.9]) for (let i = 0; i < 26; i++) line(ctx, tone(58 + r() * 24, 0.5, 0.7), 1.1, c => { const a = r() * TAU, d = 9 + r() * 12; c.moveTo(w * x, h * 0.9); c.quadraticCurveTo(w * x + Math.cos(a) * d, h * 0.9 + Math.sin(a) * d * 0.4, w * x + Math.cos(a + 0.8) * d, h * 0.9 + Math.sin(a + 0.8) * d * 0.7); });
  } else {
    for (let x = -6; x < w; x += 17) { const l = 24 + r() * 62 * (0.45 + Math.abs(x / w - 0.5) * 1.5); const q = ctx.createLinearGradient(0, 0, 0, l); q.addColorStop(0, 'rgba(236,252,255,.95)'); q.addColorStop(1, 'rgba(140,214,240,.7)'); fill(ctx, q, [[x, 0], [x + 20, 0], [x + 11, l]]); fill(ctx, 'rgba(255,255,255,.8)', [[x + 5, 0], [x + 8, 0], [x + 10, l * 0.7]]); }
    const farn = (x, y, a, l) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); line(ctx, 'rgba(240,253,255,.75)', 1.8, c => { c.moveTo(0, 0); c.lineTo(l, 0); for (let u = l * 0.14; u < l; u += l * 0.12) for (const s of [-1, 1]) { c.moveTo(u, 0); c.lineTo(u + (l - u) * 0.34, s * (l - u) * 0.34); } }); ctx.restore(); };
    for (let i = 0; i < 5; i++) { farn(0, h * 0.9, -1.5 + i * 0.32, 48 + r() * 60); farn(w, h * 0.9, -1.64 - i * 0.32, 48 + r() * 60); }
    for (let i = 0; i < 40; i++) disc(ctx, r() * w, r() * h, 0.8 + r() * 2.6, `rgba(255,255,255,${0.4 + r() * 0.5})`);
  }

  // --- Vordergrund und Randabdunklung ---
  soft(0.12, c => {
    const v = c.createRadialGradient(w / 2, h * 0.5, w * 0.34, w / 2, h * 0.5, w * 0.8); v.addColorStop(0, 'rgba(12,6,26,0)'); v.addColorStop(1, 'rgba(12,6,26,.72)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
    disc(c, 0, h, 62, 'rgba(12,6,26,.6)', 34); disc(c, w, h, 74, 'rgba(12,6,26,.6)', 30);
  });
  ctx.restore();
}
