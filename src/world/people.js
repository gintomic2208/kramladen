// Kunden und Angestellte: geskinnte Figuren mit natürlichen Proportionen (ca. 7,5 Kopfhöhen), Lauf-/Sitzpose, Gedankenblase.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as A from './assets.js';
import { surface } from './materials.js';

const SKIN = ['#d9ab8c', '#c99673', '#a87453', '#6f4a36', '#e2bba2'];
const HAIR = ['#1c1613', '#3a281d', '#6d4e33', '#93754e', '#4d2b1d', '#2a2523', '#8b8780'];
const TOP = ['#3c4654', '#5d6b5a', '#7a4a42', '#8a8478', '#2c2f34', '#9c8a6c', '#4d5f73', '#b5b0a6', '#5a4a5c'];
const PANTS = ['#2b3444', '#3a4a60', '#26272b', '#6b6050', '#4a4d4f'];
const SHOE = ['#1d1d1f', '#c9c6bf', '#4a3626'];
const pick = (list, n) => list[Math.floor(n) % list.length];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gauss = (x, s) => Math.exp(-(x * x) / (2 * s * s));

const B = { hips: 0, spine: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, legL: 7, shinL: 8, legR: 9, shinR: 10 };
// Gelenke in Ruhehaltung (Weltlage), Reihenfolge wie B
const JOINT = [[0, 0.93, 0], [0, 1.08, 0], [0, 1.52, 0], [0.19, 1.4, 0], [0.232, 1.14, 0], [-0.19, 1.4, 0], [-0.232, 1.14, 0], [0.09, 0.9, 0], [0.095, 0.49, 0], [-0.09, 0.9, 0], [-0.095, 0.49, 0]];
const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9];

