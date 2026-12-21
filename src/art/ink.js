// Zeichenwerkzeug für Kramlinge: Formen sind Punktlisten, `P` malt sie mit Kontur, Licht und Schatten.
// Licht kommt immer von links oben. Zeichenfeld 100x100, Boden bei y = 90.
const TAU = Math.PI * 2;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Elementfarben [Haut, Zweitton, Gegenfarbe]
export const ELEMENT_INK = {
  glut: [[14, 82, 56], [358, 68, 42], [196, 72, 56]], tropf: [[208, 74, 57], [226, 60, 44], [28, 92, 60]],
  moos: [[98, 46, 47], [128, 38, 33], [332, 66, 62]], knister: [[45, 94, 56], [26, 82, 50], [264, 58, 58]],
  staub: [[278, 24, 60], [262, 26, 43], [44, 86, 61]], reif: [[191, 60, 71], [208, 52, 53], [350, 72, 62]],
};

// Zustand der laufenden Zeichnung (Canvas ist synchron, darum genügt Modulzustand)
export let g, c, rnd;
export function begin(ctx, card) {
  g = ctx; rnd = rng(card.art.seed);
  const dh = rnd() * 14 - 7;
  const [a, b, x] = ELEMENT_INK[card.element].map(([h, s, l]) => [h + dh, s, l]);
  c = { a, b, x };
  g.lineJoin = g.lineCap = 'round';
}

// --- Farben ---
export const css = ([h, s, l, a = 1], dl = 0) => `hsla(${h},${s}%,${Math.max(0, Math.min(100, l + dl))}%,${a})`;
const toward = (h, t, k) => h + ((((t - h) % 360) + 540) % 360 - 180) * k;
export const dark = ([h, s, l, a], k = 0.62) => [toward(h, 262, 0.14), Math.min(100, s * 1.08 + 4), l * k, a];
export const light = ([h, s, l, a], k = 0.5) => [toward(h, 52, 0.12), s, l + (100 - l) * k, a];
export const ink = ([h, s]) => [toward(h, 262, 0.25), Math.min(55, s * 0.6 + 12), 11];

