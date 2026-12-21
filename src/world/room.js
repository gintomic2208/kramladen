// Hülle, Einbauten (Theke, Lager, Tür), Wandschmuck und Licht. Die Straße steht in street.js.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DOOR, EXPANSIONS } from '../sim/constants.js';
import { GAME, SETS } from '../data/cards.js';
import * as A from './assets.js';
import { monsterCanvas, cartonGeo, cartonMaterial, productModel } from './furniture.js';
import { piece, model } from './models.js';

export const HEIGHT = 3.9;
const WOOD = '#d79a5b', WOOD_L = '#ecc48e', CREAM = '#fff3dc', DARK = '#3a3547';
const PARTY = ['#ff6b4a', '#ffc93c', '#2fb5a8', '#4a8fe7', '#c55fc9', '#ff8fab'];

const rnd = (i) => Math.abs(Math.sin(i * 91.7 + 1.3) * 4375.5) % 1;

function tiled(name, w, h, draw, options, relief) {
  return A.cache('m:tile:' + name, () => {
    const m = A.std({ map: A.texture(A.canvas(w, h, draw), true), ...options });
    if (relief) {
      m.bumpMap = A.texture(A.canvas(w, h, relief), true);
      m.bumpMap.colorSpace = THREE.NoColorSpace;
    }
    return m;
  });
}

// Fischgrät: Reihe r = 4 Zellen waagrechtes Brett, dann 4 Zellen senkrechte Bretter; Kachel 16×16 Zellen
function herringbone(ctx, paint) {
  const c = 64, n = 4, cells = 16;
  for (let k = 0; k < cells; k++) for (let m = 0; m < 2; m++) {
    const x = k + m * n * 2;
    for (const [px, py, w, h, id] of [[x, k, n, 1, k * 4 + m], [x + n, k - n + 1, 1, n, k * 4 + m + 2]]) {
      const bx = ((px % cells) + cells) % cells, by = ((py % cells) + cells) % cells;
      for (const ox of [0, -cells]) for (const oy of [0, -cells]) {
        ctx.save();
        ctx.beginPath(); ctx.rect((bx + ox) * c, (by + oy) * c, w * c, h * c); ctx.clip();
        ctx.translate((bx + ox) * c, (by + oy) * c);
        if (h > w) { ctx.translate(c, 0); ctx.rotate(Math.PI / 2); }
        paint(n * c, c, id);
        ctx.restore();
      }
    }
  }
}
const floorMat = () => tiled('floor', 1024, 1024, (ctx) => herringbone(ctx, (w, h, id) => {
  ctx.fillStyle = `hsl(${31 + rnd(id) * 5}, ${52 + rnd(id + 7) * 12}%, ${57 + rnd(id + 3) * 9}%)`;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) {
    const y = rnd(id * 9 + i) * h;
    ctx.strokeStyle = `rgba(140,85,40,${0.07 + rnd(i + id) * 0.13})`;
    ctx.lineWidth = 1 + rnd(i * 3 + id) * 2;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(w * 0.3, y + 9 * rnd(i) - 4, w * 0.7, y - 7 * rnd(id), w, y + 3); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,245,220,.35)'; ctx.fillRect(0, 1.5, w, 1.5);
  ctx.fillStyle = 'rgba(95,50,20,.5)'; ctx.fillRect(0, 0, w, 1.5); ctx.fillRect(0, 0, 1.5, h);
}), { roughness: 0.42, bumpScale: 0.6 }, (ctx) => herringbone(ctx, (w, h) => {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#999'; ctx.fillRect(1, 1, w - 2, h - 2);
  ctx.fillStyle = '#fff'; ctx.fillRect(3, 3, w - 6, h - 6);
}));

