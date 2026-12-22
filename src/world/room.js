// Hülle, Einbauten (Theke, Lager, Tür), Wandausstattung, Lagerhalle und Licht. Die Straße steht in street.js.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { DOOR, EXPANSIONS, WALLS } from '../sim/constants.js';
import { GAME, SETS, cardById } from '../data/cards.js';
import { drawCard } from '../art/cardArt.js';
import * as A from './assets.js';
import { monsterCanvas, cartonGeo, cartonMaterial, productModel, foliage, pot } from './furniture.js';
import { kit } from './models.js';
import { loadEnvironment } from './materials.js';

export const HEIGHT = 3.9;
const BLACK = '#1d1e20', WHITE = '#dcdad4', PLASTER = '#f4f0e8', GREEN = '#46534c', STEEL = '#b4b6b8';
const DADO = 1.05; // Höhe der Wandverkleidung
const T = 0.2; // Wandstärke

// Bretter der Verkleidung stehen senkrecht: v = Höhe, u = Länge
function upright(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i), Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i));
  return g;
}

const onWall = (x, y, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);

// ---------- Wandausstattung ----------
const POSTERS = [[33, 'Neue Edition', '#8a6a4a'], [70, 'Turnierabend', '#4a5a72'], [52, 'Die Sammlung', '#4f6a60'], [34, 'Seltene Funde', '#7a4a48'], [105, 'Tauschbörse', '#5d5872'], [15, 'Grundspiel', '#6f7050']];
function posterMat(i) {
  const [card, title, tone] = POSTERS[i % POSTERS.length];
  return A.cache('m:poster:' + (i % POSTERS.length), () => A.std({ roughness: 0.6, map: A.texture(A.canvas(512, 724, (ctx, w, h) => {
    ctx.fillStyle = '#16181b'; ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h * 0.44, 10, w / 2, h * 0.44, w * 0.85);
    g.addColorStop(0, tone); g.addColorStop(1, tone + '00');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.7, 150, 18, 0, 0, 7); ctx.fill();
    ctx.drawImage(monsterCanvas(card, 512), w / 2 - 200, h * 0.44 - 200, 400, 400);
    A.text(ctx, title, w / 2, h * 0.83, 46, '#ebe7dd', w - 60);
    A.text(ctx, GAME.tcgName.toUpperCase().split('').join(' '), w / 2, h * 0.91, 20, '#aaa598', w - 60, '400');
  })) }));
}
// Lichtkegel eines Strahlers auf der Wand
const scallopMat = () => A.cache('m:scallop', () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: A.texture(A.canvas(256, 256, (ctx, w, h) => {
  const d = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x / w) * 2 - 1, v = y / h, cone = 1 - THREE.MathUtils.smoothstep(Math.abs(u) / (0.28 + Math.sqrt(v) * 0.62), 0.45, 1);
    const k = 255 * cone * THREE.MathUtils.smoothstep(v, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(v, 0.25, 1));
    d.data.set([k, k * 0.86, k * 0.68, 255], (y * w + x) * 4);
  }
  ctx.putImageData(d, 0, 0);
})) }));

function pendant(k, x, y, z, top) {
  const pts = [[0.03, 0.17], [0.045, 0.165], [0.07, 0.14], [0.15, 0.06], [0.17, 0], [0.165, 0], [0.145, 0.055], [0.06, 0.13]].map((p) => new THREE.Vector2(...p));
  k.add('paint', A.part(new THREE.LatheGeometry(pts.slice(0, 6), 36), BLACK, x, y, z), A.part(new THREE.LatheGeometry(pts.slice(5).reverse(), 36).scale(1, 1, 1), '#e9e2d2', x, y, z));
  k.add('metal', A.cyl(0.018, 0.022, 0.06, 16, '#a08b62', x, y + 0.19, z));
  k.add('plastic', A.cyl(0.004, 0.004, top - y - 0.2, 6, BLACK, x, (top + y + 0.2) / 2, z), A.cyl(0.05, 0.05, 0.02, 20, BLACK, x, top - 0.01, z));
  k.add('glow', A.ball(0.045, '#ffdcae', x, y + 0.06, z));
}
// Strahler an der Stromschiene, geneigt zur Wand
function spot(k, x, y, z, ry, tilt = 0.55) {
  const m = new THREE.Matrix4().makeRotationY(ry).multiply(new THREE.Matrix4().makeRotationX(-tilt)).setPosition(x, y, z);
  k.add('paint', A.cyl(0.035, 0.035, 0.15, 18, BLACK).applyMatrix4(m), A.cyl(0.008, 0.008, 0.1, 8, BLACK, x, y + 0.08, z));
  k.add('glow', A.cyl(0.028, 0.028, 0.004, 16, '#ffe2b8', 0, -0.0765, 0).applyMatrix4(m));
}

function extinguisher(k, x, z, ry) {
  const m = onWall(x, 0.75, z, ry);
  k.add('paint', A.cyl(0.075, 0.075, 0.4, 20, '#8f1f1a', 0, 0, 0.1).applyMatrix4(m), A.ball(0.075, '#8f1f1a', 0, 0.2, 0.1, 1, 0.6, 1).applyMatrix4(m));
  k.add('plastic', A.cyl(0.018, 0.018, 0.08, 10, '#17181a', 0, 0.27, 0.1).applyMatrix4(m), A.box(0.1, 0.02, 0.025, '#17181a', 0.03, 0.31, 0.1).applyMatrix4(m), A.cyl(0.01, 0.01, 0.34, 8, '#17181a', 0.085, 0.08, 0.1).applyMatrix4(m));
}

