// Modellierwerkzeug: Kramlinge aus Grundkörpern, weichen Verschmelzungen (blob), Fell und Blättern.
// Reine Rechnung ohne DOM und ohne WebGL. Maße: Boden y = 0, x etwa -1..1, Höhe etwa 2, +z zeigt zur Kamera.
import { Matrix4, Matrix3, Euler, Quaternion, Vector3, Shape, Path, ExtrudeGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
export const STRIDE = 16; // Lage 3, Normale 3, Farbe 3, [Rauheit, Metall|Deckkraft, Muster, Glühen], Musterkoordinate 3
export const PATTERN = {
  plain: 0, wood: 1, metal: 2, chipped: 3, cloth: 4, stone: 5, paper: 6, ice: 7, skin: 8, crumb: 9, wax: 10, eye: 11, fur: 12,
  knit: 13, dirt: 14, brick: 15, glass: 16, rust: 17, scale: 18, slit: 19,
};

export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// ---------- Material: Farbe (sRGB-Hex) + Muster ----------
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const rgb = (hex) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
export const M = (hex, pattern = 'plain', rough = 0.6, metal = 0, glow = 0) => ({ c: rgb(hex), pat: PATTERN[pattern], rough, metal, glow });
/** Durchsichtig: Deckkraft bei senkrechtem Blick */
export const G = (hex, alpha = 0.16, rough = 0.06, glow = 0) => ({ c: rgb(hex), pat: PATTERN.glass, rough, metal: alpha, glow, glass: true });
export const dye = (m, hex) => ({ ...m, c: rgb(hex) });

// ---------- Netzspeicher ----------
class Mesh {
  constructor() { this.v = new Float32Array(STRIDE * 60000); this.i = new Uint32Array(180000); this.n = this.k = 0; }
  room(verts, idx) {
    if ((this.n + verts) * STRIDE > this.v.length) { const v = new Float32Array(Math.max(this.v.length * 2, (this.n + verts) * STRIDE)); v.set(this.v); this.v = v; }
    if (this.k + idx > this.i.length) { const i = new Uint32Array(Math.max(this.i.length * 2, this.k + idx)); i.set(this.i); this.i = i; }
  }
}
const solid = new Mesh(), glass = new Mesh();
let T = new Matrix4(), N3 = new Matrix3(), fx, labels, light, seedPart, pupils, hair;
export let rnd = rng(1);
export const vary = (a, b) => a + rnd() * (b - a);

/** Baut ein Modell und liefert die Netze (gültig bis zum nächsten Aufruf) */
export function model(make, seed) {
  solid.n = solid.k = glass.n = glass.k = 0; fx = []; labels = []; light = null; seedPart = 0; pupils = []; hair = []; T = new Matrix4(); rnd = rng(seed);
  make(); trim();
  return { solid, glass, fx, labels, light };
}

/** Stutzt Haare und Blätter, die ein Auge verdecken würden */
function trim() {
  for (const [start, count, size] of hair) for (let b = start; b < start + count; b += size) for (const e of pupils) {
    let hit = false;
    for (let j = 0; j < size && !hit; j++) { const k = (b + j) * STRIDE; hit = (solid.v[k] - e.x) ** 2 + (solid.v[k + 1] - e.y) ** 2 < e.r && solid.v[k + 2] > e.z; }
    if (hit) { for (let j = 1, o = b * STRIDE; j < size; j++) solid.v.copyWithin((b + j) * STRIDE, o, o + 3); break; }
  }
}
const V = (a) => new Vector3(...a);
const mat4 = (p, r = [0, 0, 0], s = [1, 1, 1]) => new Matrix4().compose(V(p), new Quaternion().setFromEuler(new Euler(...r)), V(typeof s === 'number' ? [s, s, s] : s));
/** Gruppe: verschiebt, dreht, skaliert alles, was f baut */
export function at(p, r, s, f) { const old = T; T = T.clone().multiply(mat4(p, r, s)); f(); T = old; }
export const both = (f) => { f(-1); f(1); };
export const times = (n, f) => { for (let i = 0; i < n; i++) f(i, n > 1 ? i / (n - 1) : 0); };

function emit(m, P, N, I, L, X, shade) {
  const b = m.glass ? glass : solid, count = P.length / 3, full = X ? T.clone().multiply(X) : T, e = full.elements, q = N3.getNormalMatrix(full).elements;
  b.room(count, I.length);
  const v = b.v, o = seedPart++ * 0.37;
  for (let j = 0, k = b.n * STRIDE; j < count; j++, k += STRIDE) {
    const x = P[j * 3], y = P[j * 3 + 1], z = P[j * 3 + 2], a = N[j * 3], c = N[j * 3 + 1], d = N[j * 3 + 2];
    v[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; v[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; v[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const nx = q[0] * a + q[3] * c + q[6] * d, ny = q[1] * a + q[4] * c + q[7] * d, nz = q[2] * a + q[5] * c + q[8] * d, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    v[k + 3] = nx * l; v[k + 4] = ny * l; v[k + 5] = nz * l;
    const s = shade ? shade[j] : 1;
    v[k + 6] = m.c[0] * s; v[k + 7] = m.c[1] * s; v[k + 8] = m.c[2] * s;
    v[k + 9] = m.rough; v[k + 10] = m.metal; v[k + 11] = m.pat; v[k + 12] = m.glow;
    const own = m.pat === PATTERN.eye || m.pat === PATTERN.slit;
    v[k + 13] = L[j * 3] + (own ? 0 : o); v[k + 14] = L[j * 3 + 1] + (own ? 0 : o * 1.7); v[k + 15] = L[j * 3 + 2];
  }
  for (let j = 0; j < I.length; j++) b.i[b.k + j] = b.n + I[j];
  b.n += count; b.k += I.length;
}

// ---------- Grundkörper ----------
const unitBall = (() => {
  const P = [], I = [], w = 32, h = 20;
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const a = (i / w) * TAU, b = (j / h) * Math.PI; P.push(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + w + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  return { P, I };
})();
export function ball(m, p, r, rot) {
  const s = typeof r === 'number' ? [r, r, r] : r;
  const L = m.pat === PATTERN.eye || m.pat === PATTERN.slit ? unitBall.P : unitBall.P.map((v, i) => v * s[i % 3]);
  emit(m, unitBall.P, unitBall.P, unitBall.I, L, mat4(p, rot, s));
}
function geometry(m, g, X, long = 1) { // long = Achse der Maserung
  const P = g.attributes.position.array, n = P.length / 3, I = g.index ? g.index.array : Array.from({ length: n }, (_, i) => i);
  let L = P;
  if (long === 0) L = P.map((_, i) => P[i - (i % 3) + [1, 0, 2][i % 3]]); else if (long === 2) L = P.map((_, i) => P[i - (i % 3) + [0, 2, 1][i % 3]]);
  emit(m, P, g.attributes.normal.array, I, L, X);
}
/** Quader um den Mittelpunkt p, Kanten gerundet */
export function box(m, p, s, rot, r = 0.02) { geometry(m, new RoundedBoxGeometry(...s, 2, Math.min(r, Math.min(...s) * 0.49)), mat4(p, rot), m.pat === PATTERN.wood ? s.indexOf(Math.max(...s)) : 1); }

/** Drehkörper um y. profil: [[Radius, Höhe], ...] von unten nach oben; scharfe Knicke bleiben scharf */
export function lathe(m, profile, p = [0, 0, 0], rot, scale, seg = 40) {
  const P = [], N = [], I = [], L = [], dir = [];
  const pts = profile.filter((q, i) => !i || Math.hypot(q[0] - profile[i - 1][0], q[1] - profile[i - 1][1]) > 1e-5);
  for (let i = 0; i < pts.length - 1; i++) { const dr = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dr, dy); dir.push([dy / l, -dr / l]); }
  const join = (i, own) => { const o = dir[i], a = dir[own]; if (!o || o[0] * a[0] + o[1] * a[1] < 0.8) return a; const x = o[0] + a[0], y = o[1] + a[1], l = Math.hypot(x, y); return [x / l, y / l]; };
  let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const n0 = join(i - 1, i), n1 = join(i + 1, i), base = P.length / 3, dl = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    for (const [q, n, y] of [[pts[i], n0, len], [pts[i + 1], n1, len + dl]]) for (let k = 0; k <= seg; k++) {
      const a = (k / seg) * TAU, c = Math.cos(a), s = Math.sin(a);
      P.push(q[0] * c, q[1], q[0] * s); N.push(n[0] * c, n[1], n[0] * s);
      if (m.pat === PATTERN.knit || m.pat === PATTERN.cloth) L.push(a * 0.35, y, 0); else L.push(q[0] * c, q[1], q[0] * s);
    }
    for (let k = 0; k < seg; k++) { const a = base + k, b = a + seg + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    len += dl;
  }
  emit(m, P, N, I, L, mat4(p, rot, scale));
}
/** Zylinder mit gefasten Kanten, p = Mitte der Unterseite */
export function cyl(m, p, r0, r1, h, rot, bevel = 0.015, seg = 40) {
  const b = Math.min(bevel, h * 0.4, Math.max(r0, r1) * 0.4), a = Math.max(0, r0 - b), c = Math.max(0, r1 - b);
  lathe(m, [[0, 0], [a, 0], [r0 - b * 0.3, b * 0.3], [r0, b], [r1, h - b], [r1 - b * 0.3, h - b * 0.3], [c, h], [0, h]], p, rot, undefined, seg);
}
/** Zylinder zwischen zwei Punkten */
export function rod(m, a, b, r0, r1 = r0, seg = 16) {
  const d = V(b).sub(V(a)), h = d.length(), e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()));
  cyl(m, a, r0, r1, h, [e.x, e.y, e.z], 0.008, seg);
}
/** Ring um die y-Achse (vor dem Drehen) */
export function ring(m, p, R, r, rot, arc = TAU) {
  const n = Math.ceil(48 * arc / TAU);
  tube(m, Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * arc) * R, 0, Math.sin((i / n) * arc) * R]), r, { n, s: 12, X: mat4(p, rot), straight: true, open: arc > 6.28 });
}