const DADO = 1.18; // Höhe der Holzvertäfelung
// Kachel = 1 m breit, v = ganze Raumhöhe
const wallMat = (accent) => tiled('wall' + accent, 256, 1024, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  const [hi, lo] = accent ? ['#8fd3cd', '#b9e8df'] : ['#f8e6cb', '#fff6e6'];
  g.addColorStop(0, hi); g.addColorStop(0.35, lo);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // Tapete: kleine Sterne und Rauten
  ctx.fillStyle = accent ? 'rgba(255,255,255,.4)' : 'rgba(240,170,110,.3)';
  for (let y = 0, r = 0; y < h; y += 64, r++) for (let x = r % 2 ? 0 : 64; x <= w; x += 128) {
    const s = r % 2 ? 11 : 6;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) ctx.lineTo(x + Math.sin(i * Math.PI / 4) * (i % 2 ? s * 0.38 : s), y + 20 + Math.cos(i * Math.PI / 4) * (i % 2 ? s * 0.38 : s));
    ctx.fill();
  }
  const y0 = h * (1 - DADO / HEIGHT);
  ctx.fillStyle = '#35a79f'; ctx.fillRect(0, y0, w, h - y0);
  // Kassetten mit Licht- und Schattenkante
  for (const x of [0, w / 2]) {
    const px = x + 14, py = y0 + 38, pw = w / 2 - 28, ph = h - y0 - 100;
    ctx.fillStyle = '#1f7f7a'; ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#7ad6cb'; ctx.fillRect(px + 5, py + 5, pw - 5, ph - 5);
    const i = ctx.createLinearGradient(0, py, 0, py + ph);
    i.addColorStop(0, '#3bb1a8'); i.addColorStop(1, '#2d968f');
    ctx.fillStyle = i; ctx.fillRect(px + 5, py + 5, pw - 10, ph - 10);
  }
  const sh = ctx.createLinearGradient(0, y0, 0, y0 + 26);
  sh.addColorStop(0, 'rgba(10,50,50,.45)'); sh.addColorStop(1, 'rgba(10,50,50,0)');
  ctx.fillStyle = sh; ctx.fillRect(0, y0, w, 26);
}, { roughness: 0.75 });
const ceilMat = () => tiled('ceil', 256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) {
    ctx.fillStyle = 'rgba(190,150,110,.45)'; ctx.fillRect(x, 0, 3, h);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 3, 0, 3, h);
  }
}, { roughness: 0.9, emissive: 0x4a443c });

// Ebene mit UVs in Metern
function sheet(group, material, w, h, uvW, uvH, x, y, z, rx = 0, ry = 0) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvW, uv.getY(i) * uvH);
  const m = A.mesh(g, material, false);
  m.userData.ownGeometry = true;
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0, 'YXZ');
  group.add(m);
  return m;
}
// Wandstück, das nur die Höhe [y0,y1] abdeckt (UV passend zur ganzen Wand)
function wall(group, x0, x1, y0, y1, x, z, ry, accent = '') {
  const len = x1 - x0;
  const m = sheet(group, wallMat(accent), len, y1 - y0, len, 1, x, (y0 + y1) / 2, z, 0, ry);
  const uv = m.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) ? y1 / HEIGHT : y0 / HEIGHT);
  return m;
}
export const own = (group, parts, shadow = false, material = A.vmat()) => {
  const m = A.mesh(A.merged(parts), material, shadow);
  m.userData.ownGeometry = true;
  group.add(m);
  return m;
};

// Dunkle Verläufe in den Raumkanten; ein einziger Draw-Call
function edgeShade(group, x0, x1, z0, z1, H) {
  const pos = [], col = [], normal = [];
  // Kante a→b, d = Richtung, in die der Verlauf ausläuft
  const strip = (a, b, d, alpha) => {
    const p = [a, b, b.map((v, i) => v + d[i]), a.map((v, i) => v + d[i])];
    const al = [alpha, alpha, 0, 0];
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); col.push(0.16, 0.07, 0.12, al[i]); normal.push(0, 1, 0); }
  };
  const e = 0.012, f = 0.7, c = 0.45;
  const a0 = x0 + e, a1 = x1 - e, b0 = z0 + e, b1 = z1 - e;
  for (const [y, al, l] of [[0.006, 0.42, f], [H - e, 0.2, f]]) {
    strip([x0, y, z0], [x1, y, z0], [0, 0, l], al); strip([x0, y, z1], [x1, y, z1], [0, 0, -l], al);
    strip([x0, y, z0], [x0, y, z1], [l, 0, 0], al); strip([x1, y, z0], [x1, y, z1], [-l, 0, 0], al);
  }
  for (const [x, dx] of [[a0, c], [a1, -c]]) for (const [z, dz] of [[b0, c], [b1, -c]]) {
    strip([x, 0, z], [x, H, z], [dx, 0, 0], 0.2); strip([x, 0, z], [x, H, z], [0, 0, dz], 0.2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const m = new THREE.Mesh(g, A.cache('m:edge', () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })));
  m.userData.ownGeometry = true;
  m.renderOrder = 1;
  group.add(m);
}