// ---------- Lagerhalle ----------
// Innenmaße je Ausbaustufe; Durchgang in der linken Ladenwand bei z = 2
const HALLS = [null, { x0: -6.1, z1: 5.6 }, { x0: -9.1, z1: 8.2 }];
const HALL_X1 = -0.7, HALL_H = 3.3, GAP = { a: 1.45, b: 2.55, h: 2.3 };
function buildHall(g, pick, level) {
  const { x0, z1 } = HALLS[level], z0 = -0.5, w = HALL_X1 - x0, d = z1 - z0, cx = (x0 + HALL_X1) / 2, cz = (z0 + z1) / 2;
  const k = kit(), blocks = [], slots = [];
  k.add('plaster', A.box(w, 0.1, d, '#8d8c88', cx, -0.05, cz), A.box(w, 0.1, d, '#b8b7b2', cx, HALL_H + 0.05, cz),
    A.box(T, HALL_H, d, '#cfcdc6', x0 - T / 2, HALL_H / 2, cz), A.box(w, HALL_H, T, '#cfcdc6', cx, HALL_H / 2, z0 - T / 2), A.box(w, HALL_H, T, '#cfcdc6', cx, HALL_H / 2, z1 + T / 2));
  k.add('paint', A.box(w, 0.28, 0.012, '#5c6266', cx, 0.14, z0 + 0.006), A.box(w, 0.28, 0.012, '#5c6266', cx, 0.14, z1 - 0.006), A.box(0.012, 0.28, d, '#5c6266', x0 + 0.006, 0.14, cz));
  for (let x = x0 + 1; x < HALL_X1; x += 1.9) k.add('metal', A.box(0.1, 0.16, d, '#8c8f91', x, HALL_H - 0.08, cz)); // Stahlträger
  for (let z = z0 + 1.2; z < z1; z += 2.2) for (let x = x0 + 1.6; x < HALL_X1 - 0.6; x += 2.8) {
    k.add('paint', A.box(1.3, 0.05, 0.14, WHITE, x, HALL_H - 0.22, z));
    k.add('glow', A.box(1.24, 0.012, 0.07, '#eef3f6', x, HALL_H - 0.25, z));
  }
  // Schwerlastregale: Feldbreite 2,3 m, Tiefe 0,85 m
  const bay = (x, z, ry) => {
    const m = onWall(x, 0, z, ry), put = (cls, ...list) => k.add(cls, ...list.map((p) => p.applyMatrix4(m)));
    for (const sx of [-1.15, 1.15]) {
      for (const sz of [-0.4, 0.4]) put('paint', A.box(0.07, 2.75, 0.06, '#34485a', sx, 1.375, sz), A.box(0.12, 0.012, 0.12, '#34485a', sx, 0.006, sz));
      for (let i = 0; i < 4; i++) put('paint', A.box(0.02, 0.03, 0.96, '#34485a', sx, 0.55 + i * 0.6, 0, i % 2 ? 0.6 : -0.6));
    }
    [0.2, 1.1, 2.0].forEach((y) => {
      for (const sz of [-0.4, 0.4]) put('paint', A.box(2.24, 0.1, 0.04, '#a8602c', 0, y - 0.05, sz));
      put('oak', A.box(2.2, 0.02, 0.8, '#d9cbb4', 0, y + 0.005, 0));
      for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 4; i++) slots.push(new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeRotationY(((i * 7 + layer * 3) % 5 - 2) * 0.03).setPosition(-0.8 + i * 0.53, y + 0.19 + layer * 0.345, 0.12)));
    });
    const wide = Math.abs(Math.sin(ry)) < 0.5, hw = wide ? 1.22 : 0.47, hd = wide ? 0.47 : 1.22;
    blocks.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd });
    const hit = A.hitbox(wide ? 2.4 : 0.94, 2.75, wide ? 0.94 : 2.4, x, 1.375, z, { type: 'storage', id: 'storage' });
    g.add(hit);
    pick.push(hit);
  };
  for (let x = HALL_X1 - 1.6; x - 1.2 > x0 + 0.9; x -= 2.42) bay(x, z1 - 0.5, Math.PI);
  for (let z = z0 + 1.3; z + 1.2 < z1 - 0.95; z += 2.42) bay(x0 + 0.5, z, Math.PI / 2);
  // Palette neben dem Durchgang
  const px = -1.6, pz = 0.3;
  for (let i = 0; i < 6; i++) k.add('oak', A.box(1.1, 0.022, 0.11, '#c9b697', px, 0.13, pz - 0.35 + i * 0.14));
  for (const s of [-0.48, 0, 0.48]) k.add('oak', A.box(0.1, 0.11, 0.8, '#b8a585', px + s, 0.06, pz));
  blocks.push({ x0: px - 0.55, x1: px + 0.55, z0: pz - 0.4, z1: pz + 0.4 });
  extinguisher(k, HALL_X1 - 0.01, 3.2, -Math.PI / 2);
  k.build(g);
  return { rect: { x0, x1: HALL_X1, z0, z1 }, blocks, slots };
}

// Buchstaben als Schablone: Textur und Werkstoffe gehören dem Raum (Name ist frei wählbar)
function lettering(g, name, w, h, x, y, z, ry, sub) {
  const map = A.texture(A.canvas(1536, Math.round((1536 * h) / w), (ctx, cw, ch) => {
    A.text(ctx, name, cw / 2, ch * (sub ? 0.42 : 0.53), ch * 0.62, '#ffffff', cw - 120, '600');
    if (sub) A.text(ctx, sub, cw / 2, ch * 0.83, 46, '#ffffff', cw - 240, '500');
  }));
  for (let i = 0; i < 7; i++) {
    const m = A.mesh(A.cache(`g:letters:${w}`, () => new THREE.PlaneGeometry(w, h)), A.std({ map, color: i === 6 ? 0xe9e5db : 0x2a2b2d, alphaTest: 0.5, roughness: 0.4 }), i === 6);
    m.userData.ownMaterial = true;
    m.position.set(x, y, z + Math.cos(ry) * i * 0.004);
    m.rotation.y = ry;
    g.add(m);
  }
}