const catmull = (pts, t) => {
  const f = Math.min(t, 0.99999) * (pts.length - 1), i = Math.floor(f), u = f - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u));
};
export const curve = catmull;
/** Schlauch durch Punkte; r = Zahl, [Anfang, Ende] oder t => Radius. Enden sind rund geschlossen. */
export function tube(m, pts, r, { n = pts.length * 8, s = 14, X, open = false, straight = false } = {}) {
  const R = typeof r === 'function' ? r : Array.isArray(r) ? (t) => r[0] + (r[1] - r[0]) * t : () => r;
  const C = [], P = [], N = [], I = [], L = [];
  for (let i = 0; i <= n; i++) C.push(V(straight ? pts[i] : catmull(pts, i / n)));
  const tan = C.map((_, i) => C[Math.min(n, i + 1)].clone().sub(C[Math.max(0, i - 1)]).normalize());
  let u = Math.abs(tan[0].y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0), len = 0;
  const rows = [];
  if (!open) for (const a of [0.02, 0.5, 0.87]) rows.push([0, a, -Math.sqrt(1 - a * a)]);
  for (let i = 0; i <= n; i++) rows.push([i, 1, 0]);
  if (!open) for (const a of [0.87, 0.5, 0.02]) rows.push([n, a, Math.sqrt(1 - a * a)]);
  const w = new Vector3();
  rows.forEach(([i, k, cap], row) => {
    const t = tan[i], rad = R(i / n);
    u = u.clone().addScaledVector(t, -u.dot(t)).normalize(); w.crossVectors(t, u);
    if (row && rows[row - 1][0] !== i) len += C[i].distanceTo(C[i - 1]);
    for (let j = 0; j <= s; j++) {
      const a = (j / s) * TAU, c = Math.cos(a), d = Math.sin(a), nx = u.x * c + w.x * d, ny = u.y * c + w.y * d, nz = u.z * c + w.z * d;
      P.push(C[i].x + (nx * k + t.x * cap) * rad, C[i].y + (ny * k + t.y * cap) * rad, C[i].z + (nz * k + t.z * cap) * rad);
      N.push(nx * k + t.x * cap, ny * k + t.y * cap, nz * k + t.z * cap);
      L.push(a * Math.max(rad, 0.05), len + cap * rad, 0);
    }
  });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < s; j++) { const a = i * (s + 1) + j, b = a + s + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  emit(m, P, N, I, L, X);
}
/** Umrissform (x, y) mit Dicke in z und gefasten Kanten; holes = Liste von Umrissen */
export function plate(m, outline, depth, p = [0, 0, 0], rot, { bevel = 0.015, holes = [], smooth = false } = {}) {
  const path = (pts, S) => { const q = new S(); if (smooth) { const n = pts.length; q.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2); pts.forEach((a, i) => { const b = pts[(i + 1) % n]; q.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }); } else { q.moveTo(...pts[0]); pts.slice(1).forEach((a) => q.lineTo(...a)); q.closePath(); } return q; };
  const s = path(outline, Shape); s.holes = holes.map((h) => path(h, Path));
  const g = new ExtrudeGeometry(s, { depth: Math.max(0.001, depth - bevel * 2), bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, bevel - depth / 2); geometry(m, g, mat4(p, rot));
}
export const disc = (r, x = 0, y = 0, n = 28, ry = r) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * ry]);
/** Fläche f(u, v) -> [x, y, z]; für Tuch, Flügel, Papier */
export function sheet(m, f, nu = 20, nv = 20, size = [1, 1]) {
  const P = [], N = [], I = [], L = [], w = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); L.push((i / nu) * size[0], (j / nv) * size[1], 0); }
  const g = (i, j, k) => P[(Math.min(nv, Math.max(0, j)) * w + Math.min(nu, Math.max(0, i))) * 3 + k];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = [0, 1, 2].map((k) => g(i + 1, j, k) - g(i - 1, j, k)), b = [0, 1, 2].map((k) => g(i, j + 1, k) - g(i, j - 1, k));
    N.push(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);
  }
  let nz = 0; for (let i = 2; i < N.length; i += 3) nz += N[i] / (Math.hypot(N[i - 2], N[i - 1], N[i]) || 1);
  const back = nz / (N.length / 3) < -0.3; if (back) for (let i = 0; i < N.length; i++) N[i] = -N[i]; // Vorderseite zur Kamera, sonst verschattet sich das Tuch selbst
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + w; if (back) I.push(a, b, a + 1, b, b + 1, a + 1); else I.push(a, a + 1, b, b, a + 1, b + 1); }
  emit(m, P, N, I, L);
}