// ---------- Wandschmuck ----------
const POSTERS = [
  [33, 'Neu eingetroffen', '#ffb52e', '#ff7a3d'], [70, 'Turniertag', '#7a5cff', '#4030b8'], [52, 'Alle sammeln!', '#31c6b4', '#128a93'],
  [34, 'Seltene Funde', '#ff7d9c', '#d33d77'], [105, 'Tausch mit!', '#5aa9ff', '#2a62d0'], [15, 'Frisch gemischt', '#9ad64f', '#3f9a45'],
];
function posterMat(i) {
  const [card, title, c1, c2] = POSTERS[i % POSTERS.length];
  return A.cache('m:poster:' + (i % POSTERS.length), () => A.std({ roughness: 0.5, map: A.texture(A.canvas(384, 528, (ctx, w, h) => {
    const cy = h * 0.47;
    const g = ctx.createRadialGradient(w / 2, cy, 20, w / 2, cy, h * 0.65);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(w / 2, cy); ctx.lineTo(w / 2 + Math.cos(a) * h, cy + Math.sin(a) * h);
      ctx.lineTo(w / 2 + Math.cos(a + 0.22) * h, cy + Math.sin(a + 0.22) * h); ctx.fill();
    }
    ctx.fillStyle = 'rgba(40,10,50,.28)'; ctx.beginPath(); ctx.ellipse(w / 2, cy + 148, 120, 20, 0, 0, 7); ctx.fill();
    ctx.drawImage(monsterCanvas(card, 384), w / 2 - 160, cy - 165, 320, 320);
    A.text(ctx, title, w / 2, 48, 44, '#fff', w - 40);
    ctx.fillStyle = '#fff8e8'; ctx.fillRect(0, h - 78, w, 78);
    A.text(ctx, GAME.tcgName.toUpperCase(), w / 2, h - 38, 46, c2, w - 50);
  })) }));
}

const onWall = (parts, x, y, z, ry) => {
  const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  parts.forEach((p) => p.applyMatrix4(m));
  return parts;
};
const critter = (x, y, z, c, s = 0.8) => piece('critter', { tint: { fur: c }, x, y, z, s });

const haloMat = (size, color) => A.cache('m:halo:' + size, () => new THREE.PointsMaterial({
  size, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  map: A.cache('t:halo', () => A.texture(A.canvas(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.25, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  }))),
}));
function halos(group, points, size, color) {
  const m = new THREE.Points(new THREE.BufferGeometry().setFromPoints(points), haloMat(size, color));
  m.userData.ownGeometry = true;
  group.add(m);
}