// look = { name, wall, poster, trophies }
export function buildRoom(expansion, warehouse = 0, look = {}) {
  const tint = WALLS[look.wall]?.[1] ?? PLASTER;
  // Verkleidung: zu Altweiß grüngrau, sonst dunkler Ton der Wandfarbe
  const dado = !WALLS[look.wall] || look.wall === 'weiss' ? GREEN : '#' + new THREE.Color(tint).multiplyScalar(0.3).getHexString();
  const name = look.name || GAME.title;
  const size = EXPANSIONS[expansion];
  const x0 = -0.5, x1 = size.w - 0.5, z0 = -0.5, z1 = size.d - 0.5;
  const w = size.w, d = size.d, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = HEIGHT;
  const g = new THREE.Group();
  const pick = [], k = kit();

  k.add('floor', A.box(w, 0.1, d + 0.3, '#ffffff', cx, -0.05, cz - 0.15));
  k.add('plaster', A.box(w + 0.4, 0.1, d + 0.4, '#f1efea', cx, H + 0.05, cz));
  // Wandscheibe mit Verkleidung unten; along = Länge, ry dreht die Innenseite in den Raum
  const wall = (along, y0, y1, x, z, ry, tone = tint) => {
    const side = Math.abs(Math.sin(ry)) > 0.5, nx = Math.sin(ry), nz = Math.cos(ry);
    const slab = (len, h, t, y, c, off) => A.box(side ? t : len, h, side ? len : t, c, x + nx * off, y, z + nz * off);
    k.add('plaster', slab(along, y1 - y0, T, (y0 + y1) / 2, tone, -T / 2));
    if (y0 < DADO) {
      const top = Math.min(DADO, y1);
      k.add('panel', upright(slab(along, top - y0, 0.024, (y0 + top) / 2, dado, 0.012)));
      if (!y0) k.add('paint', slab(along, 0.1, 0.034, 0.05, BLACK, 0.017));
      if (y1 > DADO) k.add('oak', slab(along, 0.028, 0.05, DADO + 0.014, '#d8c3a5', 0.025));
    }
  };
  wall(w, 0, H, cx, z1, Math.PI);
  wall(d, 0, H, x1, cz, -Math.PI / 2);
  if (warehouse) {
    wall(GAP.a - z0, 0, H, x0, (GAP.a + z0) / 2, Math.PI / 2);
    wall(z1 - GAP.b, 0, H, x0, (GAP.b + z1) / 2, Math.PI / 2);
    wall(GAP.b - GAP.a, GAP.h, H, x0, (GAP.a + GAP.b) / 2, Math.PI / 2);
    const mx = x0 - T / 2;
    for (const z of [GAP.a, GAP.b]) k.add('paint', A.box(T + 0.06, GAP.h, 0.05, BLACK, mx, GAP.h / 2, z));
    k.add('paint', A.box(T + 0.06, 0.05, GAP.b - GAP.a + 0.05, BLACK, mx, GAP.h, (GAP.a + GAP.b) / 2));
    k.add('tread', A.box(T + 0.1, 0.008, GAP.b - GAP.a, '#ffffff', mx, 0.004, (GAP.a + GAP.b) / 2)); // Riffelblech-Schwelle
    const s = A.label(0.62, 0.16, 256, (ctx, cw, ch) => {
      ctx.fillStyle = '#22252a'; ctx.fillRect(0, 0, cw, ch);
      A.text(ctx, 'LAGER · nur Personal', cw / 2, ch / 2 + 1, 23, '#dcdad2', cw - 24, '500');
    }, false);
    s.position.set(x0 + 0.012, GAP.h + 0.2, 2);
    s.rotation.y = Math.PI / 2;
    g.add(s);
  } else wall(d, 0, H, x0, cz, Math.PI / 2);
  const hall = warehouse ? buildHall(g, pick, warehouse) : null;

  // Vorderwand: Schaufenster links/rechts der Tür, Lagernische hinter der Kasse
  const openings = [
    { a: 0.0, b: 2.2, y0: 0.6, y1: 2.6, kind: 'window' },
    { a: DOOR.x - 0.62, b: DOOR.x + 0.62, y0: 0, y1: 2.45, kind: 'door' },
    { a: 3.9, b: 6.4, y0: 0.6, y1: 2.6, kind: 'window' },
    { a: 7.35, b: 9.45, y0: 0, y1: 2.45, kind: 'alcove' },
    ...(w > 10 ? [{ a: 10.1, b: x1 - 0.5, y0: 0.6, y1: 2.6, kind: 'window' }] : []),
  ];
  let at = x0;
  const solid = (a, b, y0, y1) => {
    if (b - a <= 0.01) return;
    wall(b - a, y0, y1, (a + b) / 2, z0, 0);
    // Außenhaut: die Fassade bleibt neutral, egal welche Wandfarbe innen gewählt ist
    k.add('plaster', A.box(b - a, y1 - y0, 0.01, PLASTER, (a + b) / 2, (y0 + y1) / 2, z0 - T - 0.005));
  };
  const show = (id, x, y, z, ry, s = 1) => { // Ware als Dekoration
    const m = productModel(id), o = A.mesh(m.geo, m.mat);
    o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s);
    g.add(o);
  };
  for (const o of openings) {
    solid(at, o.a, 0, H);
    solid(o.a, o.b, o.y1, H);
    if (o.y0 > 0) solid(o.a, o.b, 0, o.y0);
    at = o.b;
    const mid = (o.a + o.b) / 2, ow = o.b - o.a, oh = o.y1 - o.y0, my = (o.y0 + o.y1) / 2;
    if (o.kind === 'alcove') continue;
    const fz = z0 - 0.1; // Rahmen sitzt in der Laibung
    k.add('paint', A.rbox(ow, 0.06, 0.08, 0.004, BLACK, mid, o.y1 - 0.03, fz), ...[o.a + 0.03, o.b - 0.03].map((x) => A.rbox(0.06, oh, 0.08, 0.004, BLACK, x, my, fz)));
    if (o.kind !== 'window') continue;
    k.add('paint', A.rbox(ow, 0.06, 0.08, 0.004, BLACK, mid, o.y0 + 0.05, fz), A.box(0.04, oh, 0.06, BLACK, mid, my, fz), A.box(ow, 0.04, 0.06, BLACK, mid, 2.12, fz));
    k.add('oak', A.rbox(ow + 0.1, 0.036, 0.4, 0.005, '#e8d6bb', mid, o.y0 + 0.018, z0 + 0.06));
    const pane = A.mesh(A.cache(`g:pane:${ow.toFixed(2)}`, () => new THREE.PlaneGeometry(ow, oh)), A.glass(), false);
    pane.position.set(mid, my, fz);
    pane.renderOrder = 2;
    g.add(pane);
    pick.push(pane);
    // Auslage auf der Fensterbank
    const n = Math.round(o.a) % 3;
    show('box' + (n + 1), o.b - 0.42, o.y0 + 0.036, z0 + 0.06, 0.25);
    show('pack' + (n + 1), o.b - 0.8, o.y0 + 0.036, z0 + 0.1, -0.2);
    pot(k, o.a + 0.36, o.y0 + 0.036, z0 + 0.06, 0.085, 0.15, '#8d8378');
    foliage(k, { x: o.a + 0.36, y: o.y0 + 0.15, z: z0 + 0.06, height: 0.3, size: 0.17, stems: 5, per: 5, seed: n + 5, spread: 0.1 });
    // Heizkörper
    if (ow < 2.4) {
      const rw = ow - 0.5;
      k.add('paint', A.rbox(rw, 0.42, 0.02, 0.006, WHITE, mid, 0.33, z0 + 0.1), A.rbox(rw, 0.42, 0.02, 0.006, WHITE, mid, 0.33, z0 + 0.055), A.box(rw, 0.012, 0.07, WHITE, mid, 0.535, z0 + 0.078));
      for (let i = 0; i < rw / 0.045 - 1; i++) k.add('paint', A.box(0.02, 0.37, 0.006, WHITE, mid - rw / 2 + 0.04 + i * 0.045, 0.33, z0 + 0.112));
      k.add('metal', A.cyl(0.009, 0.009, 0.14, 8, STEEL, mid + rw / 2 - 0.05, 0.07, z0 + 0.08), A.cyl(0.02, 0.02, 0.06, 12, '#e8e6e0', mid + rw / 2 + 0.03, 0.5, z0 + 0.08, 0, 0, Math.PI / 2));
    }
  }
  solid(at, x1, 0, H);

  // Lagernische
  const ax = 8.4;
  k.put('rack', { x: ax, z: z0 });
  const storageHit = A.hitbox(2.1, 2.5, 0.6, ax, 1.25, z0 - 0.3, { type: 'storage', id: 'storage' });
  g.add(storageHit);
  pick.push(storageHit);
  const storageContent = new THREE.Group();
  g.add(storageContent);
  storageContent.userData.slots = [...(hall?.slots ?? []), ...Array.from({ length: 16 }, (_, i) =>
    new THREE.Matrix4().makeScale(1, 1, 0.9).setPosition(7.68 + (i % 4) * 0.48, [0.26, 0.9, 1.54, 2.18][Math.floor(i / 4)], -0.86))];

  buildCounter(g, k, pick, H);

  // Decke: Lüftungsrohr, Stromschienen mit Strahlern
  const dz = cz + d * 0.06;
  k.add('metal', A.cyl(0.17, 0.17, w - 0.3, 28, '#a9acad', cx, H - 0.42, dz, 0, 0, Math.PI / 2));
  for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.2) k.add('metal', A.part(new THREE.TorusGeometry(0.172, 0.008, 6, 28), '#989b9c', x, H - 0.42, dz, 0, Math.PI / 2));
  for (let x = x0 + 1.8; x < x1; x += 3.2) {
    k.add('metal', A.box(0.42, 0.1, 0.1, '#a9acad', x, H - 0.6, dz));
    k.add('plastic', ...[0, 1, 2, 3, 4].map((i) => A.box(0.4, 0.006, 0.09, '#2a2c2e', x, H - 0.652, dz - 0.036 + i * 0.018)));
    k.add('metal', A.cyl(0.004, 0.004, 0.3, 6, '#8a8d8f', x + 0.7, H - 0.12, dz));
  }
  const inset = 1.35;
  for (const x of [x0 + inset, x1 - inset]) k.add('paint', A.box(0.035, 0.025, d - 1, BLACK, x, H - 0.1, cz));
  k.add('paint', A.box(w - 1, 0.025, 0.035, BLACK, cx, H - 0.1, z1 - inset));

  // Wände: abwechselnd gerahmte Plakate und Wandborde, je mit Strahler
  const scallops = [];
  const hang = (i, x, z, ry, shelf) => {
    const nx = Math.sin(ry), nz = Math.cos(ry), m = onWall(x, 2.42, z, ry);
    spot(k, x + nx * inset, H - 0.24, z + nz * inset, ry + Math.PI);
    scallops.push(new THREE.PlaneGeometry(2.3, 2.75).translate(0, 0, 0.01).applyMatrix4(onWall(x, H - 1.42, z, ry)));
    if (shelf === 'trophies') {
      k.put('wallshelf', { x, y: 2.12, z, ry });
      for (let t = 0; t < look.trophies; t++) {
        const q = new THREE.Vector3(-0.56 + t * 0.28, 0, 0.12).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
        k.put('trophy', { x: x + q.x, y: 2.12, z: z + q.z, ry, s: [1.25, 1.0, 1.1, 0.9, 1.15][t] });
      }
      return;
    }
    if (shelf === 'card') { // großes gerahmtes Kartenposter
      const cw = 0.94, ch = cw * 1.4, cy = 2.62, f = onWall(x, cy, z, ry);
      k.add('paint', A.rbox(cw + 0.16, ch + 0.16, 0.03, 0.004, BLACK, 0, 0, 0.015).applyMatrix4(f), A.box(cw + 0.1, ch + 0.1, 0.004, '#e4e0d6', 0, 0, 0.031).applyMatrix4(f));
      const m = A.mesh(A.cache('g:cardposter', () => new THREE.PlaneGeometry(cw, ch)), A.std({ roughness: 0.5, transparent: true, map: A.texture(drawCard(cardById.get(look.poster), { width: 768 })) }), false);
      m.userData.ownMaterial = true;
      m.applyMatrix4(onWall(x + nx * 0.036, cy, z + nz * 0.036, ry));
      g.add(m);
      return;
    }
    if (shelf) {
      k.put('wallshelf', { x, y: 2.12, z, ry });
      const p = (lx, lz = 0.12) => new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      for (let b = 0; b < 5; b++) { const q = p(-0.62 + b * 0.055); k.add('plastic', A.rbox(0.045, 0.27, 0.2, 0.004, ['#26302b', '#33291f', '#1f2430', '#3a2422', '#2a2b2d'][(b + i) % 5], q.x + x, 2.255, q.z + z, 0, ry)); }
      const set = (i % 3) + 1, a = p(0.02), b = p(0.5);
      show('box' + set, x + a.x, 2.12, z + a.z, ry, 0.72);
      if (i % 2) k.put('trophy', { x: x + b.x, y: 2.12, z: z + b.z, ry, s: 0.9 });
      else { pot(k, x + b.x, 2.12, z + b.z, 0.07, 0.12, '#a39b8e'); foliage(k, { x: x + b.x, y: 2.22, z: z + b.z, height: 0.22, size: 0.15, stems: 5, per: 4, seed: i + 2, spread: 0.12 }); }
      return;
    }
    const frame = (w2, h2, x2, y2) => k.add('paint', A.box(w2, h2, 0.03, BLACK, x2, y2, 0.015).applyMatrix4(m));
    frame(0.79, 0.025, 0, 0.5575); frame(0.79, 0.025, 0, -0.5575); frame(0.025, 1.09, 0.3825, 0); frame(0.025, 1.09, -0.3825, 0);
    const p = A.mesh(A.cache('g:poster', () => new THREE.PlaneGeometry(0.75, 1.1)), posterMat(i), false);
    p.applyMatrix4(onWall(x + nx * 0.012, 2.42, z + nz * 0.012, ry));
    g.add(p);
  };
  const decorate = (length, place) => {
    const n = Math.floor(length / 2.2);
    for (let i = 0; i < n; i++) place(-length / 2 + (length / n) * (i + 0.5), i);
  };
  decorate(d, (s, i) => {
    if (!warehouse || Math.abs(cz + s - 2) > 1.0) hang(i, x0, cz + s, Math.PI / 2, i % 2);
    hang(i + 3, x1, cz + s, -Math.PI / 2, i % 2 === 0);
  });
  const signW = 3.6;
  for (const side of [-1, 1]) {
    const len = (w - signW) / 2 - 0.2, n = Math.max(1, Math.floor(len / 2));
    for (let i = 0; i < n; i++) hang(i * 2 + (side > 0 ? 5 : 2), cx + side * (signW / 2 + 0.2 + (len / n) * (i + 0.5)), z1, Math.PI,
      !i && side < 0 && cardById.get(look.poster) ? 'card' : !i && side > 0 && look.trophies ? 'trophies' : i % 2 === 0);
  }
  for (let i = -1; i <= 1; i++) {
    spot(k, cx + i * 1.1, H - 0.24, z1 - inset, 0);
    scallops.push(new THREE.PlaneGeometry(2.3, 2.75).translate(0, 0, 0.01).applyMatrix4(onWall(cx + i * 1.1, H - 1.42, z1, Math.PI)));
  }

  // Ladenschild: Eichenpaneel mit aufgesetzten Buchstaben (gestapelte Schablonen ergeben die Tiefe)
  const sy = 2.62, sh = 0.82;
  for (let i = 0; i < 6; i++) k.add('oak', A.rbox(signW, sh / 6 - 0.006, 0.03, 0.003, i % 2 ? '#a8927a' : '#9c866f', cx, sy + (i - 2.5) * (sh / 6), z1 - 0.015));
  lettering(g, name, signW, sh, cx, sy, z1 - 0.034, Math.PI, 'Sammelkarten  ·  Booster  ·  Spieltische');
  // Außenschild über dem Eingang
  k.add('paint', A.rbox(5.2, 0.66, 0.05, 0.006, '#22292a', DOOR.x, 3.46, z0 - T - 0.025));
  lettering(g, name, 4.9, 0.56, DOOR.x, 3.46, z0 - T - 0.054, Math.PI);

  // Uhr und Notausgang über der Tür
  k.add('paint', A.cyl(0.17, 0.17, 0.035, 40, BLACK, DOOR.x + 0.95, 3.0, z0 + 0.018, Math.PI / 2));
  k.add('plastic', A.cyl(0.155, 0.155, 0.004, 40, '#e8e6df', DOOR.x + 0.95, 3.0, z0 + 0.037, Math.PI / 2));
  for (let i = 0; i < 12; i++) k.add('plastic', A.box(0.006, i % 3 ? 0.014 : 0.026, 0.002, BLACK, 0, 0.133, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ((i * Math.PI) / 6).setPosition(DOOR.x + 0.95, 3.0, z0 + 0.04)));
  for (const [len, a, t] of [[0.08, -1.0, 0.009], [0.115, 0.9, 0.006]]) k.add('plastic', A.box(t, len, 0.002, BLACK, 0, len / 2 - 0.01, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(a).setPosition(DOOR.x + 0.95, 3.0, z0 + 0.042)));
  k.add('plastic', A.rbox(0.44, 0.19, 0.05, 0.006, WHITE, DOOR.x, 2.72, z0 + 0.03));
  const exit = A.label(0.4, 0.15, 256, (ctx, cw, ch) => {
    ctx.fillStyle = '#1f7a4c'; ctx.fillRect(0, 0, cw, ch);
    A.text(ctx, 'AUSGANG  ↓', cw / 2, ch / 2 + 2, 38, '#eef5ef', cw - 30);
  });
  exit.position.set(DOOR.x, 2.72, z0 + 0.057);
  g.add(exit);
  extinguisher(k, x1 - 0.026, 0.6, -Math.PI / 2);
  // Schalter und Steckdosen
  for (const [x, y, z, s] of [[DOOR.x + 0.76, 1.2, z0 + 0.03, 0], [x1 - 0.03, 0.3, cz + 0.5, 1], [x1 - 0.03, 0.3, cz + 0.59, 1]]) k.add('plastic', A.rbox(s ? 0.012 : 0.085, 0.085, s ? 0.085 : 0.012, 0.003, '#e4e2dc', x, y, z));

  // Schmutzfangmatte
  k.add('rubber', A.rbox(1.5, 0.014, 0.9, 0.004, '#2b2c2d', DOOR.x, 0.007, 0.15));

  k.build(g);
  const light = A.mesh(A.merged(scallops), scallopMat(), false);
  light.receiveShadow = false;
  light.renderOrder = 1;
  light.userData.ownGeometry = true;
  g.add(light);

  // Tür mit Schild
  const door = new THREE.Group();
  door.position.set(DOOR.x - 0.58, 0, z0 - 0.1);
  kit().put('door').build(door);
  const pane = A.mesh(A.cache('g:doorpane', () => new THREE.PlaneGeometry(1.01, 2.12)), A.glass(), false);
  pane.position.set(0.58, 1.265, 0);
  pane.renderOrder = 2;
  door.add(pane);
  const signs = [1, -1].map((side) => {
    const holder = new THREE.Group();
    holder.position.set(0.56, 1.62, side * 0.012);
    holder.rotation.y = side > 0 ? 0 : Math.PI;
    door.add(holder);
    return holder;
  });
  const doorHit = A.hitbox(1.16, 2.4, 0.16, 0.58, 1.2, 0, { type: 'sign', id: 'sign' });
  door.add(doorHit);
  pick.push(doorHit);
  g.add(door);

  return { group: g, pick, door, signs, storageContent, hall };
}