// --- Formen (Punktlisten) ---
const pairs = f => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
function spline(p, closed) {
  const n = p.length, o = [], at = i => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 9; k++) {
      const t = k / 9, t2 = t * t, t3 = t2 * t;
      o.push([0, 1].map(j => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t3)));
    }
  }
  if (!closed) o.push(p[n - 1]);
  return o;
}
export const B = (...f) => spline(pairs(f), true); // weiche geschlossene Form
export const Q = (...f) => pairs(f); // Vieleck
export function E(x, y, rx, ry = rx, rot = 0) {
  const o = [], n = Math.max(14, Math.min(48, Math.ceil(Math.max(rx, ry) * 3))), co = Math.cos(rot), si = Math.sin(rot);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, u = Math.cos(a) * rx, v = Math.sin(a) * ry; o.push([x + u * co - v * si, y + u * si + v * co]); }
  return o;
}
/** Abgerundetes Rechteck um den Mittelpunkt (x, y) */
export function K(x, y, w, h, r = 2, rot = 0) {
  const o = [], co = Math.cos(rot), si = Math.sin(rot);
  r = Math.min(r, w / 2, h / 2);
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 5; k++) {
    const a = (a0 + k / 5) * Math.PI / 2, u = sx * (w / 2 - r) + Math.cos(a) * r, v = sy * (h / 2 - r) + Math.sin(a) * r;
    o.push([x + u * co - v * si, y + u * si + v * co]);
  }
  return o;
}
/** Schlauch entlang einer Kurve, Breite läuft von w0 nach w1 */
export function T(w0, w1, ...f) {
  const m = spline(pairs(f), false), n = m.length - 1, l = [], r = [];
  m.forEach(([x, y], i) => {
    const [ax, ay] = m[Math.max(0, i - 1)], [bx, by] = m[Math.min(n, i + 1)], a = Math.atan2(by - ay, bx - ax), w = (w0 + (w1 - w0) * i / n) / 2;
    l.push([x + Math.sin(a) * w, y - Math.cos(a) * w]); r.unshift([x - Math.sin(a) * w, y + Math.cos(a) * w]);
    if (i === n || i === 0) for (let k = 1; k < 6; k++) { // runde Enden
      const b = a + (i ? -1 : 1) * Math.PI / 2 + k * Math.PI / 6, q = [x + Math.cos(b) * w, y + Math.sin(b) * w];
      if (i) l.push(q); else r.push(q);
    }
  });
  return [...l, ...r];
}
const area = s => s.reduce((a, [x, y], i) => { const [u, v] = s[(i + 1) % s.length]; return a + x * v - u * y; }, 0);
/** Zottelkante: jede Form bekommt Büschel der Länge len */
export function F(s, len = 3, step = 3) {
  const o = [], sg = area(s) > 0 ? 1 : -1;
  let run = 0;
  s.forEach(([x, y], i) => {
    const [u, v] = s[(i + 1) % s.length], d = Math.hypot(u - x, v - y);
    run += d;
    if (run < step || !d) return;
    run = 0;
    const nx = (v - y) / d * sg, ny = -(u - x) / d * sg, k = len * (0.5 + rnd() * 0.8);
    o.push([x, y], [x + nx * k + (u - x) / d * step * 0.75, y + ny * k + (v - y) / d * step * 0.75 + k * 0.25]);
  });
  return o;
}
/** Biss mit Radius r um (x, y), der auf der Kante der Form liegt */
export function bite(s, x, y, r) {
  const inside = s.map(([u, v]) => Math.hypot(u - x, v - y) < r), i0 = inside.findIndex((v, i) => v && !inside.at(i - 1));
  if (i0 < 0) return s;
  const p = [...s.slice(i0), ...s.slice(0, i0)], n = p.findIndex(([u, v]) => Math.hypot(u - x, v - y) >= r);
  const [cx, cy] = [0, 1].map(j => s.reduce((a, q) => a + q[j], 0) / s.length), ang = ([u, v]) => Math.atan2(v - y, u - x), rel = a => ((a % TAU) + TAU) % TAU;
  const a0 = ang(p.at(-1)), d = rel(ang(p[n]) - a0), sweep = rel(ang([cx, cy]) - a0) < d ? d : d - TAU, o = [];
  for (let k = 0; k <= 14; k++) { const a = a0 + sweep * k / 14, q = r * (1 - 0.14 * Math.abs(Math.sin(k * Math.PI * 3 / 14))); o.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
  return [...o, ...p.slice(n)];
}
export const flip = (s, cx = 50) => s.map(([x, y]) => [2 * cx - x, y]);
export const move = (s, dx, dy, k = 1, rot = 0) => { const co = Math.cos(rot) * k, si = Math.sin(rot) * k; return s.map(([x, y]) => [x * co - y * si + dx, x * si + y * co + dy]); };
export function star(x, y, r, n = 5, k = 0.45, rot = 0) {
  const o = [];
  for (let i = 0; i < n * 2; i++) { const a = rot - Math.PI / 2 + i * Math.PI / n, d = i % 2 ? r * k : r; o.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); }
  return o;
}

function toPath(shape) { // eine Form oder mehrere, die verschmelzen
  const p = new Path2D(), list = typeof shape[0][0] === 'number' ? [shape] : shape;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of list) {
    (area(s) < 0 ? [...s].reverse() : s).forEach(([x, y], i) => {
      if (i) p.lineTo(x, y); else p.moveTo(x, y);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    });
    p.closePath();
  }
  return [p, x0, y0, x1 - x0, y1 - y0];
}

