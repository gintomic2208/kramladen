// Möbel, Ware, Vitrinenkarten und Lieferkartons.
import * as THREE from 'three';
import { FURNITURE } from '../sim/constants.js';
import { productById, productName, parseKey } from '../sim/game.js';
import { cellsOf } from '../sim/grid.js';
import { SETS, CARDS } from '../data/cards.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as A from './assets.js';
import { model, addModel, boxUV, kit } from './models.js';
import { surface } from './materials.js';
import { drawCard, drawMonster, drawPackArt, cardBackURL } from '../art/cardArt.js';

export const euro = (n) => n.toFixed(2).replace('.', ',') + ' €';

export function monsterCanvas(cardIndex, size = 256) {
  const card = CARDS[cardIndex % CARDS.length];
  return A.canvas(size, size, (ctx) => drawMonster(ctx, card, 0, 0, size));
}

// ---------- Ware ----------
const textured = (key, draw, w, h, options) => A.cache('m:prod:' + key, () =>
  A.std({ map: A.texture(A.canvas(w, h, draw)), ...options }));

function packCanvas(set, ctx, w, h) {
  ctx.fillStyle = set.color;
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(drawPackArt(set.id, 200), 0, 0, w, h);
}

const firstGeo = (name) => Object.entries(model(name)).find(([cls]) => cls !== 'dispose')[1].clone();

// { geo, mat, w, h, d } – Ursprung unten Mitte
const SIZE = { pack: [0.17, 0.27, 0.054], box: [0.42, 0.3, 0.26], sleeves: [0.17, 0.22, 0.09], deckbox: [0.2, 0.23, 0.14], binder: [0.11, 0.33, 0.26], plush: [0.26, 0.32, 0.24], playmat: [0.42, 0.13, 0.13] };
export function productModel(id) {
  return A.cache('prod:' + id, () => {
    const p = productById.get(id);
    const set = p.set === undefined ? null : SETS[p.set];
    let geo, mat;
    if (p.kind === 'pack') {
      geo = boxUV(firstGeo('pack'));
      mat = textured(id, (ctx, cw, ch) => packCanvas(set, ctx, cw, ch), 192, 304, { roughness: 0.3, metalness: 0.35 });
    } else if (p.kind === 'box') {
      geo = boxUV(firstGeo('display'));
      mat = textured(id, (ctx, cw, ch) => {
        // dunkler Karton, Monster im Lichtkegel, ruhige Typografie
        ctx.fillStyle = '#15171b'; ctx.fillRect(0, 0, cw, ch);
        const g = ctx.createRadialGradient(cw * 0.5, ch * 0.36, 8, cw * 0.5, ch * 0.36, cw * 0.6);
        g.addColorStop(0, set.color); g.addColorStop(1, 'rgba(20,22,26,0)');
        ctx.globalAlpha = 0.55; ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch); ctx.globalAlpha = 1;
        ctx.drawImage(monsterCanvas(p.set * 36 + 33, 256), cw / 2 - ch * 0.33, ch * 0.02, ch * 0.66, ch * 0.66);
        ctx.fillStyle = 'rgba(12,13,16,.82)'; ctx.fillRect(0, ch * 0.68, cw, ch * 0.32);
        A.text(ctx, set.name, cw / 2, ch * 0.79, ch * 0.13, '#ecebe6', cw * 0.9);
        A.text(ctx, '8 BOOSTERPACKUNGEN', cw / 2, ch * 0.92, ch * 0.065, '#a9a89f', cw * 0.9, '400');
      }, 320, 228, { roughness: 0.42 });
    } else {
      // Ware aus einem Werkstoff: Stoff oder Kunststoff, je nach überwiegender Fläche
      const parts = Object.entries(model(id)).filter(([cls]) => cls !== 'dispose');
      geo = A.merged(parts.map(([, g]) => g.clone()));
      mat = surface(id === 'plush' || id === 'playmat' ? 'fabric' : 'plastic');
    }
    const [w, h, d] = SIZE[id] ?? SIZE[p.kind];
    return { geo, mat, w, h, d, dispose: () => geo.dispose() };
  });
}

