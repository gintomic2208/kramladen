// Materialbibliothek. Alle UVs sind in Metern; "size" = Kantenlänge einer Kachel in Metern.
// Fototexturen: public/textures/<photo>_diff_1k.jpg, _nor_gl_1k.jpg, _rough_1k.jpg. Bis sie geladen sind
// (oder wenn sie fehlen), gilt die gezeichnete Ersatztextur aus draw().
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as A from './assets.js';

const rnd = (i) => Math.abs(Math.sin(i * 91.7 + 1.3) * 4375.5) % 1;

// ---------- Höhenbilder (Graustufen) ----------
const speckle = (amount, grey = 128) => (ctx, w, h) => {
  const d = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = grey + (Math.random() - 0.5) * amount;
    d.data.set([v, v, v, 255], i * 4);
  }
  ctx.putImageData(d, 0, 0);
};
const streaks = (count, soft) => (ctx, w, h) => {
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < count; i++) {
    const v = Math.round(90 + Math.random() * 90);
    ctx.fillStyle = `rgba(${v},${v},${v},${soft})`;
    ctx.fillRect(Math.random() * w, 0, 0.5 + Math.random() * 2.5, h);
  }
};
const weave = (ctx, w, h) => {
  const n = 8, c = w / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const across = (x + y) % 2, g = across ? ctx.createLinearGradient(0, y * c, 0, (y + 1) * c) : ctx.createLinearGradient(x * c, 0, (x + 1) * c, 0);
    g.addColorStop(0, '#4a4a4a'); g.addColorStop(0.5, '#d8d8d8'); g.addColorStop(1, '#4a4a4a');
    ctx.fillStyle = g; ctx.fillRect(x * c, y * c, c, c);
  }
};
// Nut-und-Feder-Bretter, 10 cm breit
const boards = (ctx, w, h) => {
  ctx.fillStyle = '#c0c0c0'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) {
    const x = (i * w) / 5, g = ctx.createLinearGradient(x, 0, x + w / 40, 0);
    g.addColorStop(0, '#101010'); g.addColorStop(0.5, '#303030'); g.addColorStop(1, '#c0c0c0');
    ctx.fillStyle = g; ctx.fillRect(x, 0, w / 40, h);
  }
};
const planks = (ctx, w, h) => {
  for (let i = 0; i < 12; i++) {
    const y = (i * h) / 12;
    ctx.fillStyle = `hsl(0,0%,${50 + rnd(i) * 14}%)`; ctx.fillRect(0, y, w, h / 12);
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(0, y, w, 4);
  }
};
const ribs = (ctx, w, h) => {
  ctx.fillStyle = '#303030'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#c8c8c8'; for (let x = 0; x < w; x += w / 8) ctx.fillRect(x, 0, w / 13, h);
};