// --- Oberflächen, gezeichnet innerhalb der Form ---
const TEX = {
  fell(x, y, w, h, col) {
    for (let i = 0, n = w * h / 14; i < n; i++) {
      const u = x + rnd() * w, v = y + rnd() * h, k = 1.6 + rnd() * 2.4;
      W(i % 3 ? [...dark(col, 0.7).slice(0, 3), 0.55] : [...light(col, 0.45).slice(0, 3), 0.7], 0.5, u, v, u + (u - x - w / 2) / w * 2, v + k * 0.6, u + (u - x - w / 2) / w * 4, v + k);
    }
  },
  strick(x, y, w, h, col) {
    const d = [...dark(col, 0.72).slice(0, 3), 0.7];
    for (let v = y; v < y + h + 3; v += 2.7) for (let u = x; u < x + w + 3; u += 3) line(d, 0.55, [[u, v], [u + 1.5, v + 1.7], [u + 3, v]]);
  },
  holz(x, y, w, h, col) {
    const d = [...dark(col, 0.74).slice(0, 3), 0.65], up = h > w;
    for (let i = 0, n = (up ? w : h) / 2.6; i < n; i++) {
      const o = (i + 0.3 + rnd() * 0.5) * 2.6, b = () => rnd() * 1.8 - 0.9;
      if (up) W(d, 0.5, x + o, y, x + o + b(), y + h * 0.35, x + o + b(), y + h * 0.7, x + o, y + h);
      else W(d, 0.5, x, y + o, x + w * 0.35, y + o + b(), x + w * 0.7, y + o + b(), x + w, y + o);
    }
  },
  metall(x, y, w, h) {
    for (const [o, b, a] of [[0.1, 0.09, 0.5], [0.24, 0.04, 0.35], [0.7, 0.13, 0.14]]) D([210, 40, 98, a], Q(x + w * o, y, x + w * (o + b), y, x + w * (o + b), y + h, x + w * o, y + h));
  },
  rost(x, y, w, h) {
    for (let i = 0; i < 7; i++) D([18 + rnd() * 12, 62, 34, 0.42], E(x + rnd() * w, y + h * (0.45 + rnd() * 0.6), 1 + rnd() * w * 0.09, 0.8 + rnd() * h * 0.05, rnd()));
  },
  stein(x, y, w, h, col) {
    for (let i = 0, n = w * h / 26; i < n; i++) D([...(i % 2 ? dark(col, 0.7) : light(col, 0.4)).slice(0, 3), 0.6], E(x + rnd() * w, y + rnd() * h, 0.3 + rnd() * 0.7));
  },
  krume(x, y, w, h, col) {
    for (let i = 0, n = w * h / 17; i < n; i++) D([...(i % 3 ? dark(col, 0.66) : light(col, 0.5)).slice(0, 3), 0.6], E(x + rnd() * w, y + rnd() * h, 0.4 + rnd() * 0.9, 0.3 + rnd() * 0.6, rnd() * 3));
  },
  ziegel(x, y, w, h, col) {
    const d = dark(col, 0.45);
    for (let v = y + 5, k = 0; v < y + h + 6; v += 6, k++) {
      line(d, 0.9, [[x, v], [x + w, v]]);
      for (let u = x + (k % 2 ? 3 : 8); u < x + w; u += 10.5) line(d, 0.9, [[u, v - 6], [u, v]]);
      D([...light(col, 0.4).slice(0, 3), 0.35], K(x + rnd() * w, v - 3, 9, 4.6, 0.5));
    }
  },
  schuppen(x, y, w, h, col) {
    const d = [...dark(col, 0.7).slice(0, 3), 0.75];
    for (let v = y, k = 0; v < y + h; v += 3.4, k++) for (let u = x + (k % 2 ? 0 : 2.4); u < x + w + 3; u += 4.8) W(d, 0.55, u - 2.4, v, u, v + 2.7, u + 2.4, v);
  },
  streif(x, y, w, h, col) { for (let v = y + 4; v < y + h; v += 9) D(dark(col, 0.78), K(x + w / 2, v, w + 4, 4, 0)); },
  punkt(x, y, w, h, col) { for (let i = 0; i < 9; i++) D([...dark(col, 0.78).slice(0, 3), 0.75], E(x + rnd() * w, y + rnd() * h, 1 + rnd() * 2.2)); },
  eis(x, y, w, h) {
    D([190, 70, 97, 0.5], Q(x + w * 0.15, y, x + w * 0.38, y, x + w * 0.12, y + h, x - w * 0.1, y + h));
    D([190, 70, 97, 0.3], Q(x + w * 0.62, y, x + w * 0.7, y, x + w * 0.45, y + h, x + w * 0.37, y + h));
    for (let i = 0; i < 5; i++) D([190, 60, 98, 0.65], E(x + rnd() * w, y + rnd() * h, 0.4 + rnd() * 0.8));
  },
  naht(x, y, w, h, col) { g.setLineDash([2, 1.6]); W(light(col, 0.6), 0.7, x + 3, y + h * 0.5, x + w / 2, y + h * 0.54, x + w - 3, y + h * 0.5); g.setLineDash([]); },
};