// ---------- Weich verschmolzene Körper ----------
// Teil: [x,y,z,r] Kugel · [x,y,z,rx,ry,rz] Ellipsoid · [x,y,z,r, x2,y2,z2,r2] Glied
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z); // deutlich schneller als Math.hypot
function sdf(q, x, y, z) {
  if (q.length === 4) return len3(x - q[0], y - q[1], z - q[2]) - q[3];
  if (q.length === 6) {
    const a = (x - q[0]) / q[3], b = (y - q[1]) / q[4], c = (z - q[2]) / q[5], k0 = len3(a, b, c), k1 = len3(a / q[3], b / q[4], c / q[5]);
    return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(q[3], q[4], q[5]);
  }
  const bx = q[4] - q[0], by = q[5] - q[1], bz = q[6] - q[2], px = x - q[0], py = y - q[1], pz = z - q[2];
  const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return len3(px - bx * h, py - by * h, pz - bz * h) - (q[3] + (q[7] - q[3]) * h);
}
/** Verschmilzt Teile zu einer glatten Haut (Surface Nets). Liefert das Netz für fur() und scatter(). */
export function blob(m, parts, { k = 0.12, res = 44, cut = [], lump = 0, hidden = false } = {}) {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const q of parts) for (let a = 0; a < 3; a++) {
    const ends = q.length === 8 ? [[q[a], q[3]], [q[a + 4], q[7]]] : [[q[a], q.length === 6 ? q[a + 3] : q[3]]];
    for (const [c, r] of ends) { lo[a] = Math.min(lo[a], c - r - k * 0.3); hi[a] = Math.max(hi[a], c + r + k * 0.3); }
  }
  const h = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / res, n = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / h) + 3), o = lo.map((v) => v - h);
  const f = (x, y, z) => {
    let d = 9;
    for (const q of parts) { const e = sdf(q, x, y, z), w = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - w * w * k * 0.25; }
    for (const q of cut) d = Math.max(d, -sdf(q, x, y, z));
    return lump ? d + lump * (Math.sin(x * 9 + y * 5) * Math.sin(y * 11 - z * 4) * Math.sin(z * 10 + x * 3)) : d;
  };
  const sx = n[0], sxy = n[0] * n[1], D = new Float32Array(sxy * n[2]).fill(9), B = 4, far = h * B * 0.9 + k * 0.5 + lump;
  for (let z = 0; z < n[2]; z += B) for (let y = 0; y < n[1]; y += B) for (let x = 0; x < n[0]; x += B) {
    const c = f(o[0] + (x + 1.5) * h, o[1] + (y + 1.5) * h, o[2] + (z + 1.5) * h), skip = Math.abs(c) > far;
    if (skip && c > 0) continue;
    for (let c2 = z; c2 < Math.min(n[2], z + B); c2++) for (let b = y; b < Math.min(n[1], y + B); b++) for (let a = x; a < Math.min(n[0], x + B); a++) D[c2 * sxy + b * sx + a] = skip ? c : f(o[0] + a * h, o[1] + b * h, o[2] + c2 * h);
  }
  const id = new Int32Array(D.length).fill(-1), P = [], N = [], I = [];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const i = z * sxy + y * sx + x; let mask = 0;
    for (let c = 0; c < 8; c++) if (D[i + (c & 1) + (c & 2 ? sx : 0) + (c & 4 ? sxy : 0)] < 0) mask |= 1 << c;
    if (mask === 0 || mask === 255) continue;
    let cx = 0, cy = 0, cz = 0, cnt = 0;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      const b = a | bit; if (b === a || !((mask >> a & 1) ^ (mask >> b & 1))) continue;
      const da = D[i + (a & 1) + (a & 2 ? sx : 0) + (a & 4 ? sxy : 0)], db = D[i + (b & 1) + (b & 2 ? sx : 0) + (b & 4 ? sxy : 0)], t = da / (da - db);
      cx += (a & 1) + (bit === 1 ? t : 0); cy += (a >> 1 & 1) + (bit === 2 ? t : 0); cz += (a >> 2 & 1) + (bit === 4 ? t : 0); cnt++;
    }
    const px = o[0] + (x + cx / cnt) * h, py = o[1] + (y + cy / cnt) * h, pz = o[2] + (z + cz / cnt) * h, e = h * 0.6, d0 = f(px, py, pz);
    const gx = f(px + e, py, pz) - d0, gy = f(px, py + e, pz) - d0, gz = f(px, py, pz + e) - d0, l = 1 / (len3(gx, gy, gz) || 1);
    id[i] = P.length / 3; P.push(px, py, pz); N.push(gx * l, gy * l, gz * l);
  }
  const quad = (a, b, c, d, flip) => { if (Math.min(a, b, c, d) < 0) return; if (flip) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c); };
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const i = z * sxy + y * sx + x, s = D[i] < 0;
    if (s !== D[i + 1] < 0) quad(id[i - sx - sxy], id[i - sxy], id[i - sx], id[i], !s);
    if (s !== D[i + sx] < 0) quad(id[i - 1 - sxy], id[i - sxy], id[i - 1], id[i], s);
    if (s !== D[i + sxy] < 0) quad(id[i - 1 - sx], id[i - sx], id[i - 1], id[i], !s);
  }
  if (!hidden) {
    let L = P;
    if (m.pat === PATTERN.knit || m.pat === PATTERN.cloth) { L = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { L[i] = Math.atan2(P[i], P[i + 2] + 0.6) * 0.8; L[i + 1] = P[i + 1]; } }
    emit(m, P, N, I, L);
  }
  return { P, N, I };
}