// Theke: Felder x=7, z=1..3; Kundschaft steht bei kleinerem x
function buildCounter(g, k, pick, H) {
  k.put('counter', { x: 7, z: 2 });
  for (let i = 0; i < 44; i++) k.add('oak', A.box(0.022, 0.86, 0.042, i % 3 ? '#efe0c8' : '#dccbb0', 6.7, 0.525, 0.575 + i * 0.0663)); // Lattenfront
  k.add('glow', A.box(0.01, 0.01, 2.8, '#ffdcae', 6.735, 0.085, 2));
  for (const z of [1.0, 2.0, 3.0]) pendant(k, 6.95, 2.32, z, H);
  SETS.forEach((_, i) => {
    const m = productModel('pack' + (i + 1));
    const row = new THREE.InstancedMesh(m.geo, m.mat, 3);
    const o = new THREE.Object3D();
    for (let n = 0; n < 3; n++) {
      o.position.set(6.755 + n * 0.09, 1.07 + n * 0.036, 0.71 + i * 0.21);
      o.rotation.set(0, -Math.PI / 2, 0.12, 'YXZ');
      o.updateMatrix();
      row.setMatrixAt(n, o.matrix);
    }
    row.castShadow = row.receiveShadow = true;
    g.add(row);
  });
  const shadow = A.blob(0.8, 3.0, 0.45);
  shadow.position.x = 7; shadow.position.z = 2;
  g.add(shadow);

  const screen = (draw, sw, sh, x, y, z, ry, px = 512) => {
    const s = A.label(sw, sh, px, draw);
    s.position.set(x, y, z);
    s.rotation.y = ry;
    g.add(s);
  };
  screen((ctx, cw, ch) => {
    ctx.fillStyle = '#12171b'; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#1d252b'; ctx.fillRect(0, 0, cw * 0.62, ch);
    A.text(ctx, 'Kasse 1', cw * 0.31, 34, 26, '#c9d2d6', cw);
    for (let i = 0; i < 12; i++) { ctx.fillStyle = i === 11 ? '#2f7a56' : '#2c373e'; ctx.fillRect(cw * 0.66 + (i % 3) * 56, 20 + Math.floor(i / 3) * 72, 50, 64); A.text(ctx, i === 11 ? '✓' : String((i + 1) % 11), cw * 0.66 + (i % 3) * 56 + 25, 52 + Math.floor(i / 3) * 72, 24, '#dfe5e7'); }
    A.text(ctx, 'Bereit', cw * 0.31, ch * 0.52, 44, '#e8ecec', cw);
    A.text(ctx, 'E  Kunden bedienen', cw * 0.31, ch * 0.8, 22, '#8fa0a8', cw * 0.55, '400');
  }, 0.376, 0.246, 6.9995, 1.37, 2.0, Math.PI / 2);
  screen((ctx, cw, ch) => {
    ctx.fillStyle = '#12171b'; ctx.fillRect(0, 0, cw, ch);
    A.text(ctx, 'Willkommen', cw / 2, ch / 2, 34, '#dfe5e7', cw - 30, '500');
  }, 0.204, 0.124, 6.9245, 1.34, 2.0, -Math.PI / 2, 256);
  screen((ctx, cw, ch) => {
    ctx.fillStyle = '#e6e7e6'; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#27313a'; ctx.fillRect(0, 0, cw, 34); ctx.fillStyle = '#d3d6d6'; ctx.fillRect(0, 34, 104, ch);
    A.text(ctx, 'Großhandel · Bestellung & Sammlung', cw / 2, 18, 18, '#e6eaec', cw - 20, '500');
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i ? '#b9bec0' : '#4f6b7c'; ctx.fillRect(12, 50 + i * 30, 80, 16); }
    for (let i = 0; i < 6; i++) {
      const x = 120 + (i % 3) * 128, y = 48 + Math.floor(i / 3) * 122;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 116, 110);
      ctx.fillStyle = SETS[i % 3].color; ctx.globalAlpha = 0.75; ctx.fillRect(x + 32, y + 8, 52, 62); ctx.globalAlpha = 1;
      ctx.fillStyle = '#7f878b'; ctx.fillRect(x + 10, y + 78, 72, 7); ctx.fillStyle = '#2f7a56'; ctx.fillRect(x + 10, y + 91, 40, 10);
    }
  }, 0.636, 0.356, 6.9045, 1.42, 3.05, Math.PI / 2);

  const counterT = { type: 'counter', id: 'counter' };
  const pcT = { type: 'computer', id: 'computer' };
  for (const h of [
    A.hitbox(0.86, 1.0, 3.08, 7, 0.5, 2, counterT), A.hitbox(0.5, 0.6, 0.75, 7, 1.3, 2.15, counterT),
    A.hitbox(0.55, 0.62, 0.95, 7, 1.32, 2.98, pcT),
  ]) { g.add(h); pick.push(h); }
}