/** Malt eine Form mit Kontur. o: line = Konturbreite, tex = Oberfläche, gloss = Glanzpunkt, on = wirft Schatten auf diese Form */
export function P(shape, col, { line: lw = 1.4, tex, gloss, on } = {}) {
  const [p, x, y, w, h] = toPath(shape), k = Math.max(0.22, Math.min(1, Math.min(w, h) / 32));
  if (on) { g.save(); g.clip(toPath(on)[0]); g.translate(1.6, 2.8); g.fillStyle = 'rgba(20,8,40,.3)'; g.fill(p); g.restore(); }
  if (lw) {
    g.lineJoin = g.lineCap = 'round'; g.strokeStyle = css(ink(col)); g.lineWidth = lw * 2; g.stroke(p);
    g.translate(0.3, 0.45); g.stroke(p); g.translate(-0.3, -0.45);
  }
  const at = (d, fill) => { g.translate(-d * k, -d * 1.1 * k); g.fillStyle = fill; g.fill(p); g.translate(d * k, d * 1.1 * k); };
  g.save(); g.clip(p);
  at(0, css(light(col, 0.62)));
  g.translate(1.2 * k, 1.4 * k); g.clip(p); g.translate(-1.2 * k, -1.4 * k);
  at(0, css(dark(light(col, 0.12), 0.88))); // Streiflicht vom Boden
  at(1, css(dark(col)));
  const f = g.createRadialGradient(x + w * 0.34, y + h * 0.24, 0, x + w * 0.42, y + h * 0.4, Math.max(w, h) * 0.85);
  f.addColorStop(0, css(light(col, 0.26))); f.addColorStop(0.5, css(col)); f.addColorStop(1, css(dark(col, 0.8)));
  at(3.6, f);
  if (tex) TEX[tex](x, y, w, h, col);
  if (gloss) { D([50, 30, 100, 0.8], E(x + w * 0.27, y + h * 0.2, w * 0.1, h * 0.055, -0.6)); D([50, 30, 100, 0.7], E(x + w * 0.16, y + h * 0.34, w * 0.03, h * 0.035)); }
  g.restore();
  return shape;
}
/** Flache Detailfläche ohne Kontur; clip = nur innerhalb dieser Form */
export function D(col, shape, clip) {
  if (clip) { g.save(); g.clip(toPath(clip)[0]); }
  g.fillStyle = css(col); g.fill(toPath(shape)[0]);
  if (clip) g.restore();
}
function line(col, w, pts) {
  g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y));
  g.strokeStyle = css(col); g.lineWidth = w; g.stroke();
}
export function W(col, w, ...f) { line(col, w, f.length > 4 ? spline(pairs(f), false) : pairs(f)); }
/** Draht oder Kabel mit Kontur */
export function wire(col, w, ...f) { W(ink(col), w + 2.4, ...f); W(col, w, ...f); g.translate(-w * 0.18, -w * 0.2); W(light(col, 0.55), w * 0.28, ...f); g.translate(w * 0.18, w * 0.2); }
export function glow(x, y, r, col, a = 0.8) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, css([col[0], col[1], col[2], a])); f.addColorStop(0.45, css([col[0], col[1], col[2], a * 0.35])); f.addColorStop(1, css([col[0], col[1], col[2], 0]));
  g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
}
/** Durchsichtiges Glas über schon Gemaltem */
export function glass(shape, col = [195, 60, 85], a = 0.28) {
  const [p, x, y, w, h] = toPath(shape);
  g.save(); g.clip(p); g.fillStyle = css([...col.slice(0, 3), a]); g.fill(p);
  D([200, 60, 99, 0.65], T(w * 0.07, w * 0.03, x + w * 0.2, y + h * 0.55, x + w * 0.14, y + h * 0.36, x + w * 0.26, y + h * 0.14));
  D([200, 60, 99, 0.35], T(w * 0.03, w * 0.03, x + w * 0.86, y + h * 0.5, x + w * 0.87, y + h * 0.65, x + w * 0.78, y + h * 0.84));
  g.restore();
  g.strokeStyle = css(ink(col)); g.lineWidth = 1.5; g.stroke(p);
}