/** Zufällige Punkte auf einer Oberfläche: f(p, n, i) */
export function scatter(g, count, f) {
  const { P, N, I } = g, area = new Float32Array(I.length / 3); let sum = 0;
  for (let t = 0; t < area.length; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; area[t] = sum += Math.sqrt(nx * nx + ny * ny + nz * nz);
  }
  for (let i = 0, t = 0; i < count; i++) {
    const want = ((i + rnd()) / count) * sum; while (area[t] < want && t < area.length - 1) t++;
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, w = 1 - u - v;
    f([P[a] * w + P[b] * u + P[c] * v, P[a + 1] * w + P[b + 1] * u + P[c + 1] * v, P[a + 2] * w + P[b + 2] * u + P[c + 2] * v], [N[a] * w + N[b] * u + N[c] * v, N[a + 1] * w + N[b + 1] * u + N[c + 1] * v, N[a + 2] * w + N[b + 2] * u + N[c + 2] * v], i);
  }
}
/** Haare: colors = Farbliste, comb = Kämmrichtung (Vektor oder p => Vektor), mask(p, n) = Längenfaktor (0 = kahl) */
export function fur(g, { n = 9000, len = 0.12, w = 0.006, colors = ['#777777'], comb = [0, -0.6, 0.1], lift = 0.7, mess = 0.35, droop = 0.25, rough = 0.75, mask, glow = 0, tip = 1.25 } = {}) {
  const cols = colors.map(rgb), P = new Float32Array(n * 15), N = new Float32Array(n * 15), I = new Uint32Array(n * 9), S = new Float32Array(n * 5), tint = new Uint8Array(n); let c5 = 0;
  const fix = typeof comb === 'function' ? null : comb;
  scatter(g, n, (p, q) => {
    if (q[2] < -0.45) return; // Rückseite sieht niemand
    const k = mask ? mask(p, q) : 1; if (k <= 0) return;
    const c = fix || comb(p), l = len * k * (0.6 + rnd() * 0.7), b = c5 * 5, o = b * 3;
    let dx = q[0] * lift + c[0] + (rnd() - 0.5) * 2 * mess, dy = q[1] * lift + c[1] + (rnd() - 0.5) * 2 * mess, dz = q[2] * lift + c[2] + (rnd() - 0.5) * 2 * mess;
    const dl = l / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1); dx *= dl; dy *= dl; dz *= dl;
    const wl = (w * (0.7 + rnd() * 0.6)) / (Math.sqrt(dx * dx + dy * dy) || 1), wx = -dy * wl, wy = dx * wl, dr = droop * l, mx = p[0] + dx * 0.55, my = p[1] + dy * 0.55 - dr * 0.25, mz = p[2] + dz * 0.55;
    P[o] = p[0] - wx; P[o + 1] = p[1] - wy; P[o + 2] = p[2]; P[o + 3] = p[0] + wx; P[o + 4] = p[1] + wy; P[o + 5] = p[2];
    P[o + 6] = mx - wx * 0.8; P[o + 7] = my - wy * 0.8; P[o + 8] = mz; P[o + 9] = mx + wx * 0.8; P[o + 10] = my + wy * 0.8; P[o + 11] = mz;
    P[o + 12] = p[0] + dx; P[o + 13] = p[1] + dy - dr; P[o + 14] = p[2] + dz;
    const v = 0.75 + rnd() * 0.5, e = 0.3 / l; for (let i = 0; i < 5; i++) { N[o + i * 3] = q[0] + dx * e; N[o + i * 3 + 1] = q[1] + dy * e; N[o + i * 3 + 2] = q[2] + dz * e; S[b + i] = v * (i < 2 ? 0.45 : i < 4 ? 0.9 : tip); }
    tint[c5] = Math.floor(rnd() * cols.length);
    const t = c5 * 9; I[t] = b; I[t + 1] = b + 1; I[t + 2] = b + 2; I[t + 3] = b + 1; I[t + 4] = b + 3; I[t + 5] = b + 2; I[t + 6] = b + 2; I[t + 7] = b + 3; I[t + 8] = b + 4;
    c5++;
  });
  const first = solid.n; hair.push([first, c5 * 5, 5]);
  const Q = P.subarray(0, c5 * 15); emit({ c: [1, 1, 1], pat: PATTERN.fur, rough, metal: 0, glow }, Q, N, I.subarray(0, c5 * 9), Q, null, S);
  for (let i = 0, k = first * STRIDE + 6; i < c5 * 5; i++, k += STRIDE) { const c = cols[tint[(i / 5) | 0]]; solid.v[k] *= c[0]; solid.v[k + 1] *= c[1]; solid.v[k + 2] *= c[2]; }
}

