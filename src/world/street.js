// Straße, Häuserzeile und Himmel vor den Schaufenstern. Gebäude und Boden sind unbeleuchtet mit gemaltem Tageslicht
// (unabhängig vom Raumlicht); Autos nutzen das Umgebungslicht für Lackspiegelungen.
import * as THREE from 'three';
import * as A from './assets.js';
import { kit } from './models.js';
import { foliage } from './furniture.js';

const rnd = (i) => Math.abs(Math.sin(i * 91.7) * 4375.5) % 1;
const grain = (ctx, w, h, n, light = 0.06, dark = 0.08) => {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? `rgba(255,255,255,${light * Math.random()})` : `rgba(0,0,0,${dark * Math.random()})`;
    const s = 1 + Math.random() * 2.5;
    ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
};
const FLOORS = 3, UNIT = 5; // Obergeschosse je Haus, Hausbreite in Metern
const PXM = 100; // Pixel je Meter der Fassadentextur

const HOUSES = [
  { wall: '#b9ab92', trim: '#d5ccba', shop: '#2b3530', name: 'Bäckerei Brandt' }, { wall: '#8c5f4c', trim: '#c7bba6', shop: '#1f2529', name: 'Buchhandlung', brick: true },
  { wall: '#c3bdb0', trim: '#dedad0', shop: '#4a2f28', name: 'Café Linde' }, { wall: '#98a096', trim: '#cfcdc2', shop: '#23303a', name: 'Fahrrad Voss' },
  { wall: '#7a5546', trim: '#b9ad99', shop: '#2d2a27', name: 'Musikhaus', brick: true }, { wall: '#c9b48e', trim: '#ded3bd', shop: '#33402f', name: 'Blumen Weber' },
];
// Fensterlage der Obergeschosse [x, y von oben, Breite, Höhe] in Metern
const WINDOWS = [0, 1, 2].flatMap((f) => [0.62, 2.0, 3.38].map((x) => [x, 0.75 + f * 2.95, 1.0, 1.75]));
const upper = (h, i) => A.canvas(UNIT * PXM, FLOORS * 2.95 * PXM + 40, (ctx, w, ht) => {
  ctx.fillStyle = h.wall; ctx.fillRect(0, 0, w, ht);
  if (h.brick) for (let y = 0, r = 0; y < ht; y += 7.5, r++) for (let x = r % 2 ? -12 : 0; x < w; x += 25) {
    const v = rnd(x * 3 + y * 7 + i);
    ctx.fillStyle = v > 0.5 ? `rgba(255,220,190,${(v - 0.5) * 0.22})` : `rgba(30,8,0,${(0.5 - v) * 0.4})`; ctx.fillRect(x, y, 24, 6.5);
    ctx.fillStyle = 'rgba(205,190,170,.28)'; ctx.fillRect(x + 24, y, 1, 7.5); ctx.fillRect(x, y + 6.5, 25, 1);
  }
  grain(ctx, w, ht, 16000);
  for (let s = 0; s < 14; s++) { // Regenspuren
    const x = rnd(s + i * 9) * w, l = 80 + rnd(s * 3) * 300, y = rnd(s * 5) * ht, g = ctx.createLinearGradient(0, y, 0, y + l);
    g.addColorStop(0, 'rgba(40,32,24,.13)'); g.addColorStop(1, 'rgba(40,32,24,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, 6 + rnd(s) * 22, l);
  }
  for (const [mx, my, mw, mh] of WINDOWS) {
    const [x, y, ww, wh] = [mx, my, mw, mh].map((v) => v * PXM);
    ctx.fillStyle = 'rgba(20,14,10,.3)'; ctx.fillRect(x - 12, y - 10, ww + 30, wh + 34); // Schatten der Umrahmung
    ctx.fillStyle = h.trim; ctx.fillRect(x - 15, y - 16, ww + 30, wh + 26);
    ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(x - 3, y - 3, ww + 6, wh + 3); // Laibung
    const g = ctx.createLinearGradient(x, y, x + ww * 0.6, y + wh);
    g.addColorStop(0, '#8a9aa4'); g.addColorStop(0.45, '#4a565e'); g.addColorStop(1, '#262d32');
    ctx.fillStyle = g; ctx.fillRect(x + 4, y + 10, ww - 8, wh - 12);
    const c = rnd(mx * 7 + my * 3 + i);
    if (c > 0.35) { ctx.fillStyle = `rgba(214,208,196,${0.3 + c * 0.3})`; ctx.fillRect(x + 4, y + 10, ww * 0.2, wh - 12); ctx.fillRect(x + ww * 0.8 - 4, y + 10, ww * 0.2, wh - 12); }
    ctx.fillStyle = '#d9d6cc';
    ctx.fillRect(x + 3, y + 8, ww - 6, 6); ctx.fillRect(x + 3, y + wh - 7, ww - 6, 7); ctx.fillRect(x + 3, y + 8, 6, wh - 9); ctx.fillRect(x + ww - 9, y + 8, 6, wh - 9);
    ctx.fillRect(x + ww / 2 - 4, y + 8, 8, wh - 9); ctx.fillRect(x + 3, y + wh * 0.3, ww - 6, 6);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x + 3, y, ww - 6, 9);
    ctx.fillStyle = h.trim; ctx.fillRect(x - 20, y + wh, ww + 40, 12);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - 20, y + wh + 12, ww + 40, 6);
  }
});
const shopFront = (h, i) => A.canvas(UNIT * PXM, 340, (ctx, w, ht) => {
  ctx.fillStyle = h.shop; ctx.fillRect(0, 0, w, ht);
  grain(ctx, w, ht, 3000);
  ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(0, 74, w, 2);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#d8cfbb'; ctx.font = `600 34px Georgia, serif`;
  ctx.fillText(h.name, w / 2, 40);
  const glass = (x, y, ww, wh) => {
    ctx.fillStyle = '#0d0f10'; ctx.fillRect(x - 5, y - 5, ww + 10, wh + 10);
    const g = ctx.createLinearGradient(0, y, 0, y + wh);
    g.addColorStop(0, '#3a4043'); g.addColorStop(0.55, '#59523f'); g.addColorStop(1, '#2b2822');
    ctx.fillStyle = g; ctx.fillRect(x, y, ww, wh);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, ww, wh); ctx.clip();
    for (let k = 0; k < 16; k++) { // unscharfe Auslage
      ctx.filter = 'blur(2px)';
      ctx.fillStyle = ['#8d7a5a', '#6d5140', '#a59a80', '#4f5b52', '#7b4a3a'][Math.floor(rnd(k + i * 5) * 5)];
      const bw = 14 + rnd(k * 3) * 30, bh = 16 + rnd(k * 7 + i) * 54; ctx.fillRect(x + rnd(k * 11 + i) * ww, y + wh - bh - (k % 2) * 62, bw, bh);
    }
    ctx.filter = 'none';
    ctx.fillStyle = 'rgba(200,215,225,.14)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ww * 0.45, y); ctx.lineTo(x + ww * 0.12, y + wh); ctx.lineTo(x, y + wh); ctx.fill();
    ctx.restore();
  };
  const left = i % 2;
  glass(left ? 26 : 168, 88, 306, 184);
  glass(left ? 372 : 44, 88, 84, 224); // Ladentür
  ctx.fillStyle = '#b7a77f'; ctx.fillRect(left ? 380 : 116, 200, 4, 34);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, ht - 22, w, 22);
});

