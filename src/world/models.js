// Modelle aus spi3der (src/world/models/*.json: Netze, Instanzen, Flächenmaterialien) als geteilte three.js-Geometrien.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as A from './assets.js';
import { material } from './materials.js';
import fixtures from './models/fixtures.json';
import goods from './models/goods.json';
import vehicle from './models/vehicle.json';

const FILES = [fixtures, goods, vehicle];
// In einer Szene stehen die Modelle nebeneinander: x-Position des jeweiligen Nullpunkts
const ORIGIN = {
  case: 3, table: 6, chair: 8, counter: 10, door: 12, wallshelf: 15, opener: 17,
  arcade: 8, trophy: 1, statue: 7, display: 1, carton: 2, sleeves: 3, deckbox: 4, binder: 5, plush: 6, playmat: 7,
};

// Eine Stufe der spi3der-Kurvenfläche: Mischung aus linearer Teilung und Catmull-Clark
export function subdivide({ positions, faces }, curve) {
  const P = positions.map((p) => new THREE.Vector3(...p));
  const mean = (list) => list.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(list.length);
  const centers = faces.map((f) => mean(f.v.map((i) => P[i])));
  const edges = new Map(), atVertex = P.map(() => ({ f: [], e: [] }));
  faces.forEach((f, fi) => f.v.forEach((a, k) => {
    const b = f.v[(k + 1) % f.v.length], key = a < b ? a + ',' + b : b + ',' + a;
    if (!edges.has(key)) {
      const e = { a, b, f: [], mid: mean([P[a], P[b]]), index: 0 };
      edges.set(key, e);
      atVertex[a].e.push(e); atVertex[b].e.push(e);
    }
    edges.get(key).f.push(fi);
    atVertex[a].f.push(fi);
  }));
  const out = P.map((p, i) => {
    const { f, e } = atVertex[i], n = f.length, rim = e.filter((x) => x.f.length < 2);
    if (!n) return p.clone();
    const q = rim.length ? mean(rim.map((x) => x.mid)).multiplyScalar(0.5).addScaledVector(p, 0.5)
      : mean(f.map((x) => centers[x])).addScaledVector(mean(e.map((x) => x.mid)), 2).addScaledVector(p, n - 3).divideScalar(n);
    return p.clone().lerp(q, curve);
  });
  for (const e of edges.values()) {
    e.index = out.length;
    out.push(e.f.length < 2 ? e.mid : e.mid.clone().lerp(mean([P[e.a], P[e.b], ...e.f.map((x) => centers[x])]), curve));
  }
  const next = [];
  faces.forEach((f, fi) => {
    const c = out.push(centers[fi]) - 1, n = f.v.length;
    const mid = f.v.map((a, k) => { const b = f.v[(k + 1) % n]; return edges.get(a < b ? a + ',' + b : b + ',' + a).index; });
    f.v.forEach((a, k) => next.push({ ...f, v: [a, mid[k], c, mid[(k + n - 1) % n]] }));
  });
  return { positions: out.map((p) => p.toArray()), faces: next };
}
if (import.meta.env?.DEV) {
  const v = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
  const cube = { positions: v, faces: [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].map((f) => ({ v: f })) };
  const s = subdivide(cube, 0.4);
  console.assert(s.faces.length === 24 && Math.abs(s.positions[7][0] - 0.8222) < 1e-3, 'subdivide weicht von spi3der ab', s.positions[7]);
}

function boxOf({ positions: p, faces }) {
  if (p.length !== 8 || faces.length !== 6) return null;
  const b = new THREE.Box3().setFromPoints(p.map((v) => new THREE.Vector3(...v)));
  const on = (v, i, k) => Math.abs(v[i] - b.min[k]) < 1e-4 || Math.abs(v[i] - b.max[k]) < 1e-4;
  return p.every((v) => on(v, 0, 'x') && on(v, 1, 'y') && on(v, 2, 'z')) ? b : null;
}

// Oberflächenklasse = Materialname bis zum ersten Bindestrich ("oak-dark" → oak)
const klass = (name) => (name ? name.split('-')[0] : 'paint');