const basis = (p, dir, n, s) => {
  const y = V(dir).normalize(), x = new Vector3().crossVectors(y, V(n)).normalize(); if (!x.lengthSq()) x.set(1, 0, 0);
  const z = new Vector3().crossVectors(x, y); return new Matrix4().makeBasis(x.multiplyScalar(s[0]), y.multiplyScalar(s[1]), z.multiplyScalar(s[2])).setPosition(...p);
};
const blade = (() => { // gewölbtes Blatt, Stiel im Ursprung, Spitze bei y = 1
  const P = [], N = [], I = [], S = [];
  for (let j = 0; j <= 6; j++) for (let i = -2; i <= 2; i++) { const v = j / 6, w = Math.sin(Math.PI * Math.min(1, v * 0.93 + 0.05)) ** 0.7 * 0.5; P.push(i / 2 * w, v, Math.abs(i) * 0.05 * w * 2 - v * v * 0.22); N.push(-Math.sign(i) * 0.25, 0.3 * v, 1); S.push(i ? 1 : 0.72); }
  for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i, b = a + 5; I.push(a, a + 1, b, b, a + 1, b + 1); }
  return { P, N, I, S };
})();
/** Blatt, Feder, Schuppe: ab p in Richtung dir, Fläche zeigt nach n */
export const leaf = (m, p, dir, n, len, wide = 0.5) => { hair.push([solid.n, 35, 35]); emit(m, blade.P, blade.N, blade.I, blade.P, basis(p, dir, n, [len * wide, len, len]), blade.S); };