// beleuchteter Laden bei Nacht: Deckenlicht, Regale, Ware als Silhouette
const interior = () => A.canvas(384, 256, (ctx, w, h) => {
  const f = ctx.createLinearGradient(0, 0, 0, h);
  f.addColorStop(0, '#fff2d8'); f.addColorStop(0.35, '#b98f5c'); f.addColorStop(1, '#4a3420');
  ctx.fillStyle = f; ctx.fillRect(0, 0, w, h);
  ctx.filter = 'blur(2px)';
  for (let r = 0; r < 3; r++) {
    const y = 110 + r * 54;
    for (let i = 0; i < 22; i++) { const bh = 12 + rnd(i * 5 + r) * 26, v = 30 + rnd(i * 3 + r * 7) * 90; ctx.fillStyle = `rgb(${v * 1.5},${v * 1.15},${v * 0.8})`; ctx.fillRect(i * 18 + rnd(i) * 6, y - bh, 8 + rnd(i + r) * 9, bh); }
    ctx.fillStyle = '#2a1c10'; ctx.fillRect(0, y, w, 5);
  }
  for (let i = 0; i < 4; i++) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(50 + i * 95, 22, 15, 6, 0, 0, 7); ctx.fill(); }
});
const curtains = () => A.canvas(128, 192, (ctx, w, h) => {
  const f = ctx.createRadialGradient(w / 2, h * 0.3, 8, w / 2, h * 0.4, h * 0.75);
  f.addColorStop(0, '#ffe9c4'); f.addColorStop(1, '#6b4a2a');
  ctx.fillStyle = f; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(60,38,20,.45)'; for (const x of [0, w * 0.76]) for (let i = 0; i < 5; i++) ctx.fillRect(x + i * 6, 0, 4, h);
  ctx.fillStyle = '#15100b'; ctx.fillRect(w / 2 - 4, 0, 8, h); ctx.fillRect(0, h * 0.3, w, 5);
});
const lightPool = () => A.canvas(128, 128, (ctx) => {
  const f = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  f.addColorStop(0, 'rgba(255,255,255,.9)'); f.addColorStop(0.4, 'rgba(255,255,255,.3)'); f.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = f; ctx.fillRect(0, 0, 128, 128);
});