export function buildRoom(expansion) {
  const size = EXPANSIONS[expansion];
  const x0 = -0.5, x1 = size.w - 0.5, z0 = -0.5, z1 = size.d - 0.5;
  const w = size.w, d = size.d, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = HEIGHT;
  const g = new THREE.Group();
  const pick = [];

  sheet(g, floorMat(), w, d, w / 1.9, d / 1.9, cx, 0, cz, -Math.PI / 2);
  sheet(g, ceilMat(), w, d, w, d, cx, H, cz, Math.PI / 2);
  wall(g, x0, x1, 0, H, cx, z1, Math.PI, 'blau');
  wall(g, z0, z1, 0, H, x0, cz, Math.PI / 2);
  wall(g, z0, z1, 0, H, x1, cz, -Math.PI / 2);
  edgeShade(g, x0, x1, z0, z1, H);

  // Vorderwand: Schaufenster links/rechts der Tür, Lagernische hinter der Kasse
  const openings = [
    { a: 0.0, b: 2.2, y0: 0.6, y1: 2.6, kind: 'window' },
    { a: DOOR.x - 0.62, b: DOOR.x + 0.62, y0: 0, y1: 2.45, kind: 'door' },
    { a: 3.9, b: 6.4, y0: 0.6, y1: 2.6, kind: 'window' },
    { a: 7.35, b: 9.45, y0: 0, y1: 2.45, kind: 'alcove' },
    ...(w > 10 ? [{ a: 10.1, b: x1 - 0.5, y0: 0.6, y1: 2.6, kind: 'window' }] : []),
  ];
  let at = x0;
  // Die Vorderwand wirft Schatten: Sonne fällt nur durch die Fenster
  const solid = (a, b, y0, y1) => { if (b - a > 0.01) wall(g, a, b, y0, y1, (a + b) / 2, z0, 0).castShadow = true; };
  const trim = [], glow = [], gold = [], small = [], big = [];
  for (const o of openings) {
    solid(at, o.a, 0, H);
    solid(o.a, o.b, o.y1, H);
    if (o.y0 > 0) solid(o.a, o.b, 0, o.y0);
    at = o.b;
    const mid = (o.a + o.b) / 2, ow = o.b - o.a;
    const frame = CREAM;
    trim.push(A.rbox(ow + 0.24, 0.14, 0.2, 0.03, frame, mid, o.y1 + 0.03, z0));
    for (const x of [o.a, o.b]) trim.push(A.rbox(0.12, o.y1 - o.y0, 0.18, 0.025, frame, x, (o.y0 + o.y1) / 2, z0));
    if (o.kind === 'window') {
      trim.push(A.rbox(ow + 0.3, 0.09, 0.4, 0.03, WOOD, mid, o.y0, z0 + 0.06));
      trim.push(A.box(0.05, o.y1 - o.y0, 0.07, frame, mid, (o.y0 + o.y1) / 2, z0));
      trim.push(A.box(ow, 0.05, 0.07, frame, mid, 2.08, z0));
      const pane = A.mesh(A.cache(`g:pane:${ow.toFixed(2)}`, () => new THREE.PlaneGeometry(ow, o.y1 - o.y0)), A.glass(), false);
      pane.position.set(mid, (o.y0 + o.y1) / 2, z0);
      g.add(pane);
      pick.push(pane);
      // Fensterbrett: Blumentopf, Figur, Schachteln
      trim.push(critter(o.a + 0.45, o.y0 + 0.05, z0 + 0.12, PARTY[Math.round(o.a) % 6]));
      trim.push(...[0, 1, 2].map((i) => A.rbox(0.26 - i * 0.05, 0.09, 0.16, 0.012, PARTY[(i + Math.round(o.b)) % 6], o.b - 0.4, o.y0 + 0.09 + i * 0.09, z0 + 0.12, 0, i * 0.2)));
      trim.push(piece('ivy', { x: mid + 0.35, y: o.y0 + 0.125, z: z0 + 0.12, ry: o.a }));
      // Lichterkette
      const n = Math.round(ow / 0.24);
      let px, py;
      for (let i = 0; i <= n; i++) {
        const x = o.a + (ow * i) / n, y = o.y1 - 0.02 - Math.abs(Math.sin((i / n) * Math.PI * 2)) * 0.2;
        if (i) trim.push(A.box(Math.hypot(x - px, y - py), 0.008, 0.008, DARK, (x + px) / 2, (y + py) / 2 + 0.03, z0 + 0.14, 0, 0, Math.atan2(y - py, x - px)));
        glow.push(A.ball(0.024, ['#ffe08a', '#ff9d7a', '#a8f0e0', '#ffc2dd'][i % 4], x, y, z0 + 0.14, 1, 1.2, 1, 1));
        small.push(new THREE.Vector3(x, y, z0 + 0.15));
        px = x; py = y;
      }
    }
  }
  solid(at, x1, 0, H);

  // Lagernische
  const ax = 8.4;
  trim.push(piece('rack', { x: ax, z: z0 }));
  glow.push(piece('rack', { cls: 'glow', x: ax, z: z0 }));
  const lager = A.label(1.0, 0.27, 256, (ctx, cw, ch) => {
    ctx.fillStyle = '#ffc93c'; ctx.beginPath(); ctx.roundRect(0, 0, cw, ch, 20); ctx.fill();
    ctx.strokeStyle = '#fff3dc'; ctx.lineWidth = 5; ctx.beginPath(); ctx.roundRect(6, 6, cw - 12, ch - 12, 15); ctx.stroke();
    A.text(ctx, 'LAGER', cw / 2, ch / 2 + 2, 46, '#4a2f55');
  });
  lager.position.set(ax, 2.76, z0 + 0.03);
  g.add(lager);
  const storageHit = A.hitbox(2.1, 2.5, 0.6, ax, 1.25, z0 - 0.3, { type: 'storage', id: 'storage' });
  g.add(storageHit);
  pick.push(storageHit);
  const storageContent = new THREE.Group();
  g.add(storageContent);

  buildCounter(g, trim, glow, pick);

  // Leisten: Decke, Vertäfelung, Sockel
  for (const [y, h, t, c] of [[H - 0.09, 0.18, 0.1, CREAM], [DADO, 0.07, 0.07, CREAM], [0.09, 0.18, 0.05, CREAM]]) {
    trim.push(A.box(w, h, t, c, cx, y, z1 - t / 2), A.box(t, h, d, c, x0 + t / 2, y, cz), A.box(t, h, d, c, x1 - t / 2, y, cz));
    if (y > 2) trim.push(A.box(w, h, t, c, cx, y, z0 + t / 2));
  }
  // Deckenbalken
  const beams = Math.round(d / 3);
  for (let i = 0; i < beams; i++) trim.push(A.box(w, 0.2, 0.2, WOOD_L, cx, H - 0.1, z0 + (d / beams) * (i + 0.5)));

  // Pendelleuchten; ein bis zwei Reihen je nach Raum
  const nx = Math.round(w / 3.3), nz = beams;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + (w / nx) * (i + 0.5), z = z0 + (d / nz) * (j + 0.5), c = PARTY[(i + j * 2) % 4];
    trim.push(piece('lamp', { tint: { shade: c }, x, y: H - 0.18, z, s: 1.1 }));
    glow.push(piece('lamp', { cls: 'glow', x, y: H - 0.18, z, s: 1.1 }));
    big.push(new THREE.Vector3(x, H - 0.95, z));
  }

  // Wimpelketten quer durch den Raum
  for (const [k, z] of [z0 + d * 0.33, z0 + d * 0.67].entries()) {
    const n = Math.round(w / 0.42), y = (t) => H - 0.34 - Math.sin(t * Math.PI * 2 - Math.PI / 2) * 0.17 - 0.17;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + w * t, slope = ((y(t + 0.5 / n) - y(t - 0.5 / n)) * n) / w;
      trim.push(A.box(w / n + 0.02, 0.01, 0.01, CREAM, x, y(t), z, 0, 0, Math.atan(slope)));
      trim.push(A.part(new THREE.CylinderGeometry(0.17, 0.17, 0.008, 3).rotateX(Math.PI / 2).rotateZ(0), PARTY[(i + k * 2) % 6], x, y(t) - 0.09, z, 0, 0, Math.PI));
    }
  }

  // Seitenwände: abwechselnd Poster und Kramborde
  const decorate = (length, place) => {
    const n = Math.floor(length / 1.95);
    for (let i = 0; i < n; i++) place(-length / 2 + (length / n) * (i + 0.5), i);
  };
  const hang = (i, x, z, ry, shelf) => {
    if (shelf) {
      trim.push(...onWall([piece('wallshelf'), critter(-0.12, 0, 0.13, PARTY[(i + 3) % 6]), critter(0.6, 0, 0.13, PARTY[(i + 1) % 6], 0.65), piece('trophy', { x: -0.3, z: 0.13 })], x, 2.3, z, ry));
      gold.push(...onWall([piece('trophy', { cls: 'metal', x: -0.3, z: 0.13 })], x, 2.3, z, ry));
      return;
    }
    trim.push(...onWall([A.rbox(0.98, 1.32, 0.05, 0.015, i % 2 ? WOOD : CREAM, 0, 0, 0.025)], x, 2.35, z, ry));
    const p = A.mesh(A.cache('g:poster', () => new THREE.PlaneGeometry(0.87, 1.2)), posterMat(i), false);
    p.position.set(x + Math.sin(ry) * 0.055, 2.35, z + Math.cos(ry) * 0.055);
    p.rotation.y = ry;
    g.add(p);
  };
  decorate(d, (s, i) => {
    hang(i, x0, cz + s, Math.PI / 2, i % 2);
    hang(i + 3, x1, cz + s, -Math.PI / 2, i % 2 === 0);
  });
  const signW = 4.3;
  for (const side of [-1, 1]) {
    const len = (w - signW) / 2 - 0.2;
    const n = Math.max(1, Math.floor(len / 1.8));
    for (let i = 0; i < n; i++) hang(i * 2 + (side > 0 ? 5 : 2), cx + side * (signW / 2 + 0.2 + (len / n) * (i + 0.5)), z1, Math.PI, i % 2 === 0);
  }

  // Ladenschild mit Glühbirnenrahmen
  const sy = 2.72, sh = 0.98;
  trim.push(A.rbox(signW, sh, 0.12, 0.05, '#ff6b4a', cx, sy, z1 - 0.07), A.rbox(signW - 0.26, sh - 0.26, 0.04, 0.02, '#fff3dc', cx, sy, z1 - 0.14));
  const bulb = (x, y) => { glow.push(A.ball(0.032, '#fff0b8', x, y, z1 - 0.14, 1, 1, 1, 1)); small.push(new THREE.Vector3(x, y, z1 - 0.17)); };
  for (let i = 0; i <= 18; i++) for (const s of [-1, 1]) bulb(cx + (i / 18 - 0.5) * (signW - 0.13), sy + s * (sh / 2 - 0.065));
  for (const s of [-1, 1]) for (let i = 1; i < 4; i++) bulb(cx + s * (signW / 2 - 0.065), sy + (i / 4 - 0.5) * (sh - 0.13));
  const banner = A.label(signW - 0.3, sh - 0.3, 1024, (ctx, cw, ch) => {
    ctx.fillStyle = '#fff3dc'; ctx.fillRect(0, 0, cw, ch);
    ctx.lineJoin = 'round';
    for (const [dx, c] of [[5, '#ffc93c'], [0, '#d63f35']]) A.text(ctx, GAME.title.toUpperCase(), cw / 2 + dx, ch * 0.42 + dx, 122, c, cw - 200);
    A.text(ctx, `${GAME.tcgName} · Booster · Spieltische`, cw / 2, ch * 0.85, 34, '#1d8a84', cw - 80);
    for (const x of [58, cw - 58]) A.text(ctx, '✦', x, ch * 0.42, 74, '#ffb52e');
  });
  banner.position.set(cx, sy, z1 - 0.163);
  banner.rotation.y = Math.PI;
  g.add(banner);

  // Uhr über der Tür, Hängepflanzen in den vorderen Ecken
  trim.push(piece('clock', { x: DOOR.x, y: 3.0, z: z0 }));
  for (const [x, z] of [[x0 + 0.42, z0 + 0.45], [6.88, z0 + 0.35], [x1 - 0.42, z1 - 0.45]]) {
    trim.push(piece('ivy', { x, y: 2.85, z, s: 1.5, ry: x }), A.cyl(0.006, 0.006, H - 2.93, 5, CREAM, x, (H + 2.93) / 2, z));
  }

  // Teppiche
  const rug = (name, geo, draw, cw, ch) => A.mesh(A.cache('g:rug:' + name, geo), A.cache('m:rug:' + name, () =>
    A.std({ map: A.texture(A.canvas(cw, ch, draw)), roughness: 1, alphaTest: 0.5 })), false);
  const round = rug('round', () => new THREE.CircleGeometry(1.75, 48).rotateX(-Math.PI / 2).rotateY(Math.PI), (ctx, cw) => {
    const m = cw / 2;
    const ring = (r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(m, m, r * m, 0, 7); ctx.fill(); };
    ring(1, '#e2573f'); ring(0.95, '#fff0d6'); ring(0.9, '#2f9f98'); ring(0.7, '#fff0d6'); ring(0.67, '#ffc548');
    ctx.fillStyle = '#ffdf8f';
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; ctx.beginPath(); ctx.arc(m + Math.cos(a) * m * 0.8, m + Math.sin(a) * m * 0.8, m * 0.035, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#e2573f';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) ctx.lineTo(m + Math.sin(i * Math.PI / 8) * m * (i % 2 ? 0.3 : 0.6), m + Math.cos(i * Math.PI / 8) * m * (i % 2 ? 0.3 : 0.6));
    ctx.fill();
    ring(0.24, '#fff0d6'); ring(0.2, '#2f9f98');
    ctx.fillStyle = 'rgba(60,20,20,.06)';
    for (let y = 0; y < cw; y += 6) ctx.fillRect(0, y, cw, 2);
  }, 768, 768);
  round.position.set(Math.min(cx, 4) - 0.5 + (w > 10 ? 1 : 0), 0.008, cz + 0.4);
  const mat = rug('mat', () => new THREE.PlaneGeometry(1.5, 0.85).rotateX(-Math.PI / 2).rotateY(Math.PI), (ctx, cw, ch) => {
    ctx.fillStyle = '#7a4b38'; ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 9; ctx.strokeRect(18, 18, cw - 36, ch - 36);
    A.text(ctx, 'HEREINSPAZIERT', cw / 2, ch / 2, 54, '#fff0d6', cw - 80);
  }, 512, 290);
  mat.position.set(DOOR.x, 0.009, 0.25);
  g.add(round, mat);

  own(g, trim, true);
  own(g, gold, true, A.gold());
  own(g, glow, false, A.glowV()).receiveShadow = false;
  halos(g, big, 1.5, 0xffd79a);
  halos(g, small, 0.24, 0xffc070);

  // Tür mit Schild
  const door = new THREE.Group();
  door.position.set(DOOR.x - 0.58, 0, z0);
  own(door, [piece('door')], true);
  own(door, [piece('door', { cls: 'metal' })], true, A.gold());
  const pane = A.mesh(A.cache('g:doorpane', () => new THREE.PlaneGeometry(1.0, 1.46)), A.glass(), false);
  pane.position.set(0.58, 1.6, 0);
  door.add(pane);
  const signs = [1, -1].map((side) => {
    const holder = new THREE.Group();
    holder.position.set(0.56, 1.62, side * 0.045);
    holder.rotation.y = side > 0 ? 0 : Math.PI;
    door.add(holder);
    return holder;
  });
  const doorHit = A.hitbox(1.16, 2.4, 0.16, 0.58, 1.2, 0, { type: 'sign', id: 'sign' });
  door.add(doorHit);
  pick.push(doorHit);
  g.add(door);

  return { group: g, pick, door, signs, storageContent };
}