// ---------- Lebenszeichen ----------
/** Glasauge wie beim Präparator. iris = Farbe, look = [seitlich, hoch], slit = Schlitzpupille, lid = Material des Lids */
export function eye(p, r, { iris = '#1b120c', look = [0, 0], slit = false, lid, close = 0.35, tilt = 0 } = {}) {
  r *= 0.88; // eher klein: große Augen wirken niedlich
  const w = V(p).applyMatrix4(T); w.r = (r * 1.12) ** 2; w.z -= r * 1.5; pupils.push(w);
  ball(M(iris, slit ? 'slit' : 'eye', 0.04), p, r, [-look[1], look[0], 0]);
  if (lid) for (const [s, a] of [[1, close], [-1, close * 0.45]]) { // Kugelkappen von oben und unten
    const e = 0.4 + a * 1.25;
    lathe(lid, Array.from({ length: 8 }, (_, i) => { const t = 0.05 + (i / 7) * e; return [Math.sin(t) * r * 1.14, Math.cos(t) * r * 1.14]; }).reverse(), p, [s > 0 ? 0.32 : Math.PI - 0.32, 0, s * tilt], undefined, 24);
  }
}
export const eyes = (x, y, z, r, o = {}) => both((s) => eye([(o.x ?? 0) + s * x, y, z], r, { ...o, tilt: s * -(o.tilt ?? 0), look: [(o.look?.[0] ?? 0), o.look?.[1] ?? 0] }));
/** Glied mit Fuß oder Hand aus kleinen Zehen */
export function limb(m, pts, r0, r1, { toes = 0, size = r1 * 1.6, claw, dir = [0, -0.35, 1] } = {}) {
  tube(m, pts, [r0, r1], { s: 14 });
  const e = pts.at(-1);
  if (toes) times(toes, (i) => { const a = (i - (toes - 1) / 2) * 0.55, d = V(dir).applyAxisAngle(new Vector3(0, 1, 0), a).normalize(), q = [e[0] + d.x * size, e[1] + d.y * size * 0.6, e[2] + d.z * size]; tube(m, [e, [(e[0] + q[0]) / 2, (e[1] + q[1]) / 2 + size * 0.12, (e[2] + q[2]) / 2], q], [r1 * 0.75, r1 * 0.5], { n: 6, s: 8 }); if (claw) tube(claw, [q, [q[0] + d.x * size * 0.4, q[1] - size * 0.1, q[2] + d.z * size * 0.4]], [r1 * 0.35, r1 * 0.04], { n: 4, s: 6 }); });
}
export const flame = (x, y, z, h, color = '#ff8a2a', w = h * 0.42) => fx.push({ kind: 0, p: [x, y + h * 0.42, z], s: [w, h * 0.62], c: rgb(color), a: 1, seed: rnd() * 9 });
export const glow = (x, y, z, r, color, a = 0.5) => fx.push({ kind: 1, p: [x, y, z], s: [r, r], c: rgb(color), a, seed: 0 });
export const mist = (x, y, z, r, color = '#c8d0d4', a = 0.25) => fx.push({ kind: 2, p: [x, y, z], s: [r, r], c: rgb(color), a, seed: rnd() * 9 });
export const spark = (x, y, z, r, color = '#ffd9a0') => fx.push({ kind: 3, p: [x, y, z], s: [r, r], c: rgb(color), a: 1, seed: rnd() * 9 });
/** Punktlicht des Kramlings (eins je Modell) */
export const lamp = (x, y, z, color, power = 3) => { light = { p: [x, y, z], c: rgb(color), power }; };
/** Bedruckte Fläche: draw(ctx, w, h) malt auf 256x256. bend = Zylinderradius, 0 = flach. Höchstens 4 je Modell. */
export function label(draw, p, [w, h], rot, { bend = 0, rough = 0.55, glow: g = 0 } = {}) {
  const X = T.clone().multiply(mat4(p, rot)), P = [], N = [], U = [], n3 = new Matrix3().getNormalMatrix(X), n = bend ? 16 : 1;
  for (let j = 0; j <= 1; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, x = (u - 0.5) * w, a = bend ? x / bend : 0, q = bend ? new Vector3(Math.sin(a) * bend, (j - 0.5) * h, Math.cos(a) * bend) : new Vector3(x, (j - 0.5) * h, 0);
    P.push(...q.applyMatrix4(X)); N.push(...new Vector3(Math.sin(a), 0, Math.cos(a)).applyMatrix3(n3).normalize()); U.push(u, j);
  }
  labels.push({ draw, P, N, U, n, rough, glow: g });
}