// Normalmap (OpenGL-Richtung) aus einem Höhenbild; kachelt nahtlos
function normalFrom(c, strength) {
  const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data;
  const at = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  return A.canvas(w, h, (ctx) => {
    const d = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(nx, ny, 1);
      d.data.set([(nx / l * 0.5 + 0.5) * 255, (ny / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (y * w + x) * 4);
    }
    ctx.putImageData(d, 0, 0);
  });
}

// ---------- Oberflächen ----------
// tint: Grundton der Ersatztextur, solange kein Foto da ist. filter: Tonwertkorrektur des Farbfotos (CSS-Filter).
const SURFACES = {
  oak: { size: 1.3, photo: 'oak_veneer_01', filter: 'saturate(.82) brightness(1.08)', tint: '#a98a62', draw: streaks(500, 0.25), px: 512, normal: 0.6, roughness: 0.62 },
  floor: { size: 2.1, photo: 'wood_floor_deck', filter: 'saturate(.34) brightness(1.62) contrast(.82)', tint: '#8f7355', draw: planks, px: 512, normal: 0.7, roughness: 0.78 },
  plaster: { size: 2.6, photo: 'painted_plaster_wall', filter: 'saturate(.35) contrast(.45) brightness(1.42)', tint: '#dedbd4', draw: speckle(26, 200), px: 256, normal: 0.45, roughness: 0.95 },
  tread: { size: 0.9, photo: 'metal_plate', filter: 'saturate(.25) brightness(1.5)', tint: '#4a4a48', draw: speckle(40), px: 128, normal: 1, roughness: 0.8, metalness: 0.5 },
  panel: { size: 0.5, draw: boards, px: 256, bump: 2.2, normal: 0.8, roughness: 0.55 },
  paint: { size: 0.35, draw: speckle(60), px: 256, bump: 0.5, normal: 0.12, roughness: 0.46 },
  plastic: { size: 0.12, draw: speckle(70), px: 128, bump: 0.5, normal: 0.1, roughness: 0.38 },
  metal: { size: 0.3, draw: streaks(700, 0.4), px: 256, bump: 0.7, normal: 0.1, roughness: 0.34, metalness: 0.92 },
  fabric: { size: 0.022, draw: weave, px: 128, bump: 1.3, normal: 0.55, roughness: 0.94 },
  rubber: { size: 0.09, draw: ribs, px: 128, bump: 1.6, normal: 0.9, roughness: 0.92 },
  car: { size: 1, draw: speckle(0), px: 8, normal: 0, roughness: 0.34, metalness: 0.2 },
  leaf: { size: 0.1, draw: streaks(90, 0.5), px: 128, bump: 0.8, normal: 0.3, roughness: 0.5, side: THREE.DoubleSide },
};

function tile(source, size, color) {
  const t = A.texture(source, true);
  if (!color) t.colorSpace = THREE.NoColorSpace;
  t.repeat.set(1 / size, 1 / size);
  return t;
}
const loadImage = (url) => new Promise((ok, fail) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => fail(new Error('Textur fehlt: ' + url));
  i.src = url;
});

export function surface(name) {
  return A.cache('m:surface:' + name, () => {
    const s = SURFACES[name];
    const relief = A.canvas(s.px, s.px, s.draw);
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: s.roughness, metalness: s.metalness ?? 0, side: s.side ?? THREE.FrontSide,
      normalMap: tile(normalFrom(relief, s.bump ?? 0.6), s.size, false), normalScale: new THREE.Vector2(s.normal, s.normal),
    });
    let gone = false;
    m.addEventListener('dispose', () => { gone = true; m.normalMap?.dispose(); m.roughnessMap?.dispose(); });
    if (!s.photo) return m;
    m.map = tile(A.canvas(s.px, s.px, (ctx, w, h) => {
      ctx.fillStyle = s.tint; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'soft-light'; ctx.drawImage(relief, 0, 0);
    }), s.size, true);
    const swap = (slot, source, color) => {
      if (gone) return;
      m[slot]?.dispose();
      m[slot] = tile(source, s.size, color);
      m.needsUpdate = true;
    };
    const url = (kind) => `textures/${s.photo}_${kind}_1k.jpg`;
    const warn = (e) => console.warn(e.message + ' (Ersatztextur bleibt)');
    loadImage(url('diff')).then((i) => swap('map', A.canvas(i.width, i.height, (ctx) => { ctx.filter = s.filter; ctx.drawImage(i, 0, 0); }), true)).catch(warn);
    loadImage(url('nor_gl')).then((i) => swap('normalMap', i, false)).catch(warn);
    loadImage(url('rough')).then((i) => { swap('roughnessMap', i, false); m.roughness = Math.min(1, s.roughness * 1.25); }).catch(warn);
    return m;
  });
}

// Oberflächenklasse → Material (Klassen kommen aus den Materialnamen der spi3der-Modelle)
export const material = (cls) => (cls === 'glow' ? A.glowV() : cls === 'glass' ? A.glass() : surface(SURFACES[cls] ? cls : 'paint'));

// ---------- Umgebungslicht ----------
export function loadEnvironment(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  let env = pmrem.fromScene(room, 0.04), gone = false;
  room.dispose();
  scene.environment = env.texture;
  new HDRLoader().load('textures/studio_small_09_1k.hdr', (hdr) => {
    if (!gone) {
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      const next = pmrem.fromEquirectangular(hdr);
      env.dispose();
      env = next;
      scene.environment = env.texture;
    }
    hdr.dispose();
    pmrem.dispose();
  }, undefined, () => { console.warn('Umgebungsbild fehlt (RoomEnvironment bleibt)'); pmrem.dispose(); });
  return () => { gone = true; env.dispose(); };
}
