// Karten, Kartenrücken und Booster. Alles Canvas 2D, deterministisch aus den Kartendaten.
// Leitidee: jede Karte ist eine Schublade aus dem Kramladen, mit Schildhalter, Knopf und Preisliste.
import { GAME, CARDS, SETS, ELEMENTS, RARITIES, cardById } from '../data/cards.js';
import { monster, FIT } from './monster.js';
import { scene, canvas } from './scene.js';
import { rng, begin, eye, P, K, B } from './ink.js';

const TAU = Math.PI * 2;
const W = 500, H = 700;
const DISPLAY = 'Georgia, "Times New Roman", serif';
const TEXT = '"Trebuchet MS", "Segoe UI", sans-serif';
const INK = '#23162e';

const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const circle = (ctx, x, y, r, fill) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill(); };
function linear(ctx, x0, y0, x1, y1, colors) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}
/** Schrift; ist sie breiter als max, wird sie kleiner statt gequetscht */
function text(ctx, str, x, y, size, { font = TEXT, color = '#fff', align = 'center', max, weight = 'bold', outline } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  const w = ctx.measureText(str).width;
  if (max && w > max) ctx.font = `${weight} ${size *= max / w}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (outline) { ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.22; ctx.strokeStyle = outline; ctx.strokeText(str, x, y); }
  ctx.fillStyle = color; ctx.fillText(str, x, y);
  return Math.min(w, max ?? w);
}
function wrap(ctx, str, max) {
  const lines = [''];
  for (const word of str.split(' ')) {
    const t = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (ctx.measureText(t).width > max && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = t;
  }
  return lines;
}
/** Umbruch mit möglichst gleich langen Zeilen */
function balanced(ctx, str, max) {
  const best = wrap(ctx, str, max);
  for (let m = max - 12, next; (next = wrap(ctx, str, m)).length === best.length && best.length > 1 && m > 90; m -= 12) best.splice(0, best.length, ...next);
  return best;
}
function star(ctx, x, y, r, color, points = 4, k = 0.28) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2, d = i % 2 ? r * k : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}

// --- Element-Zeichen (Radius ~1) ---
function elementIcon(ctx, id, x, y, r, color = '#fff') {
  ctx.save(); ctx.translate(x, y); ctx.scale(r, r);
  ctx.fillStyle = ctx.strokeStyle = color; ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  if (id === 'glut') {
    ctx.moveTo(0.05, -1); ctx.bezierCurveTo(0.2, -0.4, 0.85, -0.2, 0.7, 0.4); ctx.bezierCurveTo(0.55, 1.1, -0.55, 1.1, -0.7, 0.4); ctx.bezierCurveTo(-0.8, -0.1, -0.45, -0.3, -0.35, -0.5); ctx.bezierCurveTo(-0.2, -0.1, 0.25, -0.2, 0.05, -1); ctx.fill();
  } else if (id === 'tropf') {
    ctx.moveTo(0, -1); ctx.bezierCurveTo(0.25, -0.5, 0.75, -0.1, 0.72, 0.35); ctx.bezierCurveTo(0.65, 1.2, -0.65, 1.2, -0.72, 0.35); ctx.bezierCurveTo(-0.75, -0.1, -0.25, -0.5, 0, -1); ctx.fill();
  } else if (id === 'moos') {
    ctx.moveTo(-0.8, 0.8); ctx.bezierCurveTo(-0.9, -0.4, -0.1, -0.9, 0.9, -0.9); ctx.bezierCurveTo(0.9, 0.1, 0.4, 0.9, -0.8, 0.8); ctx.fill();
  } else if (id === 'knister') {
    for (const [px, py] of [[0.25, -1], [-0.6, 0.15], [-0.05, 0.15], [-0.25, 1], [0.65, -0.2], [0.08, -0.2]]) ctx.lineTo(px, py);
    ctx.fill();
  } else if (id === 'staub') {
    for (const [px, py, s] of [[-0.35, 0.25, 0.5], [0.4, 0.35, 0.4], [0.1, -0.35, 0.45], [0.7, -0.6, 0.18], [-0.7, -0.45, 0.22]]) { ctx.moveTo(px + s, py); ctx.arc(px, py, s, 0, TAU); }
    ctx.fill();
  } else {
    ctx.lineWidth = 0.18;
    for (let i = 0; i < 6; i++) {
      ctx.save(); ctx.rotate((i * Math.PI) / 3); ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, -0.95); ctx.moveTo(-0.25, -0.85); ctx.lineTo(0, -0.62); ctx.lineTo(0.25, -0.85); ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}
/** Editionszeichen: Sofa, Mond, Dachfenster */
function setIcon(ctx, id, x, y, r, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(r, r); ctx.fillStyle = ctx.strokeStyle = color; ctx.beginPath();
  if (id === 'sofa') { ctx.roundRect(-0.75, -0.7, 1.5, 0.8, 0.3); ctx.roundRect(-1, -0.15, 2, 0.7, 0.22); ctx.rect(-0.8, 0.5, 0.22, 0.35); ctx.rect(0.58, 0.5, 0.22, 0.35); ctx.fill(); }
  else if (id === 'hof') { ctx.arc(0, 0, 0.9, 0.5, 4.6); ctx.quadraticCurveTo(-0.35, 0.3, 0.79, 0.43); ctx.fill(); }
  else { ctx.lineWidth = 0.24; ctx.arc(0, 0, 0.8, 0, TAU); ctx.moveTo(-0.8, 0); ctx.lineTo(0.8, 0); ctx.moveTo(0, -0.8); ctx.lineTo(0, 0.8); ctx.stroke(); }
  ctx.restore();
}

// Rahmen je Seltenheit: Grundton, Beschlag (Metallverlauf), Papier dunkel?
const FRAMES = {
  common: { base: ['#98a2a8', '#7b868e', '#66717a'], metal: ['#dfe4e7', '#8a949c', '#c4ccd1', '#6b757d'] },
  uncommon: { base: ['#4f9f73', '#2f7a55', '#1f5a3e'], metal: ['#f4dcae', '#a9773a', '#e8c287', '#7f5526'] },
  rare: { base: ['#3f79cf', '#2453a4', '#163570'], metal: ['#ffffff', '#8fa6c6', '#eef5ff', '#647ba0'] },
  epic: { base: ['#7c3cc0', '#4e1d8c', '#2b0d57'], metal: ['#ffeeb8', '#c8892a', '#ffe08a', '#8a5414'], dark: true },
  legendary: { base: ['#ffe48a', '#d9981c', '#8f5608'], metal: ['#fffbe0', '#e3a52a', '#fff0a8', '#a8650a'], dark: true },
  secret: { base: ['#241145', '#120826'], metal: ['#ff7ab8', '#ffd35c', '#7dffb2', '#59c8ff', '#b88bff', '#ff7ab8'], dark: true },
};

function rarityMark(ctx, rarity, x, y) {
  const i = RARITIES.findIndex(q => q.id === rarity), col = RARITIES[i].color;
  const n = [1, 2, 3, 3, 4, 5][i];
  for (let k = 0; k < n; k++) {
    const px = x - k * 19;
    if (i < 2) { circle(ctx, px, y, 7, INK); circle(ctx, px, y, 5.4, col); } else if (i < 4) { star(ctx, px, y, 11, INK, 4, 0.6); star(ctx, px, y, 8.6, col, 4, 0.6); } else { star(ctx, px, y, 12, INK, 5, 0.5); star(ctx, px, y, 9.6, col, 5, 0.48); }
  }
}
/** Strich mit Licht- und Schattenkante, wirkt geprägt */
function emboss(ctx, width, path, a = 0.45) {
  for (const [d, col] of [[1.3, `rgba(15,5,30,${a})`], [-1.1, `rgba(255,255,255,${a})`]]) { ctx.save(); ctx.translate(d, d); ctx.beginPath(); path(); ctx.strokeStyle = col; ctx.lineWidth = width; ctx.stroke(); ctx.restore(); }
}
/** Kleiner Beschlag: Schraube, Niete oder Edelstein */
function stud(ctx, x, y, r, metal, gem) {
  circle(ctx, x + 1, y + 2, r + 1.5, 'rgba(10,4,20,.55)'); circle(ctx, x, y, r + 1, INK); circle(ctx, x, y, r, linear(ctx, x - r, y - r, x + r, y + r, metal));
  if (gem) { circle(ctx, x, y, r * 0.68, INK); circle(ctx, x, y, r * 0.6, gem); circle(ctx, x - r * 0.2, y - r * 0.24, r * 0.18, '#fff'); } else { ctx.beginPath(); ctx.moveTo(x - r * 0.55, y + r * 0.4); ctx.lineTo(x + r * 0.55, y - r * 0.4); ctx.strokeStyle = 'rgba(30,18,40,.75)'; ctx.lineWidth = r * 0.24; ctx.stroke(); }
}
/** Messingleiste entlang eines Pfads */
function rail(ctx, path, width, metal) {
  ctx.lineJoin = 'round';
  path(); ctx.strokeStyle = 'rgba(16,8,28,.9)'; ctx.lineWidth = width + 5; ctx.stroke();
  path(); ctx.strokeStyle = linear(ctx, 0, 0, W, 520, [...metal, ...metal]); ctx.lineWidth = width; ctx.stroke();
  path(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = width * 0.2; ctx.stroke();
}

function renderFrame(ctx, card, tier, F, r) {
  rr(ctx, 0, 0, W, H, 30); ctx.fillStyle = linear(ctx, 0, 0, W * 0.6, H, F.base); ctx.fill();
  ctx.save(); ctx.clip();
  if (tier < 2) { // gestrichenes Holz
    for (let i = 0; i < 46; i++) { const y = r() * H; ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(170, y + r() * 14 - 7, 330, y + r() * 14 - 7, W, y + r() * 8 - 4); ctx.strokeStyle = i % 3 ? 'rgba(10,10,20,.13)' : 'rgba(255,255,255,.16)'; ctx.lineWidth = 0.8 + r() * 1.4; ctx.stroke(); }
  } else if (tier === 2) { // Emaille mit Fischgrät
    for (let y = -20; y < H + 20; y += 15) emboss(ctx, 1.6, () => { for (let x = 0; x <= W; x += 25) ctx.lineTo(x, y + (x / 25 % 2 ? 12 : 0)); }, 0.2);
  } else if (tier === 3) { // Damast aus Knöpfen
    for (let y = 0, k = 0; y < H + 30; y += 26, k++) for (let x = k % 2 ? 0 : 26; x < W + 26; x += 52) emboss(ctx, 1.6, () => { ctx.arc(x, y, 10, 0, TAU); for (const [u, v] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { ctx.moveTo(x + u + 1.2, y + v); ctx.arc(x + u, y + v, 1.2, 0, TAU); } ctx.moveTo(x + 26, y - 9); ctx.lineTo(x + 35, y); ctx.lineTo(x + 26, y + 9); ctx.lineTo(x + 17, y); ctx.closePath(); }, 0.3);
  } else { // getriebenes Gold
    for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; emboss(ctx, 2.2, () => { ctx.moveTo(250 + Math.cos(a) * 190, 250 + Math.sin(a) * 190); ctx.lineTo(250 + Math.cos(a) * 640, 250 + Math.sin(a) * 640); }, 0.42); }
  }
  ctx.restore();
  rr(ctx, 2.5, 2.5, W - 5, H - 5, 28); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  rr(ctx, 7, 7, W - 14, H - 14, 24); ctx.strokeStyle = linear(ctx, 0, 0, W, H, F.metal); ctx.lineWidth = [2, 3, 4.5, 5, 6][tier]; ctx.stroke();
  if (tier === 1) { ctx.setLineDash([9, 7]); rr(ctx, 14, 14, W - 28, H - 28, 18); ctx.strokeStyle = '#d6f2dd'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.setLineDash([]); }
}

/** Untere Schubladenfläche mit Preisliste, Spruch und Fußzeile */
function renderText(ctx, card, el, set, tier, F, full) {
  const fg = F.dark ? '#fbefd8' : '#2b1c38', sub = F.dark ? '#d9c8e6' : '#5a4a66';
  if (!full) {
    rr(ctx, 24, 452, 452, 224, [6, 6, 16, 16]);
    ctx.fillStyle = F.dark ? linear(ctx, 0, 452, 0, 676, tier === 3 ? ['#371a60', '#1a0b34'] : ['#4a1a22', '#210a12']) : linear(ctx, 0, 452, 0, 676, ['#fbf3df', '#ead9b8']); ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = el.color; ctx.globalAlpha = F.dark ? 0.2 : 0.16; ctx.fillRect(24, 452, 452, 106); ctx.globalAlpha = F.dark ? 0.1 : 0.09; elementIcon(ctx, el.id, 250, 606, 66, el.color); ctx.restore();
    rr(ctx, 24, 452, 452, 224, [6, 6, 16, 16]); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    if (tier >= 2) { rr(ctx, 30, 458, 440, 212, [3, 3, 11, 11]); ctx.strokeStyle = linear(ctx, 0, 452, W, 676, F.metal); ctx.lineWidth = 2; ctx.stroke(); }
  }
  // Angriff als Zeile einer Preisliste: Name ..... Schaden
  circle(ctx, 56, 521, 17, INK); circle(ctx, 56, 521, 14.5, el.color); elementIcon(ctx, el.id, 56, 521, 9);
  const w = text(ctx, card.attack.name, 82, 522, 28, { align: 'left', max: 268, color: fg });
  ctx.fillStyle = sub; for (let x = 82 + w + 12; x < 372; x += 10) { ctx.beginPath(); ctx.arc(x, 530, 1.9, 0, TAU); ctx.fill(); }
  ctx.beginPath(); for (const [x, y] of [[378, 521], [394, 499], [460, 499], [460, 543], [394, 543]]) ctx.lineTo(x, y); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = el.color; ctx.fill(); circle(ctx, 392, 521, 3.4, INK);
  text(ctx, String(card.attack.damage), 429, 522.5, 31, { outline: INK });
  // Spruch
  ctx.font = `italic 22px ${DISPLAY}`;
  const lines = balanced(ctx, card.flavor, 400);
  lines.forEach((l, i) => text(ctx, l, 250, 595 + (i - (lines.length - 1) / 2) * 27, 22, { weight: 'italic', color: fg, font: DISPLAY, max: 412, outline: full && 'rgba(18,8,38,.8)' }));
  // Fußzeile
  ctx.fillStyle = sub; ctx.globalAlpha = 0.45; ctx.fillRect(44, 634, 412, 1.4); ctx.globalAlpha = 1;
  setIcon(ctx, set.id, 53, 653, 9.5, sub); text(ctx, `${String(card.num).padStart(2, '0')}/36 · ${set.name}`, 72, 654, 16.5, { align: 'left', color: sub, max: 270 });
  rarityMark(ctx, card.rarity, 448, 653);
}

function renderCard(card) {
  const cv = canvas(W, H), ctx = cv.getContext('2d');
  const el = ELEMENTS.find(e => e.id === card.element), set = SETS.find(s => s.id === card.set);
  const tier = RARITIES.findIndex(q => q.id === card.rarity), full = tier === 5, F = FRAMES[card.rarity], r = rng(card.art.seed + 77);
  rr(ctx, 0, 0, W, H, 30); ctx.clip();
  if (!full) renderFrame(ctx, card, tier, F, r);

  // Fenster: oben rund wie ein Mauseloch; Geheimkarten randlos
  const win = () => rr(ctx, 28, 28, W - 56, 424, [128, 128, 6, 6]);
  ctx.save();
  if (!full) { win(); ctx.clip(); ctx.translate(28, 28); }
  scene(ctx, card.set, card.element, card.art.seed, full ? W : W - 56, full ? 560 : 424);
  ctx.restore();
  ctx.save();
  if (!full) { win(); ctx.clip(); }
  if (tier >= 3) { // Strahlenkranz
    ctx.save(); ctx.translate(250, 250); ctx.globalCompositeOperation = 'soft-light';
    for (let i = 0; i < 18; i++) { ctx.rotate(TAU / 18); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-36, -480); ctx.lineTo(36, -480); ctx.fillStyle = full ? hsl(i * 20, 100, 70, 0.8) : tier === 4 ? 'rgba(255,236,150,.9)' : 'rgba(236,205,255,.75)'; ctx.fill(); }
    ctx.restore();
  }
  ctx.restore();
  if (full) { ctx.fillStyle = linear(ctx, 0, 440, 0, 700, ['rgba(18,8,38,0)', 'rgba(18,8,38,.9)', 'rgba(18,8,38,.96)', 'rgba(10,4,24,1)']); ctx.fillRect(0, 440, W, 260); }
  else rail(ctx, win, [4, 5, 6, 7, 8][tier], F.metal);

  if (tier >= 3) for (let i = 0; i < 6 + tier * 3; i++) star(ctx, 44 + r() * 412, 50 + r() * 350, 4 + r() * 10, 'rgba(255,255,255,.92)', 4, 0.16);

  // Monster: ab "Selten" steigt es aus dem Rahmen
  const size = [368, 376, 398, 414, 428, 470][tier], ground = full ? 452 : 424;
  ctx.save();
  if (tier < 2) { win(); ctx.clip(); }
  put(ctx, card, 250 - size / 2, ground - size * 0.9, size);
  ctx.restore();

  renderText(ctx, card, el, set, tier, F, full);

  // Schildhalter mit dem Namen
  ctx.save(); ctx.shadowColor = 'rgba(10,4,20,.6)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5; rr(ctx, 36, 432, 428, 60, 12); ctx.fillStyle = INK; ctx.fill(); ctx.restore();
  rr(ctx, 39, 435, 422, 54, 10); ctx.fillStyle = linear(ctx, 39, 435, 461, 489, [...F.metal, ...F.metal]); ctx.fill();
  rr(ctx, 41, 437, 418, 50, 8); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  rr(ctx, 70, 441, 360, 42, 5); ctx.fillStyle = INK; ctx.fill(); rr(ctx, 72, 443, 356, 38, 4); ctx.fillStyle = linear(ctx, 0, 443, 0, 481, ['#d9c8a2', '#fdf6e4', '#fffaf0']); ctx.fill();
  for (const x of [54.5, 445.5]) stud(ctx, x, 462, 7, F.metal, tier >= 3 && RARITIES[tier].color);
  text(ctx, card.name, 250, 463.5, 31, { font: DISPLAY, color: INK, max: 336 });

  // Element als Siegel, Ausdauer als aufgenähter Knopf
  circle(ctx, 58, 62, 37, 'rgba(10,4,20,.45)'); circle(ctx, 57, 58, 36, INK); circle(ctx, 57, 58, 33, linear(ctx, 30, 30, 84, 86, F.metal)); circle(ctx, 57, 58, 27, INK);
  circle(ctx, 57, 58, 25.5, el.color); ctx.save(); circle(ctx, 57, 58, 25.5, 'rgba(0,0,0,0)'); ctx.clip(); circle(ctx, 66, 72, 30, 'rgba(20,0,40,.22)'); circle(ctx, 48, 42, 20, 'rgba(255,255,255,.25)'); ctx.restore(); elementIcon(ctx, el.id, 57, 58, 16);
  circle(ctx, 443, 62, 39, 'rgba(10,4,20,.45)'); circle(ctx, 442, 58, 38, INK); circle(ctx, 442, 58, 35, linear(ctx, 410, 24, 474, 92, ['#fffdf5', '#f3e4c4', '#cfb88c'])); circle(ctx, 442, 58, 27.5, 'rgba(90,60,30,.35)'); circle(ctx, 443, 59, 26.5, '#fbf1da');
  ctx.setLineDash([5, 4.4]); ctx.beginPath(); ctx.arc(442, 58, 31, 0, TAU); ctx.strokeStyle = el.color; ctx.lineWidth = 2.6; ctx.stroke(); ctx.setLineDash([]);
  text(ctx, String(card.hp), 442.5, 55, 25, { color: INK, max: 46 }); text(ctx, 'AUSDAUER', 442.5, 71, 8, { color: '#6d5470' });

  // Beschläge an den Ecken
  const ecken = [[17, 683], [483, 683], [250, 14], [17, 400], [483, 400]];
  if (tier === 1) for (const [x, y] of ecken.slice(0, 2)) stud(ctx, x + (x < 250 ? 4 : -4), y - 4, 5, F.metal);
  if (tier === 2) for (const [x, y] of ecken.slice(0, 2)) stud(ctx, x + (x < 250 ? 3 : -3), y - 3, 8, F.metal);
  if (tier === 3) for (const [x, y] of ecken) stud(ctx, x, y, 9, F.metal, '#d774ff');
  if (tier === 4) for (const [x, y] of ecken) { star(ctx, x, y, 19, INK, 8, 0.62); star(ctx, x, y, 16, '#fff2b0', 8, 0.6); stud(ctx, x, y, 8.5, F.metal, '#e8324a'); }
  if (full) { rr(ctx, 7, 7, W - 14, H - 14, 24); ctx.strokeStyle = INK; ctx.lineWidth = 13; ctx.stroke(); ctx.strokeStyle = linear(ctx, 0, 0, W, H, [...F.metal, ...F.metal]); ctx.lineWidth = 8; ctx.stroke(); rr(ctx, 17, 17, W - 34, H - 34, 16); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.2; ctx.stroke(); }
  return cv;
}
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

/** Regenbogenfolie: Bild und Rahmen schillern, das Textfeld bleibt ruhig */
function foilOverlay(ctx, seed) {
  const r = rng(seed + 5);
  ctx.save(); rr(ctx, 0, 0, W, H, 30); ctx.clip();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.roundRect(36, 432, 428, 244, 12); ctx.clip('evenodd');
  const bow = (n, a) => Array.from({ length: n + 1 }, (_, i) => hsl((i * 72) % 360, 100, 62, a));
  ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = linear(ctx, 0, 0, W, H * 0.7, bow(12, 0.5)); ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'color-dodge';
  for (let y = 0, k = 0; y < H; y += 34, k++) for (let x = k % 2 ? 0 : 20; x < W + 20; x += 40) star(ctx, x, y, 11, hsl((x + y) % 360, 90, 55, 0.3), 4, 0.35);
  ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = linear(ctx, 0, 0, W, H * 0.55, ['#0000', '#0000', 'rgba(255,255,255,.34)', '#0000', '#0000', 'rgba(160,230,255,.26)', '#0000']); ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) star(ctx, r() * W, r() * H, 5 + r() * 13, `rgba(255,255,255,${0.4 + r() * 0.5})`, 4, 0.14);
  ctx.restore();
}

const cache = new Map();
function memo(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}
// Große Vorlagen (je 1,4 MB) nur für die zuletzt benutzten Karten behalten; die Data-URLs bleiben alle.
const masters = new Map(), MASTERS = 48;
// Gold: warmer Metallton mit Doppelrahmen. RGB: Prismaschleier mit Regenbogenrahmen.
function variantOverlay(cv, variant, seed) {
  const ctx = cv.getContext('2d');
  if (variant === 'holo') return foilOverlay(ctx, seed);
  const { width: w, height: h } = cv;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  const stops = variant === 'gold' ? ['#8a6420', '#ffe7a0', '#b5862d', '#fff3c4', '#8a6420']
    : ['#ff2d55', '#ffb020', '#3be26b', '#22c7ff', '#8a5cff', '#ff2d95'];
  stops.forEach((c, i) => grad.addColorStop(i / (stops.length - 1), c));
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = variant === 'gold' ? 0.75 : 0.55;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.strokeStyle = grad;
  ctx.lineWidth = w * 0.035;
  ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
  if (variant === 'gold') { ctx.lineWidth = w * 0.006; ctx.strokeRect(w * 0.055, w * 0.055, w * 0.89, h - w * 0.11); }
  ctx.restore();
}
function master(card, foil) {
  const key = `${card.id}|${foil}`;
  let cv = masters.get(key);
  if (cv) masters.delete(key);
  else { cv = renderCard(card); if (foil) variantOverlay(cv, foil, card.art.seed); }
  masters.set(key, cv);
  if (masters.size > MASTERS) masters.delete(masters.keys().next().value);
  return cv;
}
function scaled(src, width) {
  const cv = canvas(width, (width * src.height) / src.width), ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, cv.width, cv.height);
  return cv;
}

// variant: 'holo' | 'gold' | 'rgb'; foil: true ist gleichbedeutend mit 'holo'
export function drawCard(card, { foil = false, variant = null, width = 250 } = {}) {
  return scaled(master(card, variant || (foil ? 'holo' : false)), width); // immer eine neue Canvas, der Aufrufer darf sie einhängen oder bemalen
}

export function cardURL(card, { foil = false, variant = null, width = 250 } = {}) {
  return memo(`url|${card.id}|${variant || foil}|${width}`, () => drawCard(card, { foil, variant, width }).toDataURL());
}

/** Zeichnet das Monster in das Quadrat mit linker oberer Ecke (x, y) und Kantenlänge size. */
export function drawMonster(ctx, card, x, y, size) {
  const k = FIT[card.id] ?? 1;
  put(ctx, card, x + size * (1 - k) / 2, y + size * 0.9 * (1 - k), size * k);
}
function put(ctx, card, x, y, size) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 100, size / 100);
  monster(ctx, card);
  ctx.restore();
}

/** Schriftzug: Buchstaben tanzen leicht, dicke Kontur, Goldverlauf */
function logo(ctx, x, y, size, max) {
  const str = GAME.tcgName;
  ctx.save(); ctx.font = `bold ${size}px ${DISPLAY}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const k = Math.min(1, max / ctx.measureText(str).width); ctx.translate(x, y); ctx.scale(k, k);
  const pos = [...str].map((ch, i) => [ch, ctx.measureText(str.slice(0, i)).width - ctx.measureText(str).width / 2, Math.sin(i * 1.7) * size * 0.05 + (i ? 0 : -size * 0.02), Math.sin(i * 2.3) * 0.06]);
  for (const pass of [0, 1, 2, 3]) for (const [ch, px, py, rot] of pos) {
    ctx.save(); ctx.translate(px, py + (pass === 0 ? size * 0.07 : 0)); ctx.rotate(rot);
    if (pass < 2) { ctx.strokeStyle = pass ? '#2a1238' : '#12061e'; ctx.lineWidth = size * 0.26; ctx.strokeText(ch, 0, 0); }
    else if (pass === 2) { ctx.strokeStyle = '#fff6da'; ctx.lineWidth = size * 0.075; ctx.strokeText(ch, 0, 0); }
    else { ctx.fillStyle = linear(ctx, 0, -size * 0.42, 0, size * 0.36, ['#fff3a8', '#ffc62e', '#f07a1c', '#d2402a']); ctx.fillText(ch, 0, 0); }
    ctx.restore();
  }
  ctx.restore();
}

