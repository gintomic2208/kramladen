// Straße, Häuser und Himmel vor den Schaufenstern. Unbeleuchtetes Material mit gemaltem Licht: billig und unabhängig vom Raumlicht.
import * as THREE from 'three';
import * as A from './assets.js';
import { own } from './room.js';
import { piece } from './models.js';

const rnd = (i) => Math.abs(Math.sin(i * 91.7) * 4375.5) % 1;

// Helligkeit je Flächenrichtung in die Eckfarben backen
function bakeLight(g) {
  const n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < n.count; i++) {
    const k = 0.74 + 0.3 * Math.max(0, n.getY(i)) + 0.2 * Math.max(0, n.getZ(i)) + 0.08 * n.getX(i);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
}

const car = (x, z, bodyflat) => piece('car', { tint: { bodyflat }, x, y: -0.07, z, ry: x > 5 && x < 9 ? Math.PI : 0 });
const tree = (x, z, s, leaf = '#58b05a') => piece('tree', { tint: { leaf }, x, y: -0.05, z, s, ry: x });

export function buildStreet() {
  const g = new THREE.Group();
  const parts = [
    A.box(80, 0.1, 2.6, '#e6dccb', 8, -0.07, -1.95),
    ...Array.from({ length: 40 }, (_, i) => A.box(0.03, 0.012, 2.6, '#c9bca6', -12 + i, -0.018, -1.95)),
    A.box(80, 0.16, 0.16, '#b9ada0', 8, -0.06, -3.3),
    A.box(80, 0.1, 5, '#7d8296', 8, -0.15, -5.7),
    A.box(80, 0.1, 2.2, '#e6dccb', 8, -0.09, -9.1),
    A.box(120, 0.1, 40, '#8fcf77', 8, -0.2, -30),
    ...Array.from({ length: 30 }, (_, i) => A.box(1.0, 0.012, 0.12, '#fff8e0', -20 + i * 2, -0.095, -6)),
    car(0.9, -4.3, '#ff7a57'), car(12.2, -4.3, '#ffc93c'), car(7.6, -7.3, '#6fb7e8'),
    tree(5.4, -8.6, 1.15), tree(-3, -8.6, 1.3), tree(14.5, -8.6, 1.1), tree(3.6, -2.95, 0.8),
    // Straßenlaternen
    ...[3.3, 13.8].map((x) => piece('lantern', { x, z: -8.4 })),
    // Blumenkübel
    ...[0.1, 2.0, 4.2, 6.2].map((x, i) => piece('planter', { x, y: -0.02, z: -0.98, tint: { bloom: ['#ff6b8f', '#ffffff', '#ff7a57', '#b06be0'][i] } })),
    // Markise über den eigenen Fenstern
    ...Array.from({ length: 22 }, (_, i) => A.box(0.45, 0.04, 0.95, i % 2 ? '#fff3dc' : '#ff7a57', -0.3 + i * 0.45, 2.98, -1.0, -0.35)),
  ];
  const facades = ['#ffb08a', '#8fd0dd', '#ffd777', '#cfa6e0', '#a9d98f', '#ffb3bd', '#f3e3c3'];
  const signs = ['Bäckerei', 'Blumen', 'Bücher', 'Café', 'Fahrräder', 'Musik', 'Eisdiele'];
  const windows = [[], []];
  for (let i = 0; i < 11; i++) {
    const x = -17 + i * 5.05, aw = ['#e4573d', '#2f9f98', '#4a6fd0'][i % 3];
    parts.push(piece('house', { x, z: -10.2, tint: { facade: facades[i % facades.length], awning: aw, roof: ['#c9583f', '#8a6a9c', '#4f8f9f'][i % 3] } }));
    windows[rnd(i * 3) < 0.65 ? 0 : 1].push(piece('housepane', { cls: 'glow', x, z: -10.2 }), A.box(2.5, 1.35, 0.01, '#fff', x + 0.7, 1.3, -10.108));
    const s = A.label(2.9, 0.4, 256, (ctx, cw, ch) => {
      ctx.fillStyle = aw; ctx.beginPath(); ctx.roundRect(0, 0, cw, ch, 14); ctx.fill();
      A.text(ctx, signs[i % signs.length], cw / 2, ch / 2 + 2, ch * 0.72, '#fff8e8', cw - 24);
    });
    s.position.set(x, 2.84, -10.13);
    g.add(s);
  }
  const paint = new THREE.MeshBasicMaterial({ vertexColors: true });
  bakeLight(own(g, parts, false, paint).geometry);
  const lit = new THREE.MeshBasicMaterial(), dim = new THREE.MeshBasicMaterial(), bulbs = new THREE.MeshBasicMaterial();
  own(g, windows[0], false, lit);
  own(g, windows[1], false, dim);
  own(g, [3.3, 13.8].map((x) => piece('lantern', { cls: 'glow', x, z: -8.4 })), false, bulbs);

  // Himmel: Farbe kommt von scene.background, hier nur Dunst am Horizont und Wolken
  const haze = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: A.texture(A.canvas(1024, 384, (ctx, w, h) => {
    const f = ctx.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(255,255,255,.8)');
    ctx.fillStyle = f; ctx.fillRect(0, 0, w, h);
    ctx.filter = 'blur(3px)';
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    for (let i = 0; i < 11; i++) {
      const cx = (i + rnd(i)) * (w / 11), cy = 50 + rnd(i + 5) * 200, s = 14 + rnd(i + 2) * 16;
      ctx.beginPath();
      for (let k = -2; k <= 2; k++) ctx.ellipse(cx + k * s, cy - (2 - Math.abs(k)) * s * 0.3, s, s * (0.85 - Math.abs(k) * 0.18), 0, 0, 7);
      ctx.fill();
    }
  })) });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(130, 46), haze);
  sky.position.set(8, 21, -44);
  sky.userData = { ownGeometry: true, ownMaterial: true };
  g.add(sky);

  const a = new THREE.Color(), tint = new THREE.Color();
  return {
    group: g,
    setNight(n, skyColor) {
      tint.setHex(0xffffff).lerp(a.setHex(0x4a4f8c), n);
      paint.color.copy(tint);
      haze.color.setHex(0xffffff).lerp(skyColor, Math.min(1, n * 0.9));
      lit.color.setHex(0xaadcf0).lerp(a.setHex(0xffd27a), Math.min(1, n * 1.6));
      dim.color.setHex(0x93c8e2).lerp(a.setHex(0x2a3060), n);
      bulbs.color.setHex(0xeeeeee).lerp(a.setHex(0xfff0a8), n);
    },
    dispose() { for (const m of [paint, lit, dim, bulbs]) m.dispose(); },
  };
}