// --- Gesicht ---
const MOOD = {
  wach: {}, froh: { low: 0.22 }, frech: { lid: 0.34, tilt: 0.34 }, boese: { lid: 0.42, tilt: 0.62 }, muede: { lid: 0.52, tilt: -0.12 },
  traurig: { lid: 0.24, tilt: -0.5 }, irre: { r2: 0.68 }, stolz: { lid: 0.46, low: 0.12 }, skeptisch: { lid: 0.5, tilt: 0.1, lid2: 0.08 },
};
/** Ein Auge. o: iris, skin (Lidfarbe), pupil 'rund'|'schlitz'|'quer'|'stern', lid 0..1, tilt, low, white */
export function eye(x, y, r, [lx, ly] = [0, 0], o = {}, side = 0) {
  const { iris = c.x, skin = c.a, pupil = 'rund', lid = 0, tilt = 0, low = 0, white = [48, 40, 97], shine } = o;
  const ball = E(x, y, r, r * 1.08), dk = ink(iris);
  if (shine) glow(x, y, r * 2, shine, 0.55);
  D(ink(skin), E(x + 0.15, y + 0.2, r + 1.1, r * 1.08 + 1.1));
  D(white, ball);
  g.save(); g.clip(toPath(ball)[0]);
  D([255, 35, 60, 0.35], E(x, y - r * 1.25, r * 1.3, r * 0.85));
  const u = x + lx * r * 0.4, v = y + ly * r * 0.4, q = r * 0.68;
  D(dk, E(u, v, q + r * 0.08)); D(dark(iris, 0.75), E(u, v, q)); D(iris, E(u, v + q * 0.18, q * 0.86, q * 0.8)); D(light(iris, 0.55), E(u, v + q * 0.52, q * 0.5, q * 0.32));
  if (pupil === 'schlitz') D(dk, E(u, v, q * 0.22, q * 0.82)); else if (pupil === 'quer') D(dk, K(u, v, q * 1.3, q * 0.45, 1)); else if (pupil === 'stern') D(dk, star(u, v, q * 0.8)); else D(dk, E(u, v, q * 0.52));
  D([0, 0, 100], E(u - q * 0.36, v - q * 0.42, q * 0.32)); D([0, 0, 100, 0.85], E(u + q * 0.38, v + q * 0.34, q * 0.14));
  const t = tilt * r * side;
  if (lid) {
    const b = y - r * 1.1 + r * 2.2 * lid;
    D(skin, Q(x - r - 2, y - r * 2, x + r + 2, y - r * 2, x + r + 2, b - t * 1.0, x - r - 2, b + t));
    W(light(skin, 0.35), r * 0.12, x - r, b + t - r * 0.36, x + r, b - t - r * 0.36);
    W(ink(skin), Math.max(0.9, r * 0.17), x - r - 2, b + t, x + r + 2, b - t);
  }
  if (low) { D(skin, E(x, y + r * (2.1 - low * 2), r * 1.6, r)); W(ink(skin), r * 0.13, x - r, y + r * 1.2 - low * r * 1.3, x, y + r * 1.1 - low * r * 2, x + r, y + r * 1.2 - low * r * 1.3); }
  g.restore();
}
/** Augenpaar um (x, y); gap = halber Abstand */
export function eyes(x, y, r, gap, mood = 'wach', look = [0, 0.1], o = {}) {
  const m = { ...MOOD[mood], ...o };
  eye(x - gap, y, r, look, m, -1);
  eye(x + gap, y + (o.dy ?? 0), r * (m.r2 ?? 1), look, { ...m, lid: m.lid2 ?? m.lid }, 1);
  if (o.brow) for (const s of [-1, 1]) {
    const bx = x + s * gap, by = y - r * 1.45, t = (m.tilt ?? 0) * r * 0.9 * s;
    P(T(r * 0.5, r * 0.3, bx - s * r * 0.9, by + (m.tilt ?? 0) * r * 0.9, bx, by - r * 0.2, bx + s * r * 0.9, by - Math.abs(t) * 0.8 + (m.tilt < 0 ? r * 0.7 : 0)), o.brow, { line: 0.7 });
  }
}
export const blush = (x, y, gap, r = 2.6) => { for (const s of [-1, 1]) D([352, 90, 62, 0.42], E(x + s * gap, y, r, r * 0.62)); };
const GUM = [345, 62, 20], TONG = [352, 82, 66], TOOTH = [46, 60, 96];
/** Mund, Breite w. kinds: laecheln, schief, grinsen, offen, bruell, o, schmoll, zick, zunge, fang, flach */
export function mouth(x, y, w, kind = 'laecheln', col = ink(c.a)) {
  const h = w / 2, lw = Math.max(0.9, w * 0.085);
  const hole = (s, inner) => { D(col, F0(s, lw)); D(GUM, s); g.save(); g.clip(toPath(s)[0]); inner(); g.restore(); };
  if (kind === 'laecheln' || kind === 'fang' || kind === 'zunge') {
    if (kind === 'zunge') P(B(x + h * 0.05, y + h * 0.35, x + h * 0.75, y + h * 0.25, x + h * 0.8, y + h * 0.95, x + h * 0.4, y + h * 1.25, x + h * 0.08, y + h * 0.95), TONG, { line: 0.8 });
    if (kind === 'fang') for (const s of [-0.5, 0.42]) P(Q(x + s * h - h * 0.2, y + h * 0.3, x + s * h + h * 0.2, y + h * 0.3, x + s * h, y + h * 0.95), TOOTH, { line: 0.6 });
    W(col, lw, x - h, y - h * 0.08, x - h * 0.5, y + h * 0.36, x, y + h * 0.5, x + h * 0.5, y + h * 0.36, x + h, y - h * 0.08);
  } else if (kind === 'schief') {
    W(col, lw, x - h, y + h * 0.3, x - h * 0.2, y + h * 0.38, x + h * 0.5, y + h * 0.1, x + h, y - h * 0.4); W(col, lw * 0.7, x + h * 0.85, y - h * 0.6, x + h * 1.1, y - h * 0.3);
  } else if (kind === 'grinsen') {
    const s = B(x - h, y - h * 0.25, x, y + h * 0.05, x + h, y - h * 0.25, x + h * 0.72, y + h * 0.5, x, y + h * 0.78, x - h * 0.72, y + h * 0.5);
    hole(s, () => { D(TOOTH, K(x, y + h * 0.2, w * 1.1, w * 0.62, 0)); for (let i = -2; i <= 2; i++) W([30, 30, 45], w * 0.03, x + i * w * 0.18, y - h * 0.3, x + i * w * 0.165, y + h); W([30, 30, 45], w * 0.03, x - h, y + h * 0.22, x, y + h * 0.42, x + h, y + h * 0.22); });
  } else if (kind === 'offen' || kind === 'bruell') {
    const big = kind === 'bruell', s = B(x - h, y - h * 0.3, x, y - h * (big ? 0.45 : 0.15), x + h, y - h * 0.3, x + h * 0.8, y + h * 0.7, x, y + h * (big ? 1.35 : 1.05), x - h * 0.8, y + h * 0.7);
    hole(s, () => {
      D(TONG, E(x + h * 0.1, y + h * (big ? 1.2 : 1), h * 0.62, h * 0.5)); D(light(TONG, 0.3), E(x - h * 0.05, y + h * (big ? 0.95 : 0.8), h * 0.3, h * 0.12));
      if (big) for (const i of [-0.72, -0.34, 0.04, 0.42, 0.76]) { D(TOOTH, Q(x + h * (i - 0.19), y - h * 0.6, x + h * (i + 0.19), y - h * 0.6, x + h * i, y + h * (Math.abs(i) > 0.6 ? 0.3 : 0))); D(TOOTH, Q(x + h * (i - 0.17), y + h * 1.4, x + h * (i + 0.13), y + h * 1.4, x + h * i, y + h * 0.86)); }
      else D(TOOTH, K(x, y - h * 0.18, w * 0.62, w * 0.24, w * 0.05));
    });
  } else if (kind === 'o') hole(E(x, y + h * 0.3, h * 0.5, h * 0.62), () => D(TONG, E(x, y + h * 0.95, h * 0.4, h * 0.3)));
  else if (kind === 'schmoll') { W(col, lw, x - h * 0.8, y + h * 0.55, x - h * 0.3, y + h * 0.12, x + h * 0.3, y + h * 0.12, x + h * 0.8, y + h * 0.55); W(col, lw * 0.6, x - h * 0.25, y + h * 0.75, x + h * 0.25, y + h * 0.75); }
  else if (kind === 'zick') line(col, lw, [-1, -0.6, -0.2, 0.2, 0.6, 1].map((i, k) => [x + i * h, y + (k % 2 ? h * 0.4 : 0)]));
  else W(col, lw, x - h * 0.8, y + h * 0.2, x + h * 0.8, y + h * 0.2);
}
const F0 = (s, d) => { // Form um d nach außen
  const [, x, y, w, h] = toPath(s), cx = x + w / 2, cy = y + h / 2;
  return s.map(([u, v]) => [cx + (u - cx) * (1 + 2 * d / w), cy + (v - cy) * (1 + 2 * d / h)]);
};