// --- Kartenrücken: Schubladenschrank, in der offenen Lade wird etwas wach ---
export function cardBackURL() {
  return memo('back', () => {
    const cv = canvas(W, H), ctx = cv.getContext('2d'), r = rng(4711), brass = ['#ffeeb8', '#b9802c', '#ffe08a', '#8a5414'];
    rr(ctx, 0, 0, W, H, 30); ctx.clip(); ctx.fillStyle = linear(ctx, 0, 0, W, H, ['#1d5560', '#123a45', '#0a242e']); ctx.fillRect(0, 0, W, H);
    begin(ctx, CARDS[0]); // Zeichenwerkzeug auf diese Canvas richten
    const wood = [186, 46, 27], lade = (x, y, w, h) => { P(K(x, y, w, h, 7), wood, { line: 2.4, tex: 'holz' }); emboss(ctx, 2, () => ctx.roundRect(x - w / 2 + 9, y - h / 2 + 9, w - 18, h - 18, 4), 0.35); };
    const ids = [...ELEMENTS, ...ELEMENTS].map(e => e.id);
    [90, 610].forEach(y => [0, 1, 2].forEach(i => { const x = 98 + i * 152; lade(x, y, 142, 108); circle(ctx, x, y + 26, 13, INK); circle(ctx, x, y + 25, 11, linear(ctx, x - 11, y + 14, x + 11, y + 36, brass)); circle(ctx, x - 3, y + 21, 3, '#fff8dc'); rr(ctx, x - 31, y - 36, 62, 38, 5); ctx.fillStyle = INK; ctx.fill(); rr(ctx, x - 28, y - 33, 56, 32, 3); ctx.fillStyle = '#f7e9c8'; ctx.fill(); const id = ids[i + (y > 300 ? 3 : 0)]; elementIcon(ctx, id, x, y - 17, 12, ELEMENTS.find(e => e.id === id).color); }));
    // offene Lade
    lade(250, 350, 446, 392); rr(ctx, 54, 206, 392, 190, 14); ctx.fillStyle = '#07131a'; ctx.fill(); ctx.save(); ctx.clip();
    const g = ctx.createRadialGradient(250, 330, 10, 250, 330, 230); g.addColorStop(0, 'rgba(255,190,80,.6)'); g.addColorStop(1, 'rgba(255,190,80,0)'); ctx.fillStyle = g; ctx.fillRect(54, 206, 392, 190);
    for (const [x, y, s, hue] of [[118, 330, 40, 280], [196, 288, 46, 14], [298, 280, 52, 100], [384, 326, 44, 208], [250, 360, 54, 45], [160, 382, 34, 190], [342, 384, 36, 330]]) {
      const q = [hue, 40, 26]; P(B(x - s, y + s * 1.4, x - s * 0.95, y - s * 0.1, x - s * 0.6, y - s * 0.75, x, y - s * 0.9, x + s * 0.6, y - s * 0.75, x + s * 0.95, y - s * 0.1, x + s, y + s * 1.4), q, { line: 3, tex: 'fell' });
      const o = { iris: [(hue + 170) % 360, 85, 56], skin: q, lid: r() * 0.4, tilt: r() * 0.5 - 0.1 }; ctx.save(); ctx.translate(x, y - s * 0.1); ctx.scale(4, 4); eye(-s * 0.095, 0, s * 0.082, [0, -0.3], o, -1); eye(s * 0.095, 0, s * 0.075, [0, -0.3], o, 1); ctx.restore();
    }
    ctx.fillStyle = linear(ctx, 0, 206, 0, 250, ['rgba(0,0,0,.75)', 'rgba(0,0,0,0)']); ctx.fillRect(54, 206, 392, 50); ctx.restore();
    lade(250, 464, 460, 134); logo(ctx, 250, 446, 76, 400); text(ctx, 'AUS DEM KRAMLADEN', 250, 508, 19, { color: '#ffe3a6', max: 380 });
    rr(ctx, 6, 6, W - 12, H - 12, 25); ctx.strokeStyle = INK; ctx.lineWidth = 14; ctx.stroke(); ctx.strokeStyle = linear(ctx, 0, 0, W, H, [...brass, ...brass]); ctx.lineWidth = 8; ctx.stroke();
    return scaled(cv, 500).toDataURL();
  });
}