export function signFace(open) {
  return A.label(0.5, 0.24, 320, (ctx, w, h) => {
    ctx.fillStyle = open ? '#2c5a45' : '#5a2f2b'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(236,232,222,.55)'; ctx.lineWidth = 2; ctx.strokeRect(9, 9, w - 18, h - 18);
    A.text(ctx, open ? 'GEÖFFNET' : 'GESCHLOSSEN', w / 2, h / 2 + 2, open ? 48 : 38, '#ece8de', w - 40);
  });
}

// Ein Karton je 12 Stück; füllt zuerst die Halle, dann die Nische hinter der Kasse
export function buildStorageStock(group, storage) {
  const slots = group.userData.slots;
  let n = 0;
  for (const [id, count] of Object.entries(storage)) {
    const many = Math.min(Math.ceil(count / 12), slots.length - n);
    if (many <= 0) continue;
    const m = new THREE.InstancedMesh(cartonGeo(), cartonMaterial(id), many);
    for (let i = 0; i < many; i++) m.setMatrixAt(i, slots[n++]);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false; // Kartons stehen in zwei Räumen
    group.add(m);
  }
}

// ---------- Licht ----------
// [Minute, Himmel, Sonnenfarbe, Sonne, Umgebung, Lampen, Nacht 0..1]
const DAY = [
  [540, 0x9fbcd2, 0xffe3c0, 5.5, 1.0, 0.8, 0],
  [720, 0x8fb3cf, 0xfff4e4, 6.5, 1.05, 0.7, 0],
  [930, 0x98b7cc, 0xffecd0, 6.0, 1.0, 0.85, 0],
  [1050, 0xc9a48a, 0xffb478, 4.5, 0.72, 1.15, 0.35],
  [1140, 0x232630, 0x8091c0, 0.35, 0.34, 1.5, 1],
];
export function createLights(scene, renderer) {
  RectAreaLightUniformsLib.init();
  const freeEnv = loadEnvironment(renderer, scene);
  const hemi = new THREE.HemisphereLight(0xf2f4f7, 0xb09a80, 1);
  // Sonne: scheint nur durch Fenster und Tür. Deckenlicht: weiche Schatten unter allem im Raum.
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  const top = new THREE.DirectionalLight(0xfff0dc, 1);
  for (const [l, radius] of [[sun, 2], [top, 8]]) {
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.025;
    l.shadow.radius = radius;
    l.shadow.autoUpdate = false;
  }
  top.shadow.camera.up.set(0, 0, 1); // Licht fällt fast senkrecht: sonst läge die Schattenkarte schräg zum Raum
  const lamps = [0, 1, 2, 3].map(() => new THREE.SpotLight(0xffd9ae, 1, 9, 1.15, 1, 1.6));
  const desk = new THREE.PointLight(0xffd2a0, 1, 4.5, 2);
  desk.position.set(6.95, 2.12, 1.5); // zwischen zwei Schirmen, sonst überstrahlt einer
  const hall = new THREE.PointLight(0xe9f0f5, 0, 14, 1.2);
  // Himmelslicht durch die Schaufenster
  const panes = [[1.1, 2.2], [5.15, 2.5], [11.25, 2.3]].map(([x, w]) => {
    const l = new THREE.RectAreaLight(0xffffff, 1, w, 2);
    l.position.set(x, 1.6, -0.56);
    l.lookAt(x, 1.35, 6);
    return l;
  });
  scene.add(hemi, sun, sun.target, top, top.target, desk, hall, ...lamps, ...lamps.map((l) => l.target), ...panes);
  scene.background = new THREE.Color();
  // Unsichtbares Dach samt verlängerter Vorderwand hält die Sonne draußen; liegt über dem Deckenlicht
  const blockers = new THREE.Mesh(A.merged([
    A.box(60, 0.1, 40, '#000', 8, 8, 19.4), A.box(60, 8 - HEIGHT, 0.1, '#000', 8, (8 + HEIGHT) / 2, -0.55),
    A.box(20, 8, 0.1, '#000', -10.5, 4, -0.55), A.box(2.1, 2.45, 0.1, '#000', 8.4, 1.22, -1.3),
  ]), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
  blockers.castShadow = true;
  blockers.frustumCulled = false;
  scene.add(blockers);
  const a = new THREE.Color(), b = new THREE.Color();
  let high = true, frame = 0, wide = false, hallLevel = 0;

  const refresh = () => { sun.shadow.needsUpdate = top.shadow.needsUpdate = true; };
  return {
    refresh,
    setQuality(v) {
      high = v;
      sun.visible = v; // ohne Schattenkarte schiene sie durch die Wände
      top.castShadow = sun.castShadow = v;
      lamps[2].visible = lamps[3].visible = desk.visible = v;
      panes.forEach((p, i) => { p.visible = v && (i < 2 || wide); });
      refresh();
    },
    fit(expansion, warehouse = 0) {
      const { w, d } = EXPANSIONS[expansion];
      // Schattenkarten schließen die Lagerhalle ein, sonst läge sie voll in der Sonne
      const x0 = warehouse ? HALLS[warehouse].x0 : -0.5, half = (w - 0.5 - x0) / 2;
      const r = Math.hypot(half, d / 2) + 0.6;
      Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 45 });
      Object.assign(top.shadow.camera, { left: -half - 0.8, right: half + 0.8, top: d / 2 + 0.8, bottom: -d / 2 - 0.8, near: 2.2, far: 9 }); // near: Rohr, Schienen und Pendel werfen keine Streifen
      sun.shadow.camera.updateProjectionMatrix();
      top.shadow.camera.updateProjectionMatrix();
      const cx = x0 + half, cz = (d - 1) / 2;
      sun.target.position.set(cx, 0, cz);
      top.target.position.set(cx, 0, cz);
      top.position.set(cx + 0.35, 5.2, cz + 0.5);
      lamps.forEach((l, i) => {
        l.position.set(w * (i % 2 ? 0.74 : 0.26) - 0.5, 3.6, d * (i < 2 ? 0.27 : 0.73) - 0.5);
        l.target.position.set(l.position.x, 0, l.position.z);
      });
      wide = w > 10;
      panes[2].width = Math.max(1, w - 11.1);
      panes[2].position.x = (10.1 + w - 1) / 2;
      panes[2].visible = high && wide;
      hallLevel = warehouse;
      if (warehouse) hall.position.set((HALLS[warehouse].x0 + HALL_X1) / 2, 2.7, HALLS[warehouse].z1 / 2);
      refresh();
    },
    update(minute, street) {
      // Schattenkarten nur jedes vierte Bild erneuern, abwechselnd: bei Fußgängern kaum sichtbar
      if (high && ++frame % 4 === 0) (frame % 8 ? sun : top).shadow.needsUpdate = true;
      let i = DAY.findIndex((k) => k[0] >= minute);
      if (i < 0) i = DAY.length - 1;
      const lo = DAY[Math.max(0, i - 1)], hi = DAY[i];
      const t = hi[0] === lo[0] ? 1 : THREE.MathUtils.clamp((minute - lo[0]) / (hi[0] - lo[0]), 0, 1);
      const lerp = (k) => lo[k] + (hi[k] - lo[k]) * t;
      scene.background.copy(a.setHex(lo[1])).lerp(b.setHex(hi[1]), t);
      sun.color.copy(a.setHex(lo[2])).lerp(b.setHex(hi[2]), t);
      sun.intensity = lerp(3);
      const amb = lerp(4), lamp = lerp(5), night = lerp(6);
      hemi.intensity = (0.3 + amb * 0.35) * (high ? 1 : 1.5);
      scene.environmentIntensity = 0.12 + amb * 0.3;
      top.intensity = 0.8 + lamp * 0.5;
      for (const l of lamps) l.intensity = lamp * (high ? 15 : 24);
      desk.intensity = lamp * 4;
      hall.intensity = hallLevel ? 9 : 0;
      for (const p of panes) { p.color.copy(scene.background).lerp(a.setHex(0xffffff), 0.5); p.intensity = amb * (1 - night) * 3.2 + 0.05; }
      scallopMat().color.setScalar(0.1 + lamp * 0.2);
      const day = THREE.MathUtils.clamp((minute - 540) / 600, 0, 1);
      sun.position.set(sun.target.position.x + (day - 0.5) * 16, 10.5 - day * 2.5, sun.target.position.z - 15);
      street.setNight(night, scene.background);
    },
    dispose() { freeEnv(); blockers.geometry.dispose(); blockers.material.dispose(); sun.dispose(); top.dispose(); },
  };
}