const map = (c, repeat) => A.texture(c, repeat);
const asphalt = () => map(A.canvas(512, 512, (ctx, w, h) => { ctx.fillStyle = '#58585a'; ctx.fillRect(0, 0, w, h); grain(ctx, w, h, 26000, 0.2, 0.3); }), true);
const paving = () => map(A.canvas(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#6b675f'; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { ctx.fillStyle = `hsl(38,6%,${54 + rnd(x * 7 + y * 13) * 9}%)`; ctx.fillRect(x * 128 + 2 + (y % 2) * 64 - (y % 2 && x === 3 ? 512 : 0), y * 128 + 2, 124, 124); if (y % 2 && x === 3) ctx.fillRect(x * 128 + 66, y * 128 + 2, 124, 124); }
  grain(ctx, w, h, 14000, 0.12, 0.18);
}), true);

// Laubdach aus Blattbüscheln
const leaves = () => map(A.canvas(256, 256, (ctx, w, h) => {
  for (let i = 0; i < 90; i++) {
    const a = rnd(i) * 6.28, r = Math.sqrt(rnd(i + 50)) * 104;
    ctx.save(); ctx.translate(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); ctx.rotate(rnd(i * 3) * 6.28);
    ctx.fillStyle = `hsl(${78 + rnd(i * 5) * 20},${20 + rnd(i) * 10}%,${18 + rnd(i * 7) * 18}%)`;
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 8, 0, 0, 7); ctx.fill(); ctx.restore();
  }
}));
function crown(x, y, z, r) {
  return Array.from({ length: 46 }, (_, i) => {
    const a = rnd(i + x) * 6.28, v = rnd(i * 3 + x) * 2 - 1, d = r * (0.45 + 0.55 * rnd(i * 7)), s = Math.sqrt(1 - v * v), light = 0.62 + 0.5 * (v * 0.5 + 0.5);
    const g = new THREE.PlaneGeometry(1.15, 1.15).rotateX(rnd(i * 11) * 3).rotateY(rnd(i * 13) * 6).translate(x + Math.cos(a) * s * d, y + v * d * 0.8, z + Math.sin(a) * s * d);
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(light), 3));
    return g;
  });
}

