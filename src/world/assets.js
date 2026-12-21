// Geteilte Geometrien, Materialien und Canvas-Texturen. Alles Gecachte wird nur über disposeAll() freigegeben.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const store = new Map();
export function cache(key, make) {
  let v = store.get(key);
  if (!v) store.set(key, (v = make()));
  return v;
}
export function disposeAll() {
  for (const v of store.values()) {
    v.map?.dispose();
    v.dispose?.();
  }
  store.clear();
}

// UVs in Metern: je Dreieck auf die Hauptrichtung projiziert, Maserung (v) entlang der längsten Kante des Teils
let shift = 0;
export function metricUV(g) {
  g.computeBoundingBox();
  const s = g.boundingBox.getSize(new THREE.Vector3()), size = [s.x, s.y, s.z];
  const p = g.attributes.position.array, uv = new Float32Array((p.length / 3) * 2);
  const ou = (shift = (shift + 0.377) % 1), ov = (ou * 7.3) % 1; // jedes Teil zeigt einen anderen Ausschnitt
  for (let i = 0; i < p.length; i += 9) {
    const e = [0, 1, 2].map((k) => [p[i + 3 + k] - p[i + k], p[i + 6 + k] - p[i + k]]);
    const n = [e[1][0] * e[2][1] - e[2][0] * e[1][1], e[2][0] * e[0][1] - e[0][0] * e[2][1], e[0][0] * e[1][1] - e[1][0] * e[0][1]].map(Math.abs);
    const axis = n.indexOf(Math.max(...n)), [a, b] = [0, 1, 2].filter((k) => k !== axis), v = size[a] > size[b] ? a : b, u = v === a ? b : a;
    for (let k = 0; k < 3; k++) { uv[(i / 3 + k) * 2] = p[i + k * 3 + u] + ou; uv[(i / 3 + k) * 2 + 1] = p[i + k * 3 + v] + ov; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// Ein Teil = eingefärbte, transformierte Geometrie; merged() macht daraus einen einzigen Draw-Call.
export function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  metricUV(g);
  g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
export const box = (w, h, d, c, ...p) => part(new THREE.BoxGeometry(w, h, d), c, ...p);
export const rbox = (w, h, d, r, c, ...p) => part(new RoundedBoxGeometry(w, h, d, 3, r), c, ...p);
export const cyl = (rt, rb, h, seg, c, ...p) => part(new THREE.CylinderGeometry(rt, rb, h, seg), c, ...p);
export const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, detail = 2) =>
  part(new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz), c, x, y, z);

export function merged(parts) {
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}

// Eckfarben zum Boden hin abdunkeln: gemalte Umgebungsverdeckung ohne Laufzeitkosten
export function grounded(g, height = 0.5, dark = 0.8) {
  const p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const k = dark + (1 - dark) * Math.min(1, Math.max(0, p.getY(i)) / height);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return g;
}

export const std = (options) => new THREE.MeshStandardMaterial({ roughness: 0.65, ...options });
// Über 1 hinaus hell: speist das Bloom
export const glowV = () => cache('m:glowV', () => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.6, 2.6, 2.6) }));
// Spiegelung in voller Stärke, Durchsicht fast ungetrübt
export const glass = () => cache('m:glass', () => std({
  color: 0x20282a, transparent: true, opacity: 0.07, roughness: 0.04, envMapIntensity: 0.8, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
}));
export const invisible = () => cache('m:hit', () => new THREE.MeshBasicMaterial({ visible: false }));

export function mesh(geo, material, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

// Weicher Kontaktschatten auf dem Boden (auch in Stufe 'niedrig')
export function blob(w, d, opacity = 0.5) {
  const m = new THREE.Mesh(cache('g:blob', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), cache('m:blob:' + opacity, () =>
    new THREE.MeshBasicMaterial({ color: 0x0d0b0a, transparent: true, opacity, depthWrite: false, map: cache('t:blob', () => texture(canvas(128, 128, (ctx) => {
      ctx.filter = 'blur(11px)';
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.roundRect(26, 26, 76, 76, 14); ctx.fill();
    }))) })));
  m.scale.set(w * 1.5, 1, d * 1.5);
  m.position.y = 0.014;
  m.renderOrder = 1;
  return m;
}

export function hitbox(w, h, d, x, y, z, target) {
  const m = new THREE.Mesh(cache(`g:hit:${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), invisible());
  m.position.set(x, y, z);
  if (target) m.userData.target = target;
  return m;
}

export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
export function texture(c, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
export function text(ctx, str, x, y, size, color, maxWidth, weight = '600') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y, maxWidth);
}

// Fläche mit eigener (nicht gecachter) Textur; Aufrufer gibt sie über freeLabel() frei.
export function label(w, h, px, draw, basic = true) {
  const tex = texture(canvas(px, Math.round((px * h) / w), draw));
  const Mat = basic ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial;
  const m = new THREE.Mesh(cache(`g:plane:${w},${h}`, () => new THREE.PlaneGeometry(w, h)), new Mat({ map: tex, transparent: true, alphaTest: 0.05 }));
  m.userData.ownMaterial = true;
  return m;
}
export function freeOwned(root) {
  root.traverse((o) => {
    if (o.userData.ownMaterial) {
      o.material.map?.dispose();
      o.material.dispose();
    }
    if (o.userData.ownGeometry) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
  root.removeFromParent();
}