// --- Gliedmaßen und Beiwerk ---
/** Arm von (x0,y0) über den Ellbogen zur Hand; Finger zeigen in Armrichtung */
export function arm(x0, y0, ex, ey, x1, y1, w = 5, col = c.a, o = {}) {
  const a = Math.atan2(y1 - ey, x1 - ex) + (o.turn ?? 0), r = w * 0.78;
  P(T(w, w * 0.8, x0, y0, ex, ey, x1, y1), col);
  if (o.claw) for (const d of [-0.6, 0, 0.6]) P(Q(...claw(x1, y1, a + d, r, o.claw)), [46, 40, 92], { line: 0.8 });
  P([E(x1, y1, r), ...[-0.75, 0, 0.75].map(d => E(x1 + Math.cos(a + d) * r * 0.95, y1 + Math.sin(a + d) * r * 0.95, r * 0.55, r * 0.42, a + d))], o.hand ?? col);
}
const claw = (x, y, a, r, l) => [x + Math.cos(a - 0.4) * r, y + Math.sin(a - 0.4) * r, x + Math.cos(a) * (r + l), y + Math.sin(a) * (r + l), x + Math.cos(a + 0.4) * r, y + Math.sin(a + 0.4) * r];
/** Fuß mit Sohle auf Höhe y; dir = -1 zeigt nach links */
export function foot(x, y = 90, w = 7, col = c.b, dir = 1) {
  const d = v => x + v * w * dir;
  P(B(d(-0.75), y, d(-0.8), y - w * 0.55, d(-0.1), y - w * 0.85, d(0.75), y - w * 0.55, d(1.05), y - w * 0.12, d(0.8), y), col);
  for (const v of [0.45, 0.75]) W(ink(col), 0.6, d(v), y - w * 0.3, d(v + 0.06), y - w * 0.08);
}
export function leg(x, y0, y1 = 90, w = 5, col = c.a, dir = 1, shoe = c.b) {
  P(T(w, w * 0.8, x, y0, x + dir * 0.8, (y0 + y1) / 2, x, y1 - w * 0.6), col); foot(x + dir * w * 0.2, y1, w * 1.15, shoe, dir);
}
export function flame(x, y, s, lean = 0) {
  glow(x, y - s * 0.6, s * 2.1, [30, 100, 58], 0.65);
  const f = (k, col, o) => P(move(B(0, 0, -7, -2, -8.5, -9, -5, -15, -3.5, -11, -1, -16, 1.5 + lean * 5, -25, 3, -16, 6, -12, 8.5, -7, 6, -1), x + lean * (1 - k), y, s * k / 16), col, o);
  f(1, [12, 94, 54]); f(0.72, [32, 98, 56], { line: 0 }); f(0.42, [50, 100, 72], { line: 0 });
}
export function crown(x, y, s, rot = 0, col = [45, 92, 55]) {
  const m = p => move(p, x, y, s / 14, rot);
  P(m(Q(-13, 0, -16, -14, -8, -7, 0, -18, 8, -7, 16, -14, 13, 0)), col);
  P(m(K(0, 0.5, 27, 5, 2)), col, { line: 1 });
  for (const [u, v] of [[-16, -14.5], [0, -18.5], [16, -14.5]]) P(m(E(u, v, 2.4)), light(col, 0.35), { line: 0.8 });
  [[340, 80, 58], [195, 85, 58], [130, 60, 50]].forEach((q, i) => P(m(E(-8 + i * 8, 0.4, 2)), q, { line: 0.6, gloss: 1 }));
}
export function leaf(x, y, l, rot, col = [98, 55, 43], w = 0.32) {
  P(move(B(0, 0, l * 0.3, -l * w, l * 0.7, -l * w * 0.75, l, 0, l * 0.65, l * w * 0.8, l * 0.28, l * w * 0.8), x, y, 1, rot), col, { line: 1 });
  const e = move([[l * 0.05, 0], [l * 0.8, 0]], x, y, 1, rot); W(dark(col, 0.6), 0.6, ...e.flat());
}
export function feather(x, y, l, rot, col, w = 0.17) {
  P(move(B(0, 0, l * 0.25, -l * w, l * 0.75, -l * w, l, 0, l * 0.7, l * w, l * 0.25, l * w * 0.8), x, y, 1, rot), col, { line: 1 });
  W([...dark(col, 0.6).slice(0, 3), 0.7], 0.6, ...move([[0, 0], [l * 0.88, 0]], x, y, 1, rot).flat());
}
/** Hautflügel: Ansatz (x, y), Spannweite s, dir = -1 links */
export function wing(x, y, s, dir = 1, col = c.b, skin = c.x) {
  const m = p => move(p.map(([u, v]) => [u * dir, v]), x, y, s / 40);
  P(m(Q(0, 0, 8, -20, 22, -32, 40, -36, 37, -24, 42, -12, 33, -10, 32, 1, 23, -2, 18, 8, 11, 3, 2, 9)), skin);
  for (const [u, v] of [[42, -12], [32, 1], [18, 8]]) W(dark(skin, 0.6), 1, ...m([[21, -31], [(u + 22) / 2 + 1, (v - 31) / 2], [u, v]]).flat());
  P(m(T(5, 2, 0, 3, 8, -20, 22, -32, 41, -37)), col);
  P(m(Q(19, -31, 21, -40, 25, -33)), [46, 40, 90], { line: 0.8 });
}
export function shell(x, y, r, col, turns = 2.6) {
  P(E(x, y, r, r * 0.95), col);
  const p = []; for (let a = 0; a < turns * TAU; a += 0.35) { const d = r * 0.86 * (1 - a / (turns * TAU)); p.push(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.95); }
  W(dark(col, 0.5), 1.1, ...p);
}
export const horn = (x, y, l, dir, col = [42, 45, 84]) => { P(T(l * 0.42, 0.6, x, y, x + dir * l * 0.35, y - l * 0.35, x + dir * l * 0.4, y - l), col); };
export const spark = (x, y, r, col = [50, 100, 78]) => { glow(x, y, r * 1.8, col, 0.6); D([col[0], col[1], 95], star(x, y, r, 4, 0.22)); };
export function bolt(x, y, s, rot = 0, col = [50, 100, 62]) { P(move(Q(2, -10, -6, 1.5, -0.5, 1.5, -2.5, 10, 6.5, -2.5, 1, -2.5), x, y, s / 10, rot), col, { line: 1 }); }
export function drop(x, y, r, col = [204, 85, 66]) { P(B(x, y - r * 1.7, x + r * 0.55, y - r * 0.6, x + r * 0.85, y + r * 0.3, x, y + r, x - r * 0.85, y + r * 0.3, x - r * 0.55, y - r * 0.6), col, { line: 0.9, gloss: 1 }); }
export function bubble(x, y, r) { D([200, 80, 92, 0.35], E(x, y, r)); g.strokeStyle = css([205, 60, 30, 0.8]); g.lineWidth = 0.8; g.stroke(toPath(E(x, y, r))[0]); D([0, 0, 100, 0.95], E(x - r * 0.35, y - r * 0.38, r * 0.24, r * 0.17, -0.6)); }
export function shadow(x = 50, y = 90, rx = 30, a = 0.4) {
  g.save(); g.translate(x, y); g.scale(1, 0.17);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, rx); f.addColorStop(0, `rgba(14,6,28,${a})`); f.addColorStop(0.65, `rgba(14,6,28,${a * 0.7})`); f.addColorStop(1, 'rgba(14,6,28,0)');
  g.fillStyle = f; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
}
/** Schrift auf einem Gegenstand */
export function label(str, x, y, size, col, rot = 0, font = '"Trebuchet MS", sans-serif') {
  g.save(); g.translate(x, y); g.rotate(rot); g.font = `bold ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css(col); g.fillText(str, 0, 0); g.restore();
}