function car(k, x, z, color, flip) {
  const c = kit().put('car', { tint: { 'car-body': color } });
  for (const wx of [-1.28, 1.3]) for (const s of [-1, 1]) {
    c.add('car', A.cyl(0.37, 0.37, 0.03, 28, '#0c0d0e', wx, 0.36, s * 0.872, Math.PI / 2)); // Radhaus
    c.add('rubber', A.cyl(0.315, 0.315, 0.2, 28, '#17181a', wx, 0.315, s * 0.8, Math.PI / 2));
    c.add('metal', A.cyl(0.205, 0.205, 0.012, 24, '#8d9092', wx, 0.315, s * 0.902, Math.PI / 2), A.cyl(0.05, 0.05, 0.02, 12, '#3a3c3e', wx, 0.315, s * 0.905, Math.PI / 2));
    for (let i = 0; i < 5; i++) c.add('rubber', A.box(0.05, 0.1, 0.014, '#17181a', 0, 0.115, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ((i / 5) * 6.283).setPosition(wx, 0.315, s * 0.903)));
  }
  for (const s of [-1, 1]) {
    c.add('plastic', A.rbox(0.3, 0.09, 0.26, 0.02, '#cfd6da', -1.93, 0.64, s * 0.54, 0, s * 0.32), A.rbox(0.12, 0.13, 0.3, 0.02, '#6e1612', 2.0, 0.76, s * 0.55));
    c.add('plastic', A.rbox(0.09, 0.09, 0.15, 0.02, '#17181a', -0.62, 0.98, s * 0.9), A.box(0.16, 0.02, 0.012, '#17181a', 0.72, 0.8, s * 0.888), A.box(0.16, 0.02, 0.012, '#17181a', -0.05, 0.8, s * 0.888));
    c.add('car', A.box(2.5, 0.012, 0.006, '#0c0d0e', 0.1, 0.44, s * 0.886), A.box(0.008, 0.5, 0.006, '#0c0d0e', 0.42, 0.68, s * 0.882), A.box(0.008, 0.46, 0.006, '#0c0d0e', -0.62, 0.66, s * 0.884));
  }
  c.add('plastic', A.box(0.01, 0.1, 0.46, '#d5d5cf', -2.11, 0.36, 0), A.box(0.01, 0.1, 0.46, '#d5d5cf', 2.09, 0.5, 0));
  const g = c.build(new THREE.Group());
  g.position.set(x, -0.1, z);
  if (flip) g.rotation.y = Math.PI;
  g.traverse((o) => { o.castShadow = false; });
  const shade = A.blob(3.9, 1.7, 0.75);
  g.add(shade);
  k.add(g);
}