// --- Booster ---
const PACK_W = 400, PACK_H = 600;
function renderPack(setId) {
  const set = SETS.find(s => s.id === setId), [l1, l2] = CARDS.filter(c => c.set === setId && c.rarity === 'legendary'), secret = cardById.get(`${setId}-36`);
  const cv = canvas(PACK_W, PACK_H), ctx = cv.getContext('2d'), r = rng(set.level * 131);

  // Tüte mit gezackter Schweißnaht
  const tuete = new Path2D();
  tuete.moveTo(12, 14);
  for (let x = 12; x < 388; x += 9.4) { tuete.lineTo(x + 4.7, 5); tuete.lineTo(x + 9.4, 14); }
  tuete.bezierCurveTo(378, 200, 398, 400, 388, 586);
  for (let x = 388; x > 12; x -= 9.4) { tuete.lineTo(x - 4.7, 595); tuete.lineTo(x - 9.4, 586); }
  tuete.bezierCurveTo(2, 400, 22, 200, 12, 14);
  ctx.save(); ctx.clip(tuete);
  scene(ctx, setId, { sofa: 'tropf', hof: 'staub', dach: 'glut' }[setId], set.level * 77, PACK_W, PACK_H);
  ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = set.color2; ctx.globalAlpha = 0.5; ctx.fillRect(0, 0, 400, 600); ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(200, 320); for (let i = 0; i < 16; i++) { ctx.rotate(TAU / 16); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-40, -460); ctx.lineTo(40, -460); ctx.fillStyle = 'rgba(255,240,190,.75)'; ctx.fill(); } ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = linear(ctx, 0, 0, 0, 190, [set.color, `${set.color}cc`, `${set.color}00`]); ctx.fillRect(0, 0, 400, 190);

  // Beide Legendären hinten, das Geheime vorn
  put(ctx, l1, -22, 146, 206); put(ctx, l2, 216, 146, 206);
  put(ctx, secret, 42, 200, 316);
  ctx.fillStyle = linear(ctx, 0, 466, 0, 560, [`${set.color}00`, set.color, set.color]); ctx.fillRect(0, 466, 400, 134);

  logo(ctx, 200, 92, 84, 334);
  // Editionsschild wie auf der Karte
  const metal = ['#fff3c4', '#c98f2e', '#ffe494', '#8a5414'];
  rr(ctx, 48, 484, 304, 52, 11); ctx.fillStyle = INK; ctx.fill(); rr(ctx, 51, 487, 298, 46, 9); ctx.fillStyle = linear(ctx, 51, 487, 349, 533, [...metal, ...metal]); ctx.fill();
  rr(ctx, 78, 493, 244, 34, 4); ctx.fillStyle = INK; ctx.fill(); rr(ctx, 80, 495, 240, 30, 3); ctx.fillStyle = '#fdf4de'; ctx.fill(); for (const x of [64.5, 335.5]) stud(ctx, x, 510, 6, metal);
  text(ctx, set.name, 200, 511, 25, { font: DISPLAY, color: INK, max: 226 });
  text(ctx, `BOOSTER · EDITION ${SETS.indexOf(set) + 1}`, 200, 147, 15, { color: '#fff6da', outline: '#1a0c26' });

  // Folie: Knitterlichter, Längsglanz, Schweißnähte
  for (let i = 0; i < 15; i++) { const y = r() < 0.5 ? 46 + r() * 60 : 500 + r() * 50, x = r() * 400, d = r() * 40 - 20; ctx.beginPath(); ctx.moveTo(x, y < 300 ? 46 : 554); ctx.quadraticCurveTo(x + d * 0.3, y, x + d, y < 300 ? y + 34 : y - 34); ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.2)'; ctx.lineWidth = 1 + r() * 3; ctx.stroke(); }
  ctx.fillStyle = linear(ctx, 0, 0, 400, 0, ['rgba(0,0,0,.55)', 'rgba(255,255,255,.3)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0)', 'rgba(255,255,255,.16)', 'rgba(0,0,0,.05)', 'rgba(0,0,0,.6)']); ctx.fillRect(0, 0, 400, 600);
  for (const y of [0, 554]) {
    ctx.fillStyle = linear(ctx, 0, 0, 400, 0, ['#8a93a3', '#f4f7fb', '#aab3c2', '#e6ebf2', '#8a93a3', '#dfe5ee', '#7d8696']); ctx.fillRect(0, y, 400, 46);
    for (let x = 0; x < 400; x += 7) { ctx.fillStyle = 'rgba(30,24,50,.3)'; ctx.fillRect(x, y, 2.6, 46); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x + 2.6, y, 1.2, 46); }
    ctx.fillStyle = 'rgba(10,6,20,.4)'; ctx.fillRect(0, y ? 551 : 46, 400, 3);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,6,20,.75)'; ctx.lineWidth = 2.4; ctx.stroke(tuete);
  return cv;
}

export function drawPackArt(setId, width = 200) {
  return scaled(memo(`pack|${setId}`, () => renderPack(setId)), width);
}

export function packURL(setId) {
  return memo(`packurl|${setId}`, () => drawPackArt(setId, 200).toDataURL());
}