// ---------- Materialvorrat ----------
export const STEEL = M('#b9bcc0', 'metal', 0.26, 1), CHROME = M('#d9dbde', 'metal', 0.1, 1), IRON = M('#4a4b4e', 'metal', 0.48, 0.9), ZINC = M('#8f969b', 'metal', 0.42, 1);
export const BRASS = M('#b08a45', 'metal', 0.3, 1), GOLD = M('#d0a04a', 'metal', 0.22, 1), COPPER = M('#b0673f', 'metal', 0.32, 1), RUST = M('#6d4a35', 'rust', 0.7, 0.8);
export const WOOD = M('#8a6138', 'wood', 0.55), PALE = M('#c39a63', 'wood', 0.62), DARKWOOD = M('#4d2f1b', 'wood', 0.38), RUBBER = M('#1c1c1e', 'plain', 0.7), BLACK = M('#141416', 'plain', 0.35);
export const CHINA = M('#ece7dc', 'plain', 0.12), BONE = M('#d8cbb0', 'plain', 0.4), PAPER = M('#d9cfb8', 'paper', 0.9), WAX = M('#dccaa0', 'wax', 0.35), ICE = M('#8fb4c6', 'ice', 0.12);
export const CLEAR = G('#dfeaf0', 0.1), CLAW = M('#2b231c', 'skin', 0.35), LEATHER = M('#5a3a26', 'skin', 0.55), EARTH = M('#33261b', 'dirt', 1), SOOT = M('#1f1c1b', 'dirt', 0.95);
export const MOSSES = ['#4c5a22', '#5d6b2a', '#3c4a1c', '#6f7a34', '#2f3a18'], DUST = ['#7b7670', '#8d8780', '#66615c', '#9a9389'];