// Körperteil aus waagrechten Ringen [y, Mitte x, Mitte z, Radius x, Radius z], weich interpoliert.
// weights(x, y, z) → [[Knochen, Gewicht], …]; fold = Faltentiefe
function loft(rings, weights, { seg = 20, steps = 3, fold = 0, from = 0, to = Math.PI * 2 } = {}) {
  const at = (t, k) => {
    const n = rings.length - 1, i = Math.min(n - 1, Math.floor(t)), f = t - i;
    const p = [i - 1, i, i + 1, i + 2].map((j) => rings[Math.min(n, Math.max(0, j))][k]);
    return 0.5 * (2 * p[1] + (p[2] - p[0]) * f + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * f * f + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * f * f * f);
  };
  const rows = (rings.length - 1) * steps, pos = [], uv = [], idx = [], si = [], sw = [];
  const falls = rings[0][0] > rings.at(-1)[0];
  for (let r = 0; r <= rows; r++) {
    const [y, cx, cz, rx, rz] = [0, 1, 2, 3, 4].map((k) => at(r / steps, k));
    for (let s = 0; s <= seg; s++) {
      const a = from + ((to - from) * s) / seg;
      const k = 1 + (fold ? fold * (Math.sin(y * 61 + a * 2 + cx * 40) * 0.6 + Math.sin(y * 113 - a * 3) * 0.4) / Math.max(0.03, rx) : 0);
      const x = cx + Math.sin(a) * Math.max(0.0005, rx) * k, z = cz + Math.cos(a) * Math.max(0.0005, rz) * k;
      pos.push(x, y, z);
      uv.push(a * Math.max(rx, rz), y);
      const w = weights(x, y, z);
      si.push(w[0][0], w[1]?.[0] ?? 0, 0, 0);
      sw.push(w[0][1], w[1]?.[1] ?? 0, 0, 0);
      if (r < rows && s < seg) {
        const i = r * (seg + 1) + s, j = i + seg + 1;
        if (falls) idx.push(i, j, i + 1, i + 1, j, j + 1); else idx.push(i, i + 1, j, i + 1, j + 1, j);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (to - from > 6.28) { // Naht glätten
    const n = g.attributes.normal;
    for (let r = 0; r <= rows; r++) {
      const i = r * (seg + 1), j = i + seg, v = new THREE.Vector3(n.getX(i) + n.getX(j), n.getY(i) + n.getY(j), n.getZ(i) + n.getZ(j)).normalize();
      n.setXYZ(i, v.x, v.y, v.z); n.setXYZ(j, v.x, v.y, v.z);
    }
  }
  return g;
}

const mix = (a, b, t) => [[a, 1 - t], [b, t]];
const torsoW = (x, y) => mix(B.hips, B.spine, smooth(0.98, 1.18, y));
const neckW = (x, y) => mix(B.spine, B.head, smooth(1.49, 1.55, y));
const armW = (s) => (x, y) => (y > 1.27 ? mix(B.spine, s > 0 ? B.armL : B.armR, smooth(1.46, 1.38, y)) : mix(s > 0 ? B.armL : B.armR, s > 0 ? B.foreL : B.foreR, smooth(1.18, 1.1, y)));
const legW = (s) => (x, y) => (y > 0.7 ? mix(B.hips, s > 0 ? B.legL : B.legR, smooth(0.96, 0.84, y)) : mix(s > 0 ? B.legL : B.legR, s > 0 ? B.shinL : B.shinR, smooth(0.54, 0.44, y)));
const only = (b) => () => [[b, 1]];
const both = (make) => [1, -1].flatMap((s) => make(s));

// → { top, pants, skin, shoes, apron? }: je Werkstoff eine Geometrie
function bodyGeometry(female, style, apron) {
  const k = female ? { sh: 0.9, wa: 0.88, hi: 1.05, ch: 1.08 } : { sh: 1, wa: 1, hi: 1, ch: 1 };
  const loose = style === 'hoodie' ? 1.07 : style === 'tee' ? 1.0 : 1.03;
  const torso = [
    [0.86, 0, 0, 0.176 * k.hi, 0.122], [0.875, 0, 0, 0.183 * k.hi, 0.128], [0.96, 0, 0, 0.176 * k.hi, 0.124], [1.08, 0, 0.002, 0.16 * k.wa, 0.112 * k.wa],
    [1.2, 0, 0.004, 0.17 * (k.wa + k.sh) / 2, 0.12 * k.ch], [1.3, 0, 0.004, 0.184 * k.sh, 0.127 * k.ch], [1.38, 0, -0.004, 0.182 * k.sh, 0.115],
    [1.43, 0, -0.008, 0.155 * k.sh, 0.094], [1.462, 0, -0.01, 0.115 * k.sh, 0.076], [1.49, 0, -0.008, 0.074, 0.066], [1.5, 0, -0.008, 0.066, 0.062],
  ].map((r) => [r[0], r[1], r[2], r[3] * (r[0] < 1.4 ? loose : 1), r[4] * (r[0] < 1.4 ? loose : 1)]);
  const X = (s, x) => s * x * (0.45 + 0.55 * k.sh);
  const sleeveEnd = style === 'tee' ? 1.2 : 0.9;
  const armRings = (s) => [[1.462, X(s, 0.125), -0.006, 0.01, 0.01], [1.45, X(s, 0.15), -0.006, 0.045, 0.05], [1.41, X(s, 0.182), -0.004, 0.056, 0.064], [1.33, X(s, 0.2), 0, 0.053, 0.061], [1.21, X(s, 0.22), 0, 0.046, 0.052],
    [1.12, X(s, 0.234), 0.002, 0.041, 0.046], [1.0, X(s, 0.244), 0.008, 0.037, 0.042], [0.91, X(s, 0.25), 0.014, 0.032, 0.036], [0.89, X(s, 0.25), 0.015, 0.024, 0.028]].map((r) => [r[0], r[1], r[2], r[3] * loose, r[4] * loose]);
  const top = [loft(torso, torsoW, { seg: 32, fold: 0.0022 })];
  const skin = [loft([[1.44, 0, -0.012, 0.062, 0.06], [1.5, 0, -0.01, 0.055, 0.056], [1.55, 0, -0.004, 0.052, 0.056], [1.6, 0, 0, 0.05, 0.055]], neckW, { seg: 20 })];
  both((s) => {
    top.push(loft(armRings(s).filter((r) => r[0] >= sleeveEnd - 0.02), armW(s), { fold: 0.0024 }));
    const fore = s > 0 ? B.foreL : B.foreR, x = X(s, 0.25);
    if (style === 'tee') skin.push(loft([[1.23, X(s, 0.218), 0, 0.037, 0.042], [1.13, X(s, 0.233), 0.002, 0.035, 0.038], [1.05, X(s, 0.24), 0.005, 0.034, 0.038], [0.92, X(s, 0.249), 0.012, 0.024, 0.028]], armW(s)));
    skin.push(loft([[0.925, x, 0.013, 0.022, 0.027], [0.885, x, 0.015, 0.02, 0.026], [0.85, x, 0.02, 0.019, 0.036], [0.81, x, 0.024, 0.017, 0.041], [0.785, x, 0.026, 0.014, 0.039], [0.775, x, 0.026, 0.008, 0.034]], only(fore), { seg: 14 }));
    for (let f = 0; f < 4; f++) { // Finger, leicht gekrümmt
      const z = -0.004 + f * 0.0195, len = [0.062, 0.078, 0.084, 0.072][f];
      skin.push(loft([[0.795, x, z, 0.009, 0.0095], [0.77, x - s * 0.002, z, 0.0088, 0.009], [0.785 - len * 0.6, x - s * 0.008, z + 0.001, 0.008, 0.0082], [0.785 - len, x - s * 0.02, z + 0.002, 0.006, 0.0065], [0.783 - len, x - s * 0.021, z + 0.002, 0.001, 0.001]], only(fore), { seg: 8, steps: 2 }));
    }
    skin.push(loft([[0.87, x - s * 0.006, 0.036, 0.01, 0.012], [0.84, x - s * 0.012, 0.056, 0.0105, 0.012], [0.805, x - s * 0.018, 0.067, 0.0095, 0.01], [0.782, x - s * 0.022, 0.07, 0.006, 0.0065], [0.78, x - s * 0.022, 0.07, 0.001, 0.001]], only(fore), { seg: 8, steps: 2 }));
    return [];
  });
  if (style === 'hoodie') top.push(
    loft([[1.42, 0, -0.085, 0.11, 0.03], [1.46, 0, -0.09, 0.115, 0.052], [1.5, 0, -0.082, 0.1, 0.05], [1.53, 0, -0.07, 0.085, 0.03], [1.535, 0, -0.065, 0.06, 0.008]], only(B.spine), { seg: 24 }),
    loft([[1.02, 0, 0.1, 0.12, 0.034], [1.0, 0, 0.1, 0.13, 0.04], [0.93, 0, 0.1, 0.135, 0.042], [0.91, 0, 0.1, 0.13, 0.034]], torsoW, { from: -1.4, to: 1.4 }));
  if (style === 'shirt') top.push(loft([[1.455, 0, -0.004, 0.092, 0.084], [1.49, 0, -0.006, 0.075, 0.074], [1.525, 0, -0.012, 0.068, 0.068], [1.5, 0, -0.012, 0.062, 0.06]], only(B.spine), { seg: 28, from: 0.22, to: Math.PI * 2 - 0.22 }));
  const pants = [loft([[0.98, 0, 0, 0.158 * k.hi, 0.108], [0.92, 0, 0, 0.172 * k.hi, 0.118], [0.86, 0, 0, 0.17 * k.hi, 0.114], [0.82, 0, 0, 0.12, 0.085], [0.8, 0, 0, 0.05, 0.05]], only(B.hips), { seg: 28 })];
  const shoes = [];
  both((s) => {
    pants.push(loft([[0.93, s * 0.085, 0, 0.09, 0.113], [0.85, s * 0.089, 0, 0.088, 0.106], [0.72, s * 0.092, 0.002, 0.077, 0.088], [0.56, s * 0.094, 0.006, 0.062, 0.068], [0.48, s * 0.095, 0.004, 0.058, 0.064],
      [0.36, s * 0.096, -0.008, 0.057, 0.064], [0.2, s * 0.097, -0.012, 0.052, 0.06], [0.085, s * 0.098, -0.006, 0.054, 0.066], [0.075, s * 0.098, -0.006, 0.046, 0.056]], legW(s), { fold: 0.0026 }));
    const shin = s > 0 ? B.shinL : B.shinR;
    shoes.push(loft([[0, s * 0.1, 0.045, 0.036, 0.125], [0.004, s * 0.1, 0.045, 0.045, 0.138], [0.026, s * 0.1, 0.045, 0.046, 0.139], [0.03, s * 0.1, 0.044, 0.043, 0.134], [0.055, s * 0.1, 0.03, 0.042, 0.112], [0.08, s * 0.1, 0.0, 0.04, 0.075], [0.11, s * 0.099, -0.015, 0.038, 0.052]], only(shin), { seg: 20 }));
    return [];
  });
  const out = { top, pants, skin, shoes };
  if (apron) out.apron = [
    loft([[0.56, 0, 0.012, 0.21, 0.15], [0.75, 0, 0.008, 0.205, 0.145], [0.95, 0, 0.004, 0.196, 0.142], [1.08, 0, 0.004, 0.182, 0.134]], torsoW, { from: -1.5, to: 1.5, seg: 24, fold: 0.002 }),
    loft([[1.08, 0, 0.004, 0.182, 0.134], [1.2, 0, 0.004, 0.188, 0.138], [1.34, 0, 0.003, 0.192, 0.136]], torsoW, { from: -0.62, to: 0.62, seg: 16 }),
    ...[-1, 1].map((s) => loft([[1.335, s * 0.092, 0.115, 0.011, 0.003], [1.42, s * 0.08, 0.092, 0.011, 0.003], [1.47, s * 0.074, 0.06, 0.011, 0.003], [1.5, s * 0.07, 0.01, 0.01, 0.004]], only(B.spine), { seg: 8 })),
  ];
  for (const slot in out) out[slot] = mergeGeometries(out[slot]);
  out.dispose = () => Object.values(out).forEach((g) => g.dispose?.());
  return out;
}

// ---------- Kopf (Ursprung = Kopfmitte, Gesicht nach +z) ----------
const HEAD_Y = 1.648;
function headPoint(theta, phi, female) {
  const sy = Math.cos(phi), r = Math.sin(phi), sx = Math.sin(theta) * r, sz = Math.cos(theta) * r;
  const low = Math.max(0, -sy), y = 0.114 * sy;
  let x = 0.0745 * Math.sign(sx) * Math.abs(sx) ** 0.9 * (1 - (female ? 0.3 : 0.22) * low ** 1.7);
  let z = sz > 0 ? 0.092 * sz ** 0.86 * (1 - 0.06 * low) : 0.1 * sz * (1 - 0.38 * low ** 1.4);
  if (sz > 0.05) {
    const ax = Math.abs(x), f = smooth(0.05, 0.4, sz), man = female ? 0.5 : 1;
    const ridge = y > -0.026 ? smooth(0.026, -0.022, y) : smooth(-0.04, -0.026, y);
    z += f * (0.005 * man * gauss(y - 0.03, 0.01) * gauss(x, 0.05)
      - 0.0105 * gauss(ax - 0.031, 0.013) * gauss(y - 0.012, 0.011) + 0.0045 * gauss(ax - 0.031, 0.009) * gauss(y - 0.011, 0.006)
      + (female ? 0.018 : 0.022) * ridge * gauss(x, 0.0072 + 0.003 * ridge) + 0.007 * gauss(ax - 0.0115, 0.005) * gauss(y + 0.026, 0.006)
      + 0.0045 * gauss(y + 0.0475, 0.0045) * gauss(x, 0.017) + 0.0055 * gauss(y + 0.0585, 0.0048) * gauss(x, 0.014) - 0.003 * gauss(y + 0.053, 0.0016) * gauss(x, 0.02)
      + 0.007 * gauss(y + 0.087, 0.013) * gauss(x, 0.02) + 0.004 * gauss(ax - 0.046, 0.013) * gauss(y + 0.014, 0.016));
  }
  return [x, y, z];
}
// lift(theta, y) hebt die Fläche an (Haare, Mütze); ohne lift = nackter Kopf
function headSurface(female, lift = null) {
  const cols = 64, rows = lift ? 40 : 72, pos = [], uv = [], idx = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const u = (c / cols) * 2 - 1, theta = Math.PI * (lift ? u : 0.38 * u + 0.62 * u ** 3), phi = (r / rows) * Math.PI;
    const p = headPoint(theta, phi, female);
    if (lift) {
      const n = new THREE.Vector3(p[0] / 0.0745, p[1] / 0.114, p[2] / 0.095).normalize(), h = lift(theta, p[1]);
      p[0] += n.x * h; p[1] += n.y * h; p[2] += n.z * h;
    }
    pos.push(...p);
    uv.push(0.5 + theta / (2 * Math.PI), 0.5 + p[1] / 0.26);
    if (r < rows && c < cols) { const i = r * (cols + 1) + c, j = i + cols + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const headGeo = (female) => A.cache('g:head:' + female, () => {
  const ears = [-1, 1].map((s) => {
    const g = new THREE.SphereGeometry(1, 14, 12), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { // Ohrmuschel: flach, außen eingedellt
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rim = Math.hypot(y, z);
      p.setXYZ(i, x * 0.008 + (x * s > 0 ? -s * 0.005 * gauss(rim, 0.45) : 0), y * (0.031 - 0.004 * (y < 0)), z * 0.0175 * (y < 0 ? 1 + y * 0.35 : 1));
      uv.setXY(i, 0.5 + s * 0.25, 0.5 + (y * 0.03) / 0.26);
    }
    g.computeVertexNormals();
    return g.rotateY(-s * 0.35).translate(s * 0.0775, -0.004, -0.008);
  });
  return mergeGeometries([headSurface(female), ...ears]);
});

const HAIRCUT = {
  short: { vol: 0.013, front: 0.066, side: 0.02, back: -0.055 },
  parted: { vol: 0.024, front: 0.06, side: 0.0, back: -0.06 },
  long: { vol: 0.02, front: 0.064, side: -0.03, back: -0.09, tail: true },
  bun: { vol: 0.011, front: 0.066, side: 0.005, back: -0.07, bun: true },
  cap: { vol: 0.01, front: 0.2, side: 0.0, back: -0.055 },
};
const hairGeo = (cut, female) => A.cache(`g:hair:${cut}:${female}`, () => {
  const h = HAIRCUT[cut];
  const line = (t) => { const a = Math.abs(t); return a < 1.25 ? h.front + (h.side - h.front) * smooth(0.7, 1.25, a) : h.side + (h.back - h.side) * smooth(1.55, 2.2, a); };
  const list = [headSurface(female, (t, y) => {
    const m = smooth(-0.004, 0.034, y - line(t)), tuft = 1 + 0.13 * Math.sin(t * 9 + y * 40) + (cut === 'parted' ? 0.45 * Math.sin(t * 1.2 + 0.9) : 0);
    return -0.004 + (h.vol * tuft + 0.004) * m;
  })];
  const w = only(0);
  if (h.tail) list.push(loft([[0.06, 0, -0.03, 0.07, 0.06], [0.0, 0, -0.04, 0.087, 0.066], [-0.08, 0, -0.05, 0.09, 0.062], [-0.16, 0, -0.06, 0.088, 0.045], [-0.21, 0, -0.066, 0.07, 0.028], [-0.225, 0, -0.066, 0.03, 0.01]], w, { seg: 28, fold: 0.003 }));
  if (h.bun) list.push(new THREE.SphereGeometry(0.036, 18, 14).scale(1, 0.9, 0.9).translate(0, 0.055, -0.115));
  for (const g of list) for (const n of ['skinIndex', 'skinWeight']) g.deleteAttribute(n);
  return mergeGeometries(list);
});
const capGeo = () => A.cache('g:cap', () => {
  const dome = headSurface(false, (t, y) => -0.006 + 0.024 * smooth(0.026, 0.034, y));
  const brim = new THREE.CylinderGeometry(0.088, 0.088, 0.005, 32, 1, false, -1.15, 2.3).scale(0.92, 1, 1.15), p = brim.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.034 - 6 * p.getX(i) ** 2 - 0.12 * Math.max(0, p.getZ(i) - 0.05));
  brim.computeVertexNormals();
  return mergeGeometries([dome, brim.translate(0, 0.004, 0.062)]);
});
const glassesGeo = () => A.cache('g:glasses', () => A.merged([
  ...[-1, 1].flatMap((s) => [
    A.part(new THREE.TorusGeometry(0.0205, 0.0017, 6, 28).scale(1.05, 0.85, 1), '#17181a', s * 0.031, 0.01, 0.099, 0, s * 0.16),
    A.box(0.0025, 0.004, 0.1, '#17181a', s * 0.0765, 0.014, 0.043, 0, s * 0.05),
    A.box(0.024, 0.0035, 0.0025, '#17181a', s * 0.064, 0.014, 0.092, 0, s * 0.35),
  ]),
  A.box(0.018, 0.003, 0.003, '#17181a', 0, 0.014, 0.103),
]));

// Gesicht: Zylinderprojektion passend zu den UVs von headSurface
function faceTexture(skin, hair, female, seed) {
  return A.canvas(1024, 512, (ctx, w, h) => {
    const X = (m) => w / 2 + (Math.atan2(m, 0.09) * w) / (2 * Math.PI), Y = (m) => h / 2 - (m / 0.26) * h, mm = w / 0.565;
    ctx.fillStyle = skin; ctx.fillRect(0, 0, w, h);
    const tone = (color, x, y, rx, ry, a) => {
      ctx.save(); ctx.globalAlpha = a; ctx.translate(X(x), Y(y)); ctx.scale(rx * mm, ry * h / 0.26);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, color); g.addColorStop(1, color + '00');
      ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    };
    for (const s of [-1, 1]) { tone('#a5412f', s * 0.045, -0.024, 0.03, 0.026, 0.24); tone('#4a2419', s * 0.031, 0.013, 0.024, 0.018, 0.34); tone('#a03c2c', s * 0.12, 0, 0.05, 0.04, 0.2); }
    tone('#a5412f', 0, -0.022, 0.016, 0.013, 0.24);
    if (!female) { tone('#2a2320', 0, -0.075, 0.07, 0.045, 0.2 + (seed % 3) * 0.13); tone('#2a2320', 0, -0.041, 0.022, 0.007, 0.18 + (seed % 3) * 0.12); }
    for (let i = 0; i < 9000; i++) { // Poren
      ctx.fillStyle = i % 2 ? 'rgba(70,25,12,.05)' : 'rgba(255,230,210,.05)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
    // Lippen
    ctx.fillStyle = female ? '#8f4640' : '#8a5347'; ctx.globalAlpha = female ? 0.75 : 0.5;
    ctx.beginPath(); ctx.moveTo(X(-0.0235), Y(-0.053)); ctx.quadraticCurveTo(X(-0.009), Y(-0.043), X(0), Y(-0.0465)); ctx.quadraticCurveTo(X(0.009), Y(-0.043), X(0.0235), Y(-0.053));
    ctx.quadraticCurveTo(X(0), Y(-0.072), X(-0.0235), Y(-0.053)); ctx.fill();
    ctx.globalAlpha = 0.8; ctx.strokeStyle = '#3b1a16'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X(-0.024), Y(-0.0525)); ctx.quadraticCurveTo(X(0), Y(-0.0545), X(0.024), Y(-0.0525)); ctx.stroke();
    ctx.globalAlpha = 1;
    for (const s of [-1, 1]) {
      const cx = X(s * 0.031), cy = Y(0.0105), ew = 0.0135 * mm, eh = 0.0052 * (h / 0.26);
      ctx.fillStyle = 'rgba(40,14,10,.7)'; ctx.beginPath(); ctx.ellipse(X(s * 0.0085), Y(-0.0325), 4.5, 2.4, s * 0.3, 0, 7); ctx.fill(); // Nasenloch
      const lid = () => { ctx.beginPath(); ctx.moveTo(cx - ew, cy + 1); ctx.quadraticCurveTo(cx, cy - eh * 1.9, cx + ew, cy + 1); ctx.quadraticCurveTo(cx, cy + eh * 1.5, cx - ew, cy + 1); };
      ctx.save(); lid(); ctx.clip();
      ctx.fillStyle = '#cfc8c0'; ctx.fillRect(cx - 40, cy - 40, 80, 80);
      ctx.fillStyle = ['#4a3524', '#3a2a1e', '#5b6a63', '#4c5f70'][seed % 4]; ctx.beginPath(); ctx.arc(cx, cy - 0.5, 0.0058 * mm, 0, 7); ctx.fill();
      ctx.fillStyle = '#0a0808'; ctx.beginPath(); ctx.arc(cx, cy - 0.5, 0.0027 * mm, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(20,8,6,.35)'; ctx.fillRect(cx - 40, cy - eh * 1.5, 80, eh * 0.75);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx + 3, cy - 4, 1.6, 0, 7); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = female ? '#120c0a' : '#2a1812'; ctx.lineWidth = female ? 3.4 : 2.4;
      ctx.beginPath(); ctx.moveTo(cx - ew, cy + 1); ctx.quadraticCurveTo(cx, cy - eh * 1.9, cx + ew, cy + 1); ctx.stroke();
      ctx.strokeStyle = 'rgba(60,25,18,.4)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx - ew, cy - eh * 0.8); ctx.quadraticCurveTo(cx, cy - eh * 2.7, cx + ew, cy - eh * 0.7); ctx.stroke(); // Lidfalte
      ctx.strokeStyle = hair; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.75; // Braue aus einzelnen Haaren
      for (let i = 0; i < 46; i++) {
        const t = i / 45, bx = X(s * (0.0125 + t * 0.034)), by = Y(0.0285 + 0.0055 * Math.sin(t * 2.4)) + (Math.random() - 0.5) * (female ? 3 : 6) * (1 - t * 0.6);
        ctx.beginPath(); ctx.moveTo(bx, by + 2.5); ctx.lineTo(bx + s * 5, by - 2.5); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  });
}

const cloth = (color) => A.cache('m:cloth:' + color, () => {
  const f = surface('fabric');
  return A.std({ color, roughness: 0.92, normalMap: f.normalMap, normalScale: new THREE.Vector2(0.45, 0.45), side: THREE.DoubleSide });
});
const plain = (key, options) => A.cache('m:' + key, () => A.std(options));
const strands = () => A.cache('t:strands', () => A.texture(A.canvas(512, 256, (ctx, w, h) => {
  ctx.fillStyle = '#9a9a9a'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) {
    const v = Math.round(70 + Math.random() * 185), x = Math.random() * w;
    ctx.strokeStyle = `rgba(${v},${v},${v},.5)`; ctx.lineWidth = 0.8 + Math.random();
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + 6, h * 0.3, x - 8, h * 0.6, x + (Math.random() - 0.5) * 20, h); ctx.stroke();
  }
}), true));

export function figure({ look = 0, kind = 'shopper', apron = null }) {
  const female = !!((look >> 4) % 2);
  const skin = pick(SKIN, look), hair = pick(HAIR, look >> 2), seed = (look >> 1) % 12;
  const style = apron ? 'tee' : pick(['tee', 'sweater', 'hoodie', 'shirt'], look >> 3);
  const cut = kind === 'player' ? 'cap' : pick(female ? ['long', 'bun', 'long', 'parted'] : ['short', 'parted', 'short'], look >> 5);
  const root = new THREE.Group();

  const bones = JOINT.map(() => new THREE.Bone());
  bones.forEach((b, i) => {
    const p = PARENT[i];
    b.position.fromArray(JOINT[i]);
    if (p >= 0) { b.position.sub(new THREE.Vector3(...JOINT[p])); bones[p].add(b); }
  });
  root.add(bones[0]);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);

  const geo = A.cache(`g:body:${female}:${style}:${!!apron}`, () => bodyGeometry(female, style, !!apron));
  const materials = {
    top: cloth(apron ? '#2b2d31' : pick(TOP, look * 7 + 3)), pants: cloth(pick(PANTS, look >> 1)), apron: apron && cloth(apron),
    skin: plain('skin:' + skin, { color: skin, roughness: 0.58 }), shoes: plain('shoe:' + (look % 3), { color: pick(SHOE, look), roughness: 0.6 }),
  };
  for (const slot in materials) {
    if (!geo[slot]) continue;
    const m = new THREE.SkinnedMesh(geo[slot], materials[slot]);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false; // Pose ändert die Hülle
    m.bind(skeleton, new THREE.Matrix4());
    root.add(m);
  }
  const onHead = (g, material) => {
    const m = A.mesh(g, material);
    m.position.y = HEAD_Y - JOINT[B.head][1];
    bones[B.head].add(m);
  };
  onHead(headGeo(female), A.cache(`m:face:${skin}:${hair}:${female}:${seed}`, () => A.std({ map: A.texture(faceTexture(skin, hair, female, seed)), roughness: 0.56 })));
  onHead(hairGeo(cut, female), A.cache('m:hair:' + hair, () => A.std({ color: new THREE.Color(hair).multiplyScalar(1.5), map: strands(), roughness: 0.5 })));
  if (kind === 'player') onHead(capGeo(), cloth(pick(TOP, look * 5 + 1)));
  if (kind === 'collector') onHead(glassesGeo(), surface('plastic'));
  root.add(A.blob(0.42, 0.36, 0.4));
  root.scale.setScalar((female ? 0.95 : 1) + ((look * 13) % 9) / 100 - 0.03);
  return { root, bones, phase: look, dispose: () => skeleton.dispose() };
}

// pose: 'walk' | 'sit' | 'stand'
export function animate(f, dt, pose, t) {
  if (pose === 'walk') f.phase += dt * 7.5;
  const b = f.bones, blend = Math.min(1, dt * 9 + (f.pose === undefined ? 1 : 0));
  f.pose = pose;
  const walk = pose === 'walk', sit = pose === 'sit', p = f.phase, s = Math.sin(p), idle = Math.sin(t * 0.7 + p);
  const to = (bone, x, y = 0, z = 0) => { const r = bone.rotation; r.x += (x - r.x) * blend; r.y += (y - r.y) * blend; r.z += (z - r.z) * blend; };
  b[B.hips].position.y += ((sit ? 0.535 : walk ? 0.915 + Math.abs(Math.cos(p)) * 0.02 : 0.93) - b[B.hips].position.y) * blend;
  to(b[B.hips], 0, walk ? s * 0.08 : 0, walk || sit ? 0 : idle * 0.012);
  to(b[B.spine], sit ? 0.14 : walk ? 0.04 : 0.01 + Math.sin(t * 1.6 + p) * 0.008, walk ? -s * 0.12 : 0);
  to(b[B.head], sit ? 0.28 : walk ? 0 : 0.08 + idle * 0.05, sit ? idle * 0.2 : walk ? 0 : Math.sin(t * 0.43 + p * 2) * 0.28);
  for (const [leg, shin, arm, fore, k] of [[B.legL, B.shinL, B.armL, B.foreL, 1], [B.legR, B.shinR, B.armR, B.foreR, -1]]) {
    const q = p + (k > 0 ? 0 : Math.PI);
    to(b[leg], sit ? -1.52 : walk ? -Math.sin(q) * 0.46 - 0.05 : 0, 0, sit ? k * 0.06 : k * 0.02);
    to(b[shin], sit ? 1.5 : walk ? 0.12 + Math.max(0, Math.cos(q)) * 0.85 : 0.02);
    to(b[arm], sit ? -0.62 + Math.sin(t * 1.3 + p + k) * 0.05 : walk ? Math.sin(q) * 0.38 : 0.02 + idle * 0.015, 0, k * (sit ? 0.1 : 0.05));
    to(b[fore], sit ? -1.05 + Math.sin(t * 1.7 + p + k * 2) * 0.12 : walk ? -0.35 - Math.max(0, -Math.sin(q)) * 0.25 : -0.16, sit ? -k * 0.4 : 0);
  }
}

export function bubble(message) {
  const c = A.canvas(512, 200, (ctx, w) => {
    ctx.font = `500 34px ${A.FONT}`;
    const lines = [''];
    for (const word of message.split(' ')) {
      const next = (lines.at(-1) + ' ' + word).trim();
      if (ctx.measureText(next).width > w - 80 && lines.at(-1)) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    const h = lines.length * 42 + 28, wide = Math.min(w - 16, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 56), top = 176 - h;
    ctx.fillStyle = 'rgba(22,24,27,.86)';
    ctx.beginPath(); ctx.roundRect((w - wide) / 2, top, wide, h, 12); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w / 2 - 12, 175); ctx.lineTo(w / 2 + 12, 175); ctx.lineTo(w / 2, 192); ctx.fill();
    lines.forEach((l, i) => A.text(ctx, l, w / 2, top + 35 + i * 42, 34, '#f1efe9', w - 60, '500'));
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: A.texture(c), depthWrite: false }));
  s.scale.set(1.15, 0.45, 1);
  s.position.y = 2.05;
  s.userData.ownMaterial = true;
  return s;
}

// Tauschangebot: zwei gegenläufige Pfeile
export function offerIcon() {
  const s = new THREE.Sprite(A.cache('m:offer', () => new THREE.SpriteMaterial({ depthWrite: false, map: A.texture(A.canvas(128, 128, (ctx) => {
    ctx.fillStyle = 'rgba(22,24,27,.88)'; ctx.beginPath(); ctx.arc(64, 64, 58, 0, 7); ctx.fill();
    ctx.strokeStyle = ctx.fillStyle = '#e8dcc0'; ctx.lineWidth = 9;
    for (const s of [1, -1]) {
      ctx.save(); ctx.translate(64, 64); ctx.scale(s, s);
      ctx.beginPath(); ctx.moveTo(-32, -15); ctx.lineTo(16, -15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -32); ctx.lineTo(36, -15); ctx.lineTo(12, 2); ctx.fill();
      ctx.restore();
    }
  })) })));
  s.scale.setScalar(0.2);
  s.position.y = 1.98;
  return s;
}

export function stink() {
  const material = A.cache('m:stink', () => new THREE.SpriteMaterial({
    map: A.texture(A.canvas(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, 'rgba(132,140,84,.5)');
      g.addColorStop(1, 'rgba(132,140,84,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    })),
    depthWrite: false,
  }));
  const group = new THREE.Group();
  for (let i = 0; i < 7; i++) group.add(new THREE.Sprite(material));
  return group;
}
export function animateStink(group, t) {
  group.children.forEach((s, i) => {
    const k = (t * 0.35 + i / 7) % 1;
    s.position.set(Math.sin(i * 2.4 + t) * 0.26, 0.7 + k * 1.3, Math.cos(i * 2.4 + t * 0.7) * 0.26);
    s.scale.setScalar(0.6 * Math.sin(k * Math.PI) + 0.05);
  });
}