// → [{ cls, geo }] in Weltlage des Objekts
function build(file, o, tint, bevel) {
  const mesh = o.mesh ?? file.prototypes[o.proto];
  const matOf = (f) => (f.mat == null ? null : o.mats?.[f.mat] ?? f.mat);
  const look = (f) => {
    const name = matOf(f), m = name == null ? null : file.palette[name];
    return { cls: klass(name), color: tint[name] ?? o.color ?? m?.color ?? f.color ?? '#ffffff', m };
  };
  const first = look(mesh.faces[0]);
  const curve = o.color ? 0 : first.m?.curve ?? 0;
  const one = mesh.faces.every((f) => { const l = look(f); return l.color === first.color && l.cls === first.cls; });
  const box = !curve && one && boxOf(mesh);
  const out = [];
  if (box) {
    const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), min = Math.min(s.x, s.y, s.z);
    const g = bevel && min > 0.018 ? new RoundedBoxGeometry(s.x, s.y, s.z, 1, Math.min(0.005, min * 0.25)) : new THREE.BoxGeometry(s.x, s.y, s.z);
    out.push({ cls: first.cls, geo: A.part(g, first.color, c.x, c.y, c.z) });
  } else {
    let m = mesh;
    for (let n = curve ? Math.ceil(Math.log2(first.m.curveRes ?? 4)) : 0; n > 0; n--) m = subdivide(m, curve);
    const groups = new Map();
    for (const f of m.faces) {
      const l = look(f);
      if (!groups.has(l.cls)) groups.set(l.cls, { pos: [], col: [] });
      const g = groups.get(l.cls), c = new THREE.Color(l.color);
      for (let k = 1; k < f.v.length - 1; k++) for (const i of [f.v[0], f.v[k], f.v[k + 1]]) { g.pos.push(...m.positions[i]); g.col.push(c.r, c.g, c.b); }
    }
    for (const [cls, { pos, col }] of groups) {
      let g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g = toCreasedNormals(g, curve >= 0.6 ? 1.6 : 0.65);
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      A.metricUV(g);
      out.push({ cls, geo: g });
    }
  }
  if (o.at) { // Instanz: "at" ist der Fuß (Mitte unten) des Urbilds
    const b = new THREE.Box3().setFromPoints(mesh.positions.map((p) => new THREE.Vector3(...p)));
    const r = o.rot ?? [0, 0], s = o.scale ?? 1;
    const t = new THREE.Matrix4().compose(new THREE.Vector3(...o.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2] ?? 0, 'YXZ')),
      Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s))
      .multiply(new THREE.Matrix4().makeTranslation(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2));
    out.forEach((p) => p.geo.applyMatrix4(t));
  }
  return out;
}

const tintKey = (tint) => Object.entries(tint).join(';');

// Fertige Geometrien je Oberflächenklasse: { solid, metal, glow, glass }
export function model(name, tint = {}, bevel = true) {
  return A.cache(`model:${name}:${tintKey(tint)}:${bevel}`, () => {
    const parts = {}, out = {};
    for (const file of FILES) for (const o of file.objects) {
      if (!o.name.startsWith(name + '_')) continue;
      for (const { cls, geo } of build(file, o, tint, bevel)) (parts[cls] ??= []).push(geo);
    }
    for (const cls in parts) out[cls] = A.merged(parts[cls]).translate(-(ORIGIN[name] ?? 0), 0, 0);
    if (!Object.keys(out).length) console.error('Modell fehlt: ' + name);
    out.dispose = () => Object.values(out).forEach((g) => g.dispose?.());
    return out;
  });
}

// Sammelt Teile je Oberflächenklasse; build() macht daraus je Klasse ein Mesh (= ein Draw-Call)
export function kit() {
  const bins = {};
  const self = {
    add(cls, ...geos) { (bins[cls] ??= []).push(...geos); return self; },
    put(name, { tint, x = 0, y = 0, z = 0, ry = 0, s = 1 } = {}) {
      const m = model(name, tint);
      for (const cls in m) if (cls !== 'dispose') self.add(cls, m[cls].clone().scale(s, s, s).rotateY(ry).translate(x, y, z));
      return self;
    },
    build(group) {
      for (const cls in bins) {
        const plain = cls === 'glow' || cls === 'glass';
        const m = A.mesh(A.merged(bins[cls]), material(cls), !plain);
        m.userData.ownGeometry = true;
        if (cls === 'glass') m.renderOrder = 2;
        group.add(m);
      }
      return group;
    },
  };
  return self;
}

// Feste Teile werden zum Boden hin leicht abgedunkelt
export function addModel(group, name, tint = {}) {
  const m = model(name, tint);
  for (const cls in m) {
    if (cls === 'dispose') continue;
    const plain = cls === 'glow' || cls === 'glass';
    const mesh = A.mesh(A.cache(`g:ground:${name}:${tintKey(tint)}:${cls}`, () => (plain ? m[cls].clone() : A.grounded(m[cls].clone()))), material(cls), !plain);
    if (cls === 'glass') mesh.renderOrder = 2;
    group.add(mesh);
  }
  return group;
}

// Ebene Textur-Koordinaten je Seite (für Tüten, Displays und Kartons)
export function boxUV(geo) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox, p = geo.attributes.position, uv = geo.attributes.uv;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const rel = (v, k) => (v[k] - min[k]) / (max[k] - min[k] || 1);
  for (let i = 0; i < p.count; i += 3) {
    const t = [a.fromBufferAttribute(p, i), b.fromBufferAttribute(p, i + 1), c.fromBufferAttribute(p, i + 2)];
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const [ax, ay, az] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    t.forEach((v, k) => {
      if (az >= ax && az >= ay) uv.setXY(i + k, n.z > 0 ? rel(v, 'x') : 1 - rel(v, 'x'), rel(v, 'y'));
      else if (ax >= ay) uv.setXY(i + k, n.x > 0 ? 1 - rel(v, 'z') : rel(v, 'z'), rel(v, 'y'));
      else uv.setXY(i + k, rel(v, 'x'), 1 - rel(v, 'z'));
    });
  }
  return geo;
}