// Theke: Felder x=7, z=1..3; Kundschaft steht bei kleinerem x
function buildCounter(g, trim, glow, pick) {
  trim.push(piece('counter', { x: 7, z: 2 }));
  const jar = A.mesh(model('counter').glass, A.glass(), false);
  jar.position.set(7, 0, 2);
  g.add(jar);
  SETS.forEach((_, i) => {
    const m = productModel('pack' + (i + 1));
    const row = new THREE.InstancedMesh(m.geo, m.mat, 3);
    const o = new THREE.Object3D();
    for (let k = 0; k < 3; k++) {
      o.position.set(6.76 + k * 0.09, 1.075 + k * 0.061, 0.71 + i * 0.21);
      o.rotation.set(0, -Math.PI / 2, 0.0);
      o.updateMatrix();
      row.setMatrixAt(k, o.matrix);
    }
    row.castShadow = row.receiveShadow = true;
    g.add(row);
  });
  const shadow = A.blob(0.95, 3.2, 0.5);
  shadow.position.x = 7; shadow.position.z = 2;
  g.add(shadow);

  const screen = (draw, sw, sh, x, y, z, ry) => {
    const s = A.label(sw, sh, 256, draw);
    s.position.set(x, y, z);
    s.rotation.y = ry;
    g.add(s);
  };
  const kasse = (ctx, cw, ch) => {
    ctx.fillStyle = '#0f5c58'; ctx.fillRect(0, 0, cw, ch);
    A.text(ctx, 'KASSE', cw / 2, ch * 0.35, 54, '#d6ffe9');
    A.text(ctx, 'bereit ▸ E', cw / 2, ch * 0.72, 30, '#7df0c0');
  };
  screen(kasse, 0.4, 0.26, 6.957, 1.39, 2.0, Math.PI / 2);
  screen(kasse, 0.4, 0.26, 6.883, 1.39, 2.0, -Math.PI / 2);
  screen((ctx, cw, ch) => {
    ctx.fillStyle = '#3a4bb0'; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#ff8a4b'; ctx.fillRect(0, 0, cw, 28);
    A.text(ctx, 'Bestellen & Sammlung', cw / 2, 15, 18, '#fff', cw);
    PARTY.forEach((c, i) => {
      ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(28 + (i % 3) * 72, 44 + Math.floor(i / 3) * 58, 56, 46, 8); ctx.fill();
    });
  }, 0.59, 0.39, 6.917, 1.43, 3.05, Math.PI / 2);

  const counterT = { type: 'counter', id: 'counter' };
  const pcT = { type: 'computer', id: 'computer' };
  for (const h of [
    A.hitbox(0.86, 1.0, 3.08, 7, 0.5, 2, counterT), A.hitbox(0.5, 0.6, 0.75, 7, 1.3, 2.15, counterT),
    A.hitbox(0.55, 0.62, 0.95, 7, 1.32, 2.98, pcT),
  ]) { g.add(h); pick.push(h); }
}