// ---------- Kartons ----------
export function cartonMaterial(id) {
  return A.cache('m:carton:' + id, () => A.std({
    roughness: 0.9,
    map: A.texture(A.canvas(512, 384, (ctx, w, h) => {
      ctx.fillStyle = '#a98560'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { // Wellpappe: feine senkrechte Streifen
        ctx.fillStyle = i % 2 ? 'rgba(70,45,22,.05)' : 'rgba(255,235,205,.05)';
        ctx.fillRect((i * w) / 260, 0, 1.2, h);
      }
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(60,38,18,.25)'); g.addColorStop(0.08, 'rgba(60,38,18,0)'); g.addColorStop(0.9, 'rgba(60,38,18,0)'); g.addColorStop(1, 'rgba(60,38,18,.3)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(205,180,140,.6)'; ctx.fillRect(w * 0.44, 0, w * 0.12, h); // Klebeband
      ctx.fillStyle = '#eceae4'; ctx.fillRect(w * 0.1, h * 0.3, w * 0.62, h * 0.42);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const [a, b] = productName(id).split(/ (?=Display|Booster$)/);
      ctx.fillStyle = '#1c1c1c'; ctx.font = `600 38px ${A.FONT}`; ctx.fillText(a, w * 0.13, h * 0.4, w * 0.56);
      ctx.font = `400 26px ${A.FONT}`; ctx.fillText(b ?? 'Handelsware', w * 0.13, h * 0.5, w * 0.56);
      let x = w * 0.13;
      for (let i = 0; x < w * 0.5; i++) { const t = 2 + ((i * 7 + id.length) % 4); ctx.fillRect(x, h * 0.57, t, h * 0.1); x += t + 2 + (i % 3); }
    })),
  }));
}
export const cartonGeo = () => A.cache('g:carton', () => boxUV(firstGeo('carton')).translate(0, -0.15, 0));

// ---------- Möbel ----------
const HIT = { shelf: [2.0, 1.87, 0.8], case: [1.94, 1.6, 0.8], table: [1.9, 1.1, 1.5], plant: [0.8, 1.6, 0.8], poster: [0.85, 1.5, 0.4], arcade: [0.8, 1.84, 0.76], opener: [0.76, 1.76, 0.8], freshener: [0.5, 1.3, 0.5], statue: [0.84, 1.82, 0.84] };
const SHADOW = { shelf: [1.95, 0.75], case: [1.9, 0.75], table: [1.9, 1.4] };