export function buildStreet() {
  const g = new THREE.Group(), day = [], own = [];
  const basic = (options) => { const m = new THREE.MeshBasicMaterial(options); own.push(m); return m; };
  const lit = (options, level = 1) => { const m = basic(options); day.push([m, level]); return m; };
  const add = (geo, material) => { const m = new THREE.Mesh(geo, material); m.userData.ownGeometry = true; g.add(m); return m; };
  const ground = (material, w, d, y, z, size) => {
    const p = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), uv = p.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / size, (uv.getY(i) * d) / size);
    return add(p.translate(8, y, z), material);
  };
  const flags = lit({ map: paving() }, 1.25);
  ground(flags, 80, 2.7, -0.02, -1.95, 1.6);
  ground(flags, 80, 1.8, -0.02, -9.4, 1.6);
  ground(lit({ map: asphalt() }, 1.0), 80, 5.4, -0.1, -5.85, 2);
  const paint = [A.box(80, 0.1, 0.14, '#a39e94', 8, -0.06, -3.22), A.box(80, 0.1, 0.14, '#a39e94', 8, -0.06, -8.5)];
  for (let i = 0; i < 14; i++) paint.push(A.box(2.2, 0.004, 0.1, '#b9b8b2', -20 + i * 4.4, -0.097, -5.85));

  // Häuserzeile
  const lamps = [], fascia = [];
  for (let i = 0; i < 12; i++) {
    const h = HOUSES[i % HOUSES.length], x = -19.5 + i * UNIT, high = (FLOORS * 2.95) + 0.4 * (i % 2), z = -10.3 - 0.12 * (i % 2);
    add(new THREE.PlaneGeometry(UNIT, high).translate(x, 3.4 + high / 2, z), lit({ map: map(upper(h, i)) }, 1.15));
    add(new THREE.PlaneGeometry(UNIT, 3.4).translate(x, 1.7, z + 0.02), lit({ map: map(shopFront(h, i)) }, 1.0));
    paint.push(A.box(UNIT, 0.16, 0.34, h.trim, x, 3.44, z + 0.1), A.box(UNIT + 0.06, 0.3, 0.5, h.trim, x, 3.4 + high, z + 0.12), A.box(UNIT, 0.08, 0.62, '#8f8a80', x, 3.58 + high, z + 0.12));
    paint.push(A.cyl(0.05, 0.05, high + 3.3, 10, '#6f6c66', x + UNIT / 2 - 0.12, (high + 3.4) / 2, z + 0.12)); // Fallrohr
    for (const [mx, my, mw, mh] of WINDOWS) {
      paint.push(A.box(mw + 0.36, 0.06, 0.2, h.trim, x - UNIT / 2 + mx + mw / 2, 3.4 + high - my * (high / (FLOORS * 2.95 + 0.4)) - mh - 0.02, z + 0.08));
      if (rnd(mx * 13 + my * 7 + i * 3) < 0.42) lamps.push(new THREE.PlaneGeometry(mw - 0.1, mh - 0.14).translate(x - UNIT / 2 + mx + mw / 2, 3.4 + high - my * (high / (FLOORS * 2.95 + 0.4)) - mh / 2 - 0.02, z + 0.012));
    }
    fascia.push(new THREE.PlaneGeometry(3.06, 1.84).translate(x + (i % 2 ? -0.71 : 0.71), 1.6, z + 0.035));
  }
  // Laternen, Poller, Baumstämme
  for (const x of [4.6, 15.5, -6]) paint.push(A.cyl(0.045, 0.07, 4.6, 14, '#26282a', x, 2.3, -8.75), A.cyl(0.1, 0.12, 0.5, 14, '#26282a', x, 0.25, -8.75), A.box(0.05, 0.05, 1.0, '#26282a', x, 4.6, -8.3), A.rbox(0.2, 0.08, 0.5, 0.02, '#26282a', x, 4.58, -7.75));
  for (let x = -5; x < 20; x += 2.1) paint.push(A.cyl(0.045, 0.045, 0.85, 12, '#2f3133', x, 0.42, -3.0), A.ball(0.05, '#2f3133', x, 0.86, -3.0));
  const crowns = [];
  for (const [x, z, s] of [[1.7, -8.95, 1.0], [10.4, -8.95, 1.12], [-4.2, -8.95, 0.95], [19, -8.95, 1]]) {
    paint.push(A.cyl(0.09 * s, 0.14 * s, 2.6, 12, '#5b5046', x, 1.3, z), A.cyl(0.03, 0.06, 1.4, 8, '#5b5046', x + 0.3, 2.9, z, 0, 0, -0.5), A.cyl(0.03, 0.06, 1.4, 8, '#5b5046', x - 0.3, 2.9, z, 0, 0, 0.5), A.box(1.1, 0.02, 1.1, '#3a342d', x, -0.012, z));
    crowns.push(...crown(x, 4.1, z, 1.75 * s));
  }
  // Markise und Pflanzkübel vor dem eigenen Laden
  paint.push(A.box(6.6, 0.03, 1.15, '#2f3a35', 3.1, 2.86, -1.2, -0.32), A.box(6.6, 0.16, 0.015, '#2f3a35', 3.1, 2.6, -1.74));
  const merged = A.merged(paint), n = merged.attributes.normal, c = merged.attributes.color, p = merged.attributes.position;
  for (let i = 0; i < n.count; i++) { // Helligkeit je Flächenrichtung und Höhe einbacken
    const k = (0.66 + 0.42 * Math.max(0, n.getY(i)) + 0.16 * Math.max(0, n.getZ(i)) + 0.14 * n.getX(i)) * (0.8 + 0.2 * Math.min(1, Math.max(0, p.getY(i) + 0.1)));
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  add(merged, lit({ vertexColors: true }, 1.3));
  add(A.merged(crowns), lit({ map: leaves(), vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide }, 1.7));
  // weiche Schatten von Häusern und Bäumen
  for (const [x, z, w, d, o] of [[8, -9.9, 60, 0.9, 0.6], [1.7, -8.9, 2.6, 1.2, 0.5], [10.4, -8.9, 2.8, 1.2, 0.5]]) { const b = A.blob(w, d, o); b.position.set(x, -0.012, z); g.add(b); }

  const plants = kit();
  for (const x of [0.25, 1.95, 4.2, 6.1]) {
    plants.add('paint', A.rbox(0.5, 0.42, 0.34, 0.01, '#3a3d3f', x, 0.19, -1.05), A.box(0.46, 0.01, 0.3, '#241d17', x, 0.4, -1.05));
    for (const o of [-0.13, 0.13]) foliage(plants, { x: x + o, y: 0.38, z: -1.05, height: 0.36, size: 0.17, stems: 6, per: 5, seed: x + o, spread: 0.16 });
  }
  plants.build(g);
  const cars = { add: (o) => g.add(o) };
  car(cars, -1.6, -4.35, '#3f454b', true);
  car(cars, 9.6, -4.35, '#571a18', true);
  car(cars, 4.4, -7.4, '#8f9290', false);
  car(cars, 14.6, -4.35, '#26364a', true);

  const glowUp = basic({ map: map(curtains()), color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const glowShop = basic({ map: map(interior()), color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const bulbs = basic({ color: 0 });
  const pool = basic({ map: map(lightPool()), color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  add(A.merged([4.6, 15.5, -6].map((x) => new THREE.PlaneGeometry(9, 7).rotateX(-Math.PI / 2).translate(x, 0.0, -7.6))), pool);
  add(A.merged(lamps), glowUp);
  add(A.merged(fascia), glowShop);
  add(A.merged([4.6, 15.5, -6].map((x) => A.box(0.14, 0.012, 0.4, '#ffffff', x, 4.535, -7.75))), bulbs);

  // Himmel: Grundfarbe kommt von scene.background, hier Horizontdunst und Schleierwolken
  const haze = basic({ transparent: true, depthWrite: false, map: map(A.canvas(1024, 512, (ctx, w, h) => {
    const f = ctx.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, 'rgba(255,255,255,.05)'); f.addColorStop(0.7, 'rgba(255,255,255,.55)'); f.addColorStop(1, 'rgba(255,255,255,.8)');
    ctx.fillStyle = f; ctx.fillRect(0, 0, w, h);
    ctx.filter = 'blur(16px)';
    for (let i = 0; i < 60; i++) { ctx.fillStyle = `rgba(255,255,255,${0.1 + rnd(i) * 0.25})`; ctx.beginPath(); ctx.ellipse(rnd(i * 3) * w, rnd(i * 7) * h * 0.75, 50 + rnd(i) * 130, 8 + rnd(i * 5) * 22, 0, 0, 7); ctx.fill(); }
  })) });
  add(new THREE.PlaneGeometry(150, 60).translate(8, 24, -44), haze);

  const a = new THREE.Color(), tint = new THREE.Color(), dusk = new THREE.Color(0x50535f);
  return {
    group: g,
    setNight(night, sky) {
      tint.setHex(0xffffff).lerp(dusk, Math.min(1, night * 1.05)).lerp(a.copy(sky), 0.12);
      for (const [m, level] of day) m.color.copy(tint).multiplyScalar(level * (1.2 - night * 0.5));
      haze.color.setHex(0xffffff).multiplyScalar(1.25).lerp(sky, Math.min(1, night * 1.1));
      glowUp.color.setHex(0xffc27a).multiplyScalar(night * 0.85);
      glowShop.color.setHex(0xffd6a0).multiplyScalar(night * 1.1);
      pool.color.setHex(0xffc98c).multiplyScalar(night * 0.34);
      bulbs.color.setHex(0xffd9a8).multiplyScalar(0.3 + night * 3.5);
    },
    dispose() { for (const m of own) { m.map?.dispose(); m.dispose(); } },
  };
}