export function signFace(open) {
  return A.label(0.66, 0.34, 256, (ctx, w, h) => {
    ctx.fillStyle = open ? '#2fa866' : '#7a3fb0';
    ctx.beginPath(); ctx.roundRect(0, 0, w, h, 24); ctx.fill();
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 7; ctx.beginPath(); ctx.roundRect(9, 9, w - 18, h - 18, 17); ctx.stroke();
    A.text(ctx, open ? 'OFFEN' : 'GESCHLOSSEN', w / 2, h / 2 + 3, open ? 66 : 40, '#fff', w - 34);
  });
}

export function buildStorageStock(group, storage) {
  Object.entries(storage).flatMap(([id, n]) => Array(Math.min(4, Math.ceil(n / 12))).fill(id)).slice(0, 16).forEach((id, i) => {
    const m = A.mesh(cartonGeo(), cartonMaterial(id), false);
    m.position.set(7.68 + (i % 4) * 0.48, [0.26, 0.9, 1.54, 2.18][Math.floor(i / 4)], -0.86);
    m.scale.set(1, 1, 0.9);
    group.add(m);
  });
}

// ---------- Licht ----------
// [Minute, Himmel, Sonnenfarbe, Sonne, Umgebung, Lampen, Nacht 0..1]
const DAY = [
  [540, 0x8fd0f5, 0xffe2b8, 5.2, 1.0, 2.0, 0],
  [720, 0x6cc0f7, 0xfff3dc, 5.6, 1.05, 1.6, 0],
  [930, 0x7cc6f2, 0xffe6bc, 5.4, 1.0, 1.9, 0],
  [1050, 0xffb978, 0xffa455, 4.8, 0.88, 3.8, 0.35],
  [1140, 0x2f3673, 0x8f86d8, 0.5, 0.62, 7.0, 1],
];
export function createLights(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const env = pmrem.fromScene(envScene, 0.04);
  envScene.dispose();
  pmrem.dispose();
  scene.environment = env.texture;

  const hemi = new THREE.HemisphereLight(0xffffff, 0xe8c49c, 1);
  // Sonne: scheint nur durch Fenster und Tür. Deckenlicht: weiche Schatten unter allem im Raum.
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  const top = new THREE.DirectionalLight(0xfff4e2, 1);
  for (const [l, radius] of [[sun, 2.5], [top, 7]]) {
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.bias = -0.0005;
    l.shadow.normalBias = 0.03;
    l.shadow.radius = radius;
    l.shadow.autoUpdate = false;
  }
  const lamps = [0, 1, 2, 3].map(() => new THREE.PointLight(0xffe0b0, 3, 12, 1.5));
  scene.add(hemi, sun, sun.target, top, top.target, ...lamps);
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
  let high = true, frame = 0;

  const refresh = () => { sun.shadow.needsUpdate = top.shadow.needsUpdate = true; };
  return {
    refresh,
    setQuality(v) {
      high = v;
      sun.visible = v; // ohne Schattenkarte schiene sie durch die Wände
      top.castShadow = sun.castShadow = v;
      lamps[2].visible = lamps[3].visible = v;
      refresh();
    },
    fit(expansion) {
      const { w, d } = EXPANSIONS[expansion];
      const r = Math.hypot(w, d) / 2 + 0.6;
      Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 45 });
      Object.assign(top.shadow.camera, { left: -w / 2 - 0.8, right: w / 2 + 0.8, top: d / 2 + 0.8, bottom: -d / 2 - 0.8, near: 2.75, far: 9 }); // near: Balken und Lampen werfen keine Streifen
      sun.shadow.camera.updateProjectionMatrix();
      top.shadow.camera.updateProjectionMatrix();
      const cx = (w - 1) / 2, cz = (d - 1) / 2;
      sun.target.position.set(cx, 0, cz);
      top.target.position.set(cx, 0, cz);
      top.position.set(cx + 0.12, 5.2, cz + 0.18);
      lamps.forEach((l, i) => l.position.set(w * (i % 2 ? 0.75 : 0.25) - 0.5, 2.7, d * (i < 2 ? 0.27 : 0.73) - 0.5));
      refresh();
    },
    update(minute, street) {
      // Schattenkarten abwechselnd erneuern: halbe Kosten, bei Fußgängern nicht sichtbar
      if (high) (frame++ % 2 ? sun : top).shadow.needsUpdate = true;
      let i = DAY.findIndex((k) => k[0] >= minute);
      if (i < 0) i = DAY.length - 1;
      const lo = DAY[Math.max(0, i - 1)], hi = DAY[i];
      const t = hi[0] === lo[0] ? 1 : THREE.MathUtils.clamp((minute - lo[0]) / (hi[0] - lo[0]), 0, 1);
      const lerp = (k) => lo[k] + (hi[k] - lo[k]) * t;
      scene.background.copy(a.setHex(lo[1])).lerp(b.setHex(hi[1]), t);
      sun.color.copy(a.setHex(lo[2])).lerp(b.setHex(hi[2]), t);
      sun.intensity = lerp(3);
      const amb = lerp(4) * (high ? 1 : 1.12);
      hemi.intensity = amb * 0.8;
      scene.environmentIntensity = amb * 0.36;
      top.intensity = amb * 1.75;
      for (const l of lamps) l.intensity = lerp(5) * (high ? 1 : 1.5);
      const day = THREE.MathUtils.clamp((minute - 540) / 600, 0, 1);
      sun.position.set(sun.target.position.x + (day - 0.5) * 16, 10.5 - day * 2.5, sun.target.position.z - 15);
      street.setNight(lerp(6), scene.background);
    },
    dispose() { env.dispose(); blockers.geometry.dispose(); blockers.material.dispose(); sun.dispose(); top.dispose(); },
  };
}