export function footprint(f) {
  const cells = cellsOf(f);
  const xs = cells.map((c) => c.x), zs = cells.map((c) => c.z);
  return { x0: Math.min(...xs) - 0.5, x1: Math.max(...xs) + 0.5, z0: Math.min(...zs) - 0.5, z1: Math.max(...zs) + 0.5 };
}
export function place(obj, f) {
  const b = footprint(f);
  obj.position.set((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2);
  obj.rotation.y = (f.rot * Math.PI) / 2;
}

// Gebogenes Blatt mit Mittelfalz; Stiel im Ursprung, Richtung ry, tilt = Startneigung, bend = Durchhang
function leaf(len, width, color, x, y, z, ry, tilt, bend) {
  const n = 7, pos = [], idx = [];
  let py = 0, pz = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = tilt - bend * t * t, w = width * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) ** 0.75;
    pos.push(-w, py + w * 0.35, pz, 0, py, pz, w, py + w * 0.35, pz);
    if (i < n) for (const k of [0, 1]) { const o = i * 3 + k; idx.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); }
    py += Math.sin(a) * len / n; pz += Math.cos(a) * len / n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return A.part(g, color, x, y, z, 0, ry);
}
const GREEN = ['#3f5a35', '#4b6a3c', '#35502f', '#567245'];
// Topfpflanze: Blätter an kurzen Stielen rund um mehrere Triebe
export function foliage(k, { x = 0, y = 0, z = 0, height = 1.1, size = 0.3, stems = 5, per = 6, seed = 1, spread = 0.22 } = {}) {
  const r = (i) => Math.abs(Math.sin((i + seed * 17.3) * 91.7) * 4375.5) % 1;
  for (let s = 0; s < stems; s++) {
    const a = (s / stems) * 6.28 + r(s), lean = spread * (0.4 + r(s + 9)), top = height * (0.65 + 0.35 * r(s + 4));
    const at = (t) => [x + Math.cos(a) * lean * t * t, y + top * t, z + Math.sin(a) * lean * t * t];
    for (let i = 0; i < 4; i++) {
      const p = at(i / 4), q = at((i + 1) / 4), d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      const c = new THREE.CylinderGeometry(0.007, 0.01, d.length() * 1.05, 5);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      k.add('leaf', A.part(c, '#5b5136', (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2));
    }
    for (let i = 0; i < per; i++) {
      const n = s * 10 + i, p = at(0.3 + (0.7 * (i + 1)) / per);
      k.add('leaf', leaf(size * (0.75 + r(n) * 0.5), size * 0.24, GREEN[Math.floor(r(n + 2) * 4)], ...p, i * 2.4 + a + r(n + 5), 0.95 - r(n + 1) * 0.5, 1.3 + r(n + 3) * 0.7));
    }
  }
}
export function pot(k, x, y, z, r, h, color = '#b9b4aa') {
  const pts = [[0, 0], [r * 0.74, 0], [r * 0.78, 0.01], [r, h - 0.01], [r, h], [r * 0.9, h], [r * 0.88, h * 0.86], [0, h * 0.86]].map((p) => new THREE.Vector2(...p));
  k.add('paint', A.part(new THREE.LatheGeometry(pts.slice(0, 7), 32), color, x, y, z), A.part(new THREE.CylinderGeometry(r * 0.88, r * 0.88, 0.01, 24), '#2c241c', x, y + h * 0.88, z));
}

// Zwei Spielmatten mit ausgelegten Karten: eine Textur für die ganze Tischplatte
const tableTop = () => A.cache('m:tabletop', () => {
  const c = A.canvas(768, 1024, (ctx, w, h) => {
    const shade = (blur, dy) => { ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = blur; ctx.shadowOffsetY = dy; };
    [[0.03, SETS[0]], [0.52, SETS[1]]].forEach(([fx, set], side) => {
      const x = w * fx, mw = w * 0.45, y = h * 0.05, mh = h * 0.9;
      shade(6, 2);
      ctx.fillStyle = side ? '#20262e' : '#2a2422'; ctx.beginPath(); ctx.roundRect(x, y, mw, mh, 10); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.save(); ctx.clip();
      ctx.globalAlpha = 0.16; ctx.translate(x + mw / 2, h / 2); ctx.rotate(side ? -Math.PI / 2 : Math.PI / 2);
      ctx.drawImage(monsterCanvas(set === SETS[0] ? 33 : 69, 512), -260, -260, 520, 520);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2; ctx.strokeRect(x + 14, y + 14, mw - 28, mh - 28);
      const put = (img, px, py, turn) => { ctx.save(); ctx.translate(px, py); ctx.rotate((side ? -1 : 1) * Math.PI / 2 + turn); shade(5, 2); ctx.drawImage(img, -35, -49, 70, 98); ctx.restore(); };
      const row = side ? x + mw * 0.24 : x + mw * 0.76, hand = side ? x + mw * 0.7 : x + mw * 0.3;
      for (let i = 0; i < 4; i++) put(drawCard(CARDS[(side * 40 + i * 7 + 3) % CARDS.length], { width: 160 }), row, h * (0.24 + i * 0.13), (i - 1.5) * 0.02);
      for (let i = 0; i < 3; i++) put(drawCard(CARDS[(side * 40 + i * 5 + 1) % CARDS.length], { width: 160 }), hand, h * (0.35 + i * 0.12), 0.05 - i * 0.04);
    });
  });
  return A.std({ map: A.texture(c), transparent: true, roughness: 0.85 });
});
const deckBack = () => A.cache('m:cardback', () => {
  const m = A.std({ color: 0x6b4a3a, roughness: 0.5 });
  const i = new Image();
  i.onload = () => { m.map = A.texture(i); m.map.needsUpdate = true; m.color.set(0xffffff); m.needsUpdate = true; };
  i.src = cardBackURL();
  return m;
});

const screenMat = (key, w, h, draw) => A.cache('m:screen:' + key, () => new THREE.MeshBasicMaterial({ map: A.texture(A.canvas(w, h, draw)) }));
const plane = (w, h) => A.cache(`g:plane:${w},${h}`, () => new THREE.PlaneGeometry(w, h));
const LED = { on: 0x43ff8a, off: 0x3a1512 };
function led(on, x, y, z, r = 0.009) {
  const m = new THREE.Mesh(A.cache('g:led:' + r, () => new THREE.CircleGeometry(r, 16)),
    A.cache('m:led:' + on, () => new THREE.MeshBasicMaterial({ color: new THREE.Color(on ? LED.on : LED.off).multiplyScalar(on ? 2.5 : 1) })));
  m.position.set(x, y, z);
  return m;
}
// Aus Einzelteilen gebaute Möbel: Geometrien werden je Typ einmal erzeugt und geteilt
function shared(group, name, make) {
  const protos = A.cache('kit:' + name, () => {
    const k = kit(), g = new THREE.Group();
    make(k);
    k.build(g);
    const list = [...g.children];
    list.forEach((m) => { m.userData.ownGeometry = false; });
    list.dispose = () => list.forEach((m) => m.geometry.dispose());
    return list;
  });
  for (const m of protos) group.add(m.clone());
}

export function buildBody(type) {
  const g = new THREE.Group();
  if (type === 'plant') {
    shared(g, type, (k) => { pot(k, 0, 0, 0, 0.21, 0.36); foliage(k, { y: 0.3, height: 1.15, size: 0.42, stems: 6, per: 6, seed: 3 }); });
    return g;
  }
  if (type === 'freshener') {
    shared(g, type, (k) => {
      k.add('paint', A.rbox(0.36, 0.05, 0.36, 0.012, '#1d1e20', 0, 0.025, 0), A.rbox(0.3, 1.12, 0.3, 0.03, '#d6d4ce', 0, 0.61, 0), A.rbox(0.31, 0.1, 0.31, 0.02, '#26282b', 0, 1.2, 0));
      for (let i = 0; i < 9; i++) k.add('plastic', A.box(0.2, 0.008, 0.008, '#3a3c3f', 0, 0.86 + i * 0.022, 0.152)); // Luftschlitze
      k.add('plastic', A.rbox(0.1, 0.05, 0.01, 0.004, '#141517', 0, 0.7, 0.151));
      k.add('metal', A.cyl(0.035, 0.035, 0.015, 24, '#b4b6b8', 0, 1.256, 0));
      k.add('glass', A.box(0.012, 0.3, 0.004, '#ffffff', 0, 0.4, 0.152)); // Füllstand
    });
    return g;
  }
  if (type === 'poster') {
    shared(g, type, (k) => k.add('paint', A.rbox(0.72, 0.02, 0.36, 0.006, '#1d1e20', 0, 0.01, 0), A.box(0.72, 1.35, 0.004, '#1d1e20', 0, 0.695, -0.009)));
    const m = A.cache('m:standee', () => A.std({ roughness: 0.6, map: A.texture(A.canvas(512, 960, (ctx, w, h) => {
      const f = ctx.createLinearGradient(0, 0, 0, h);
      f.addColorStop(0, '#1b2126'); f.addColorStop(1, '#38424a');
      ctx.fillStyle = f; ctx.fillRect(0, 0, w, h);
      const l = ctx.createRadialGradient(w / 2, h * 0.45, 20, w / 2, h * 0.45, w * 0.75);
      l.addColorStop(0, 'rgba(214,190,150,.55)'); l.addColorStop(1, 'rgba(214,190,150,0)');
      ctx.fillStyle = l; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(monsterCanvas(34, 512), 26, h * 0.22, 460, 460);
      A.text(ctx, SETS[0].name, w / 2, h * 0.1, 50, '#efece4', w - 60);
      A.text(ctx, 'Jetzt im Sortiment', w / 2, h * 0.86, 34, '#c9c4b6', w - 60, '400');
    })) }));
    const s = A.mesh(A.cache('g:standee', () => new RoundedBoxGeometry(0.72, 1.35, 0.012, 1, 0.004)), m);
    s.position.y = 0.695;
    g.add(s);
    return g;
  }
  addModel(g, type === 'shelf' ? 's' : type);
  if (type === 'table') {
    shared(g, 'chairs', (k) => k.put('chair', { x: 0.72 }).put('chair', { x: -0.72, ry: Math.PI }));
    const top = A.mesh(A.cache('g:tabletop', () => new THREE.PlaneGeometry(0.98, 1.31).rotateX(-Math.PI / 2)), tableTop(), false);
    top.position.y = 0.7815;
    g.add(top);
    for (const s of [-1, 1]) {
      const deck = A.mesh(A.cache('g:deck', () => new THREE.BoxGeometry(0.063, 0.022, 0.088).rotateY(Math.PI / 2)), deckBack());
      deck.position.set(s * 0.14, 0.793, s * 0.46);
      g.add(deck);
    }
  }
  if (type === 'arcade') {
    const s = new THREE.Mesh(plane(0.56, 0.48), screenMat('arcade', 256, 224, (ctx, w, h) => {
      ctx.fillStyle = '#070a14'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#7f8aa8'; for (let i = 0; i < 60; i++) ctx.fillRect((i * 53) % w, (i * 29) % h, 2, 2);
      ctx.drawImage(monsterCanvas(12, 128), 70, 58, 116, 116);
      A.text(ctx, 'KRAM KLOPPE', w / 2, 30, 28, '#e8c469', w);
      A.text(ctx, 'MÜNZE EINWERFEN', w / 2, h - 20, 17, '#9fc6d8', w);
      ctx.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
    }));
    s.position.set(0, 1.335, 0.052);
    s.rotation.x = -0.255;
    g.add(s);
  }
  if (type === 'opener') {
    const s = new THREE.Mesh(plane(0.27, 0.06), screenMat('opener', 256, 58, (ctx, w, h) => {
      ctx.fillStyle = '#0a1114'; ctx.fillRect(0, 0, w, h);
      A.text(ctx, 'BOOSTER-AUTOMAT', w / 2, h / 2 + 1, 24, '#a7d3dc', w - 20);
    }));
    s.position.set(-0.14, 1.675, 0.342);
    g.add(s);
  }
  return g;
}

export function furnitureObject(f) {
  const g = buildBody(f.type);
  g.add(A.blob(...(SHADOW[f.type] ?? [0.72, 0.72])));
  const [w, h, d] = HIT[f.type] ?? [0.9, 1, 0.9];
  const type = ['shelf', 'case', 'table', 'opener', 'freshener'].includes(f.type) ? f.type : 'decor';
  g.add(A.hitbox(w, h, d, 0, h / 2, 0, { type, id: f.id }));
  const content = new THREE.Group();
  g.add(content);
  g.userData.content = content;
  return g;
}

export function contentSignature(f, state) {
  if (f.type === 'shelf') return `${f.product}|${f.count}|${state.prices[f.product]}`;
  if (f.type === 'case') return f.cards.map((c) => c.key + ':' + c.price).join();
  if (f.type === 'opener') return f.packs.join();
  if (f.type === 'freshener') return String(f.charges);
  return '';
}

function priceTag(title, price, w = 0.5, h = 0.17) {
  return A.label(w, h, 320, (ctx, cw, ch) => {
    ctx.fillStyle = '#e4e2db'; ctx.fillRect(0, 0, cw, ch);
    A.text(ctx, title, cw / 2, ch * 0.29, ch * 0.27, '#4b4a46', cw - 20, '400');
    A.text(ctx, price, cw / 2, ch * 0.68, ch * 0.46, '#17181a', cw - 16);
  });
}

function cardMaterial(key) {
  return A.cache('m:card:' + key, () => {
    const p = parseKey(key);
    const variant = p.variant ?? (p.foil ? 'holo' : null);
    const map = A.texture(drawCard(p.card, { variant, grade: p.grade, width: 420 }));
    // etwas Eigenlicht für die Lesbarkeit; Sonderkarten schillern im Raumlicht
    const base = { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.3, roughness: 0.42 };
    if (!variant) return A.std(base);
    return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.2, metalness: variant === 'gold' ? 0.7 : 0.35, iridescence: variant === 'gold' ? 0.15 : 1, iridescenceIOR: 1.9, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 520 });
  });
}

export function buildContent(f, state) {
  const group = new THREE.Group();
  if (f.type === 'shelf') {
    const cap = f.product ? Math.floor(FURNITURE.shelf.capacity / productById.get(f.product).size) : 0;
    if (f.count > 0) {
      const m = productModel(f.product);
      const cols = Math.ceil(cap / 3), pitch = 1.76 / cols;
      const scale = Math.min(1, (pitch * 0.94) / m.w);
      const deep = Math.max(1, Math.min(3, Math.floor(0.56 / (m.d * scale + 0.04))));
      const inst = new THREE.InstancedMesh(m.geo, m.mat, f.count * deep);
      const o = new THREE.Object3D();
      o.scale.setScalar(scale);
      let n = 0;
      for (let i = 0; i < Math.min(f.count, cap); i++) {
        for (let k = 0; k < deep; k++) { // Stapel nach hinten: reine Optik
          o.position.set(-0.88 + pitch * ((i % cols) + 0.5), [1.13, 0.65, 0.17][Math.floor(i / cols)], 0.22 - (m.d * scale) / 2 - k * (m.d * scale + 0.04));
          o.updateMatrix();
          inst.setMatrixAt(n++, o.matrix);
        }
      }
      inst.count = n;
      inst.castShadow = inst.receiveShadow = true;
      inst.computeBoundingSphere();
      group.add(inst);
    }
    const tag = f.product ? priceTag(f.count ? productName(f.product) : productName(f.product) + ' – leer', euro(state.prices[f.product]), 0.8, 0.19)
      : priceTag('Warenregal', 'leer', 0.6, 0.19);
    tag.position.set(0, 1.745, 0.353);
    group.add(tag);
  } else if (f.type === 'case') {
    f.cards.slice(0, 8).forEach((c, i) => {
      const p = parseKey(c.key);
      if (!p) return;
      const x = -0.66 + (i % 4) * 0.44, back = i < 4;
      const card = new THREE.Mesh(A.cache('g:card', () => new THREE.PlaneGeometry(0.31, 0.434)), cardMaterial(c.key));
      card.position.set(x, back ? 1.28 : 1.04, back ? -0.19 : 0.13);
      card.rotation.x = -0.62;
      const tag = priceTag(p.grade ? `Note ${p.grade}` : p.card.name, euro(c.price), 0.27, 0.08);
      tag.position.set(x, back ? 1.483 : 0.89, back ? -0.31 : 0.31);
      tag.rotation.x = -0.62;
      group.add(card, tag);
    });
  } else if (f.type === 'opener') {
    // Booster im Magazinschacht, Status-LED
    f.packs.slice(0, 8).forEach((id, i) => {
      const m = productModel(id), p = A.mesh(m.geo, m.mat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(-0.145, 1.1 + i * 0.056, 0.12);
      group.add(p);
    });
    group.add(led(f.packs.length > 0, 0.22, 1.675, 0.342, 0.012));
  } else if (f.type === 'freshener') group.add(led(f.charges > 0, 0.034, 0.7, 0.158, 0.006));
  return group;
}
