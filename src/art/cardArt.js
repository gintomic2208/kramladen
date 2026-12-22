// Karten, Kartenrücken und Booster. Deterministisch aus den Kartendaten; die Bilder kommen aus dem 3D-Studio (studio.js).
// Leitidee: Museumskatalog. Mattes Papier, feine Linie, ein Foto, wenig Schrift.
import { GAME, CARDS, SETS, ELEMENTS, RARITIES } from '../data/cards.js';
import { rng, M, at, ring, lathe, cyl, times } from './build.js';
import { shoot } from './studio.js';
import { SOFA } from './kram-sofa.js';
import { HOF } from './kram-hof.js';
import { DACH } from './kram-dach.js';

/** Karten-id -> Modell */
export const KRAMLINGE = { ...SOFA, ...HOF, ...DACH };

const TAU = Math.PI * 2;
const W = 500, H = 700; // Maßeinheiten der Karte; gezeichnet wird direkt in Zielgröße
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
function linear(ctx, x0, y0, x1, y1, colors) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}
/** Schrift; ist sie breiter als max, wird sie kleiner statt gequetscht */
function text(ctx, str, x, y, size, { font = SERIF, color = '#fff', align = 'center', max, weight = '', space = 0 } = {}) {
  ctx.letterSpacing = `${space}px`; ctx.font = `${weight} ${size}px ${font}`;
  const w = ctx.measureText(str).width;
  if (max && w > max) ctx.font = `${weight} ${size * max / w}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(str, x, y);
  ctx.letterSpacing = '0px';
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

const cache = new Map();
function memo(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}
// Fotos (je bis 1 MB) nur für die zuletzt benutzten Karten behalten; die Data-URLs bleiben alle.
const photos = new Map(), PHOTOS = 60;
function photo(card, w, h, opts = {}) {
  const key = `${card.id}|${w}|${h}|${!!opts.cut}`;
  let cv = photos.get(key);
  if (cv) photos.delete(key);
  else {
    cv = canvas(w, h); const ctx = cv.getContext('2d'), img = shoot(card, KRAMLINGE[card.id] || card.make, { w, h, ...opts });
    if (img) ctx.drawImage(img, 0, 0);
    else { // ohne WebGL: ruhige Fläche mit Element-Zeichen
      const c = TINT[card.element][0];
      if (!opts.cut) { ctx.fillStyle = linear(ctx, 0, 0, 0, h, ['#4a4640', '#211e1b']); ctx.fillRect(0, 0, w, h); }
      elementIcon(ctx, card.element, w / 2, h / 2, Math.min(w, h) * 0.28, c);
    }
  }
  photos.set(key, cv);
  if (photos.size > PHOTOS) photos.delete(photos.keys().next().value);
  return cv;
}
const grain = () => memo('grain', () => {
  const cv = canvas(160, 160), ctx = cv.getContext('2d'), d = ctx.createImageData(160, 160), r = rng(5);
  for (let i = 0; i < d.data.length; i += 4) { const v = r() < 0.5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = r() * 20; }
  ctx.putImageData(d, 0, 0); return cv;
});
function paper(ctx, color, w = W, h = H) { ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); ctx.fillStyle = ctx.createPattern(grain(), 'repeat'); ctx.fillRect(0, 0, w, h); }

// Gedämpfte Elementfarben: auf hellem und auf dunklem Papier
const TINT = { glut: ['#93432a', '#d98a66'], tropf: ['#38607c', '#86aecb'], moos: ['#53652f', '#a3b577'], knister: ['#8a6a1c', '#d6b560'], staub: ['#6b5c70', '#b8a9bd'], reif: ['#4f7f8b', '#a3ccd6'] };
const SILVER = ['#8d959c', '#eef1f3', '#a3abb2', '#dfe4e8', '#8d959c'], GOLDFOIL = ['#8c6a2c', '#ecd596', '#b18a42', '#f3e2b0', '#8c6a2c'], SPECTRUM = ['#c4566e', '#c9a04e', '#6fae78', '#4f9fc0', '#7d72c4', '#b8609c'];
// Papier, Linie, Schrift je Seltenheit
const FRAMES = {
  common: { paper: '#d8d2c5', line: ['#8f8878'], ink: '#26231f', sub: '#6a6356' },
  uncommon: { paper: '#abae9f', line: ['#5f6d58'], ink: '#1f261e', sub: '#4f5b49' },
  rare: { paper: '#2f3d4b', line: SILVER, ink: '#eceff1', sub: '#a3b0bc', dark: 1 },
  epic: { paper: '#38273b', line: ['#9a7a52', '#dcc098', '#a5845a', '#dcc098'], ink: '#f1e9ee', sub: '#b8a4b8', dark: 1 },
  legendary: { paper: '#151417', line: GOLDFOIL, ink: '#f3ead6', sub: '#b5a27a', dark: 1 },
  secret: { paper: '#0d0c10', line: SILVER, ink: '#f4f1ec', sub: '#c2bcc4', dark: 1 },
};
const GOLDCARD = { line: ['#5e431a', '#a37a34', '#5e431a'], ink: '#2a1c08', sub: '#5e4517' }, RGBCARD = { line: SPECTRUM, ink: '#f6f5f8', sub: '#c6c4d0', dark: 1 };

/** Kartenbild ohne Hülle in Einheiten W x H, auf eine Canvas mit pxW Pixeln Breite. */
function face(card, variant, grade, pxW) {
  const cv = canvas(pxW, pxW * H / W), ctx = cv.getContext('2d'); ctx.scale(cv.width / W, cv.height / H); ctx.imageSmoothingQuality = 'high';
  const set = SETS.find((s) => s.id === card.set), el = ELEMENTS.find((e) => e.id === card.element), tier = RARITIES.findIndex((q) => q.id === card.rarity), full = tier === 5;
  const F = !full && variant === 'gold' ? GOLDCARD : !full && variant === 'rgb' ? RGBCARD : variant ? { ...FRAMES[card.rarity], line: { holo: SILVER, gold: GOLDFOIL, rgb: SPECTRUM }[variant] } : FRAMES[card.rarity];
  const tint = TINT[card.element][F.dark ? 1 : 0], S = pxW > 520 ? 2 : pxW > 200 ? 1 : 0.5, r = rng(card.art.seed + 77);
  rr(ctx, 0, 0, W, H, 22); ctx.clip();
  if (full) { paper(ctx, F.paper); }
  else if (variant === 'gold') { // gebürstetes Goldpapier
    ctx.fillStyle = linear(ctx, 0, 0, W, H, ['#a88443', '#d9bd7c', '#b8934d', '#e6d09a', '#ab8646', '#cfb06c']); ctx.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 1.6) { ctx.fillStyle = r() < 0.5 ? 'rgba(255,246,214,.13)' : 'rgba(70,44,8,.10)'; ctx.fillRect(0, y, W, 0.9); }
  } else if (variant === 'rgb') { // schwarzes Prismenpapier
    paper(ctx, '#131318'); ctx.save(); ctx.globalAlpha = 0.42; ctx.fillStyle = linear(ctx, 0, 0, W, H, [...SPECTRUM, ...SPECTRUM]); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 0.3; ctx.strokeStyle = '#08080c'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = -H; i < W; i += 7) { ctx.moveTo(i, 0); ctx.lineTo(i + H, H); } ctx.stroke(); ctx.restore();
  } else paper(ctx, F.paper);

  // Zentrierung: das Druckbild sitzt je nach Note neben der Kartenmitte
  const off = grade ? [0, 17, 15, 12.5, 10, 8, 6, 4, 2.4, 1, 0][grade] : 0, dir = rng(card.art.seed + 5)() * TAU;
  ctx.save(); ctx.translate(Math.sign(Math.cos(dir)) * off * (0.55 + 0.45 * Math.abs(Math.cos(dir))), Math.sign(Math.sin(dir)) * off * (0.55 + 0.45 * Math.abs(Math.sin(dir))));
  const [x, y, w, h] = full ? [-20, -28, 540, 756] : [36, 84, 428, 376];
  ctx.drawImage(full ? photo(card, 500 * S, 700 * S, { zoom: 1.24, y: 0.6 }) : photo(card, 428 * S, 376 * S), x, y, w, h);
  if (full) { ctx.fillStyle = linear(ctx, 0, 430, 0, 560, ['rgba(9,8,12,0)', 'rgba(9,8,12,.86)']); ctx.fillRect(-20, 430, 540, 130); ctx.fillStyle = 'rgba(9,8,12,.86)'; ctx.fillRect(-20, 560, 540, 170); ctx.fillStyle = linear(ctx, 0, -20, 0, 120, ['rgba(9,8,12,.75)', 'rgba(9,8,12,0)']); ctx.fillRect(-20, -21, 540, 141); }
  if (variant) foil(ctx, variant, x, y, w, h, r);
  if (!full) { ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1.2; ctx.strokeRect(x, y, w, h); }
  // feine Prägelinie
  const line = F.line.length > 1 ? linear(ctx, 0, 0, W, H, [...F.line, ...F.line]) : F.line[0];
  ctx.strokeStyle = line; ctx.lineWidth = tier >= 2 || variant ? 2.6 : 1.6; rr(ctx, 21, 21, 458, 658, 5); ctx.stroke();
  if (tier >= 4) { ctx.lineWidth = 1; rr(ctx, 26.5, 26.5, 447, 647, 3); ctx.stroke(); }

  elementIcon(ctx, el.id, 50, 54, 11.5, tint);
  text(ctx, card.name, 72, 55, 31, { align: 'left', color: F.ink, max: 262 });
  text(ctx, String(card.hp), 462, 55, 30, { align: 'right', color: F.ink }); text(ctx, 'AUSDAUER', 404, 58, 9.5, { font: SANS, align: 'right', color: F.sub, space: 1 });
  text(ctx, `${el.name} · ${RARITIES[tier].name}`.toUpperCase(), 38, 479, 14.5, { font: SANS, align: 'left', color: tint, space: 2.2, weight: '600' });
  text(ctx, card.attack.name, 38, 518, 27, { align: 'left', color: F.ink, max: 330 }); text(ctx, String(card.attack.damage), 462, 518, 34, { align: 'right', color: F.ink });
  const rule = (ry) => { ctx.globalAlpha = 0.45; ctx.fillStyle = F.sub; ctx.fillRect(38, ry, 424, 1.2); ctx.globalAlpha = 1; };
  rule(546); ctx.font = `italic 21px ${SERIF}`;
  const lines = balanced(ctx, card.flavor, 410); lines.forEach((l, i) => text(ctx, l, 38, 588 + (i - (lines.length - 1) / 2) * 27, 21, { align: 'left', weight: 'italic', color: F.ink, max: 424 }));
  rule(630); setIcon(ctx, set.id, 47, 653, 8, F.sub); text(ctx, `${String(card.num).padStart(2, '0')}/36   ${set.name}`, 64, 654, 14.5, { font: SANS, align: 'left', color: F.sub, max: 290 });
  for (let i = 0; i <= tier; i++) { ctx.save(); ctx.translate(456 - i * 15, 653); ctx.rotate(Math.PI / 4); ctx.fillStyle = tier >= 2 ? line : F.sub; ctx.fillRect(-3.8, -3.8, 7.6, 7.6); ctx.restore(); }
  ctx.restore();
  if (grade && grade < 10) wear(ctx, grade, rng(card.art.seed * 3 + 11));
  // Schnittkante
  rr(ctx, 0.8, 0.8, W - 1.6, H - 1.6, 21); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  return cv;
}

/** Folienglanz über dem Foto: holo = weiche Regenbogenbahnen, gold = warmer Metallton, rgb = harte Prismenfelder */
function foil(ctx, variant, x, y, w, h, r) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (variant === 'gold') { ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.8; ctx.fillStyle = linear(ctx, x, y, x + w, y + h, GOLDFOIL); ctx.fillRect(x, y, w, h); }
  else if (variant === 'holo') {
    ctx.globalCompositeOperation = 'color-dodge'; ctx.globalAlpha = 0.34; ctx.fillStyle = linear(ctx, x, y + h * 0.1, x + w, y + h * 0.9, ['#000', '#5a2438', '#4e4420', '#1f4e30', '#000', '#183c54', '#3a2a58', '#000', '#5a2438', '#4a4420', '#000']); ctx.fillRect(x, y, w, h);
    ctx.globalCompositeOperation = 'screen'; for (let i = 0; i < 260; i++) { ctx.globalAlpha = 0.12 + r() * 0.4; ctx.fillStyle = SPECTRUM[Math.floor(r() * 6)]; const s = 0.8 + r() * r() * 2.6; ctx.fillRect(x + r() * w, y + r() * h, s, s); }
  } else {
    ctx.globalCompositeOperation = 'color-dodge';
    for (let i = -6; i < 14; i++) for (let j = 0; j < 9; j++) { const a = x + i * 48 + j * 24, b = y + j * 48 * h / 376; ctx.globalAlpha = 0.1 + r() * 0.26; ctx.fillStyle = SPECTRUM[(i + 12 + j * 2) % 6]; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a + 48, b); if (r() < 0.5) ctx.lineTo(a + 72, b + 48); ctx.lineTo(a + 24, b + 48 * h / 376); ctx.fill(); }
  }
  ctx.restore();
}

/** Gebrauchsspuren. Gleicher Zufall für alle Noten: jede schlechtere Note trägt die Schäden der besseren und mehr. */
function wear(ctx, grade, r) {
  const s = (10 - grade) / 9, edge = [], n = Math.round(900 * s ** 1.7) + 3; ctx.save(); ctx.globalCompositeOperation = 'source-atop';
  if (grade <= 6) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(196,164,104,${0.055 * (7 - grade)})`; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-atop'; }
  // Kanten und Ecken: der helle Karton kommt durch
  for (let i = 0; i < 900; i++) edge.push([r(), r(), r(), r()]);
  for (const [a, b, c, d] of edge.slice(0, n)) {
    const q = c * 4 | 0, corner = a < 0.45, t = corner ? (a < 0.225 ? b * b * 0.09 : 1 - b * b * 0.09) : b, size = (0.7 + d ** 4 * 7) * (0.45 + s) * (corner ? 1.5 : 1), px = q < 2 ? t * W : q === 2 ? 0 : W, py = q < 2 ? q * H : t * H;
    ctx.fillStyle = `rgba(243,238,226,${0.5 + 0.5 * s})`; ctx.beginPath(); ctx.ellipse(px, py, q < 2 ? size * 2.2 : size, q < 2 ? size : size * 2.2, 0, 0, TAU); ctx.fill();
  }
  for (const [cx, cy] of [[0, 0], [W, 0], [0, H], [W, H]]) { const R = (r() * 0.5 + 0.7) * 34 * s ** 1.8; if (R > 1.5) { ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, k = R * (0.75 + r() * 0.5); ctx.lineTo(cx + Math.cos(a) * k + (cx ? -5 : 5), cy + Math.sin(a) * k + (cy ? -5 : 5)); } ctx.fillStyle = '#ece6d8'; ctx.fill(); ctx.strokeStyle = 'rgba(80,66,50,.35)'; ctx.lineWidth = 1; ctx.stroke(); } else for (let i = 0; i < 14; i++) r(); }
  // Kratzer: helle Rille mit dunkler Flanke
  const scratch = Array.from({ length: 90 }, () => [r(), r(), r(), r(), r()]);
  for (const [a, b, c, d, e] of scratch.slice(0, Math.round(90 * s ** 1.9))) {
    const px = a * W, py = b * H, ang = c < 0.7 ? 0.6 + d * 0.7 : d * TAU, l = 14 + e * e * 300 * s + 20 * s, ex = px + Math.cos(ang) * l, ey = py + Math.sin(ang) * l;
    for (const [o, col] of [[1.1, `rgba(20,14,10,${0.35 * s + 0.1})`], [0, `rgba(250,246,238,${0.22 + 0.5 * s * (0.4 + e)})`]]) { ctx.beginPath(); ctx.moveTo(px + o, py + o); ctx.quadraticCurveTo((px + ex) / 2 + (d - 0.5) * 14 + o, (py + ey) / 2 + o, ex + o, ey + o); ctx.strokeStyle = col; ctx.lineWidth = 0.6 + d * 1.1 * (0.5 + s); ctx.stroke(); }
  }
  // Flecken
  const spots = Array.from({ length: 5 }, () => [r(), r(), r()]);
  ctx.globalCompositeOperation = 'multiply';
  for (const [a, b, c] of spots.slice(0, [0, 5, 3, 1][grade] || 0)) { const R = 24 + c * 60, x = 40 + a * 420, y = 60 + b * 580, g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, 'rgba(150,112,62,.32)'); g.addColorStop(0.82, 'rgba(140,100,52,.4)'); g.addColorStop(0.93, 'rgba(96,62,28,.62)'); g.addColorStop(1, 'rgba(110,74,34,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, R, R * (0.75 + c * 0.25), a * 3, 0, TAU); ctx.fill(); }
  // Knicke: gebrochene Farbschicht, eine Seite im Schatten
  ctx.globalCompositeOperation = 'source-atop';
  const folds = [[0, 0.2 + r() * 0.12, 0.34 + r() * 0.1, 0], [1, 0.62 + r() * 0.1, 0.55 + r() * 0.1, 1], [0, 0.52 + r() * 0.1, 1, 0.42 + r() * 0.1], [0.72, 0, 1, 0.16 + r() * 0.06]];
  for (const [ax, ay, bx, by] of folds.slice(0, Math.max(0, 5 - grade))) {
    const p = Array.from({ length: 26 }, (_, i) => [(ax + (bx - ax) * i / 25) * W + (r() - 0.5) * 3.4, (ay + (by - ay) * i / 25) * H + (r() - 0.5) * 3.4]), draw = (dx, dy, lw, col) => { ctx.beginPath(); p.forEach(([x, y]) => ctx.lineTo(x + dx, y + dy)); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); };
    draw(5, 5, 12, `rgba(10,8,6,${0.12 + 0.12 * s})`); draw(-4, -4, 8, 'rgba(255,252,244,.1)'); draw(1.4, 1.4, 2.4, 'rgba(30,22,14,.5)'); draw(0, 0, 1.2 + 1.6 * s, '#efe9dc');
    for (const [x, y] of p) if (r() < 0.55 * s) { ctx.beginPath(); ctx.ellipse(x, y, 1.5 + r() * 6 * s, 1 + r() * 2.5, r() * 3, 0, TAU); ctx.fillStyle = '#efe9dc'; ctx.fill(); }
  }
  ctx.restore();
}

const VERDICT = ['', 'Schlecht', 'Stark bespielt', 'Bespielt', 'Mäßig', 'Ordentlich', 'Gut', 'Sehr gut', 'Fast neu', 'Neuwertig', 'Makellos'];
/** Klarsichthülle der Kramling-Gradinganstalt, gleiche Außenmaße wie eine Karte */
function slab(card, variant, grade, pxW) {
  const cv = canvas(pxW, pxW * H / W), ctx = cv.getContext('2d'), k = cv.width / W; ctx.scale(k, k); ctx.imageSmoothingQuality = 'high';
  const top = grade === 10, set = SETS.find((s) => s.id === card.set);
  rr(ctx, 1, 1, W - 2, H - 2, 20); ctx.fillStyle = linear(ctx, 0, 0, W, H, ['rgba(226,233,237,.78)', 'rgba(186,197,204,.62)', 'rgba(222,229,233,.74)', 'rgba(170,182,190,.66)']); ctx.fill();
  for (const [i, a, c] of [[1.5, 2.4, 'rgba(255,255,255,.85)'], [4.5, 2, 'rgba(70,84,94,.45)'], [12, 1.4, 'rgba(255,255,255,.6)'], [14, 1.2, 'rgba(70,84,94,.3)']]) { rr(ctx, i, i, W - 2 * i, H - 2 * i, 20 - i * 0.7); ctx.strokeStyle = c; ctx.lineWidth = a; ctx.stroke(); }
  // Etikett
  ctx.save(); rr(ctx, 24, 22, 452, 106, 5); ctx.clip(); ctx.translate(24, 22); paper(ctx, '#e9e5da', 452, 106);
  ctx.fillStyle = '#1f3238'; ctx.fillRect(0, 0, 104, 106); text(ctx, 'KGA', 52.5, 42, 35, { color: '#e9e5da', weight: 'bold', space: 1 }); text(ctx, 'KRAMLING-', 52.5, 75, 10, { font: SANS, color: '#b9c6c6', space: 0.8 }); text(ctx, 'GRADINGANSTALT', 52.5, 88, 10, { font: SANS, color: '#b9c6c6', max: 92 });
  text(ctx, card.name, 118, 31, 28, { align: 'left', color: '#1c2224', max: 226, weight: 'bold' }); text(ctx, `${set.name} · ${String(card.num).padStart(2, '0')}/36`, 118, 60, 16, { font: SANS, align: 'left', color: '#4b5557', max: 226 });
  text(ctx, `${variant ? { holo: 'Holo', gold: 'Gold', rgb: 'RGB' }[variant] + ' · ' : ''}Nr. ${String((card.art.seed * 7919 + grade * 104729) % 9000000 + 1000000)}`, 118, 83, 14, { font: SANS, align: 'left', color: '#6b7577', max: 226 });
  ctx.fillStyle = top ? linear(ctx, 354, 0, 452, 106, GOLDFOIL) : '#d3cdbd'; ctx.fillRect(354, 0, 98, 106); text(ctx, String(grade), 403, 46, 68, { color: '#1c2224', weight: 'bold' }); text(ctx, VERDICT[grade].toUpperCase(), 403, 92, 11.5, { font: SANS, color: '#1c2224', weight: '600', max: 88, space: 0.6 }); ctx.restore();
  rr(ctx, 24, 22, 452, 106, 5); ctx.strokeStyle = 'rgba(40,52,60,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  // Karte in der Vertiefung
  const cw = 385, ch = cw * H / W, cx = (W - cw) / 2, cy = 141;
  rr(ctx, cx - 6, cy - 5, cw + 12, ch + 11, 22); ctx.fillStyle = 'rgba(38,48,56,.4)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.drawImage(face(card, variant, grade, Math.max(1, Math.round(cw * k))), cx, cy, cw, ch);
  // Spiegelung im Kunststoff
  ctx.save(); rr(ctx, 14, 14, W - 28, H - 28, 12); ctx.clip(); for (const [x, w, a] of [[250, 120, 0.09], [400, 34, 0.07]]) { ctx.beginPath(); for (const [px, py] of [[x, 0], [x + w, 0], [x + w - 330, H], [x - 330, H]]) ctx.lineTo(px, py); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fill(); } ctx.restore();
  return cv;
}

// variant: 'holo' | 'gold' | 'rgb'; foil: true ist gleichbedeutend mit 'holo'. grade: 0 = unbewertet, 1..10 = Zustand in Prüfhülle
export function drawCard(card, { foil = false, variant = null, grade = 0, width = 250 } = {}) {
  return (grade ? slab : face)(card, variant || (foil ? 'holo' : null), grade, width); // immer eine neue Canvas, der Aufrufer darf sie einhängen oder bemalen
}

const urlKey = (card, { foil = false, variant = null, grade = 0, width = 250 } = {}) => `url|${card.id}|${variant || (foil ? 'holo' : '')}|${grade}|${width}`;
export const hasCardURL = (card, opts) => cache.has(urlKey(card, opts));
export function cardURL(card, { foil = false, variant = null, grade = 0, width = 250 } = {}) {
  return memo(urlKey(card, { foil, variant, grade, width }), () => drawCard(card, { foil, variant, grade, width }).toDataURL());
}

/** Zeichnet das Monster freigestellt in das Quadrat mit linker oberer Ecke (x, y) und Kantenlänge size. */
export function drawMonster(ctx, card, x, y, size) {
  const px = size > 260 ? 512 : 256;
  ctx.drawImage(photo(card, px, px, { cut: true, zoom: 0.92, y: 1.0 }), x, y, size, size);
}

// --- Kartenrücken: dunkles Papier, feine Guillochen, ein Messingknopf ---
export function cardBackURL() {
  return memo('back', () => {
    const cv = canvas(W, H), ctx = cv.getContext('2d'); rr(ctx, 0, 0, W, H, 22); ctx.clip(); paper(ctx, '#1b2a2e');
    const g = ctx.createRadialGradient(250, 330, 40, 250, 330, 460); g.addColorStop(0, 'rgba(120,150,150,.22)'); g.addColorStop(1, 'rgba(0,0,0,.4)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); rr(ctx, 34, 34, 432, 632, 4); ctx.clip(); ctx.strokeStyle = 'rgba(196,172,120,.17)'; ctx.lineWidth = 0.9;
    for (let i = 0; i < 46; i++) { ctx.beginPath(); for (let a = 0; a <= 180; a++) { const t = a / 180 * TAU, R = 128 + i * 7.5 + Math.sin(t * 12 + i * 0.26) * 9; ctx.lineTo(250 + Math.cos(t) * R, 330 + Math.sin(t) * R); } ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = linear(ctx, 0, 0, W, H, [...GOLDFOIL, ...GOLDFOIL]); ctx.lineWidth = 2.6; rr(ctx, 21, 21, 458, 658, 5); ctx.stroke(); ctx.lineWidth = 1; rr(ctx, 28, 28, 444, 644, 3); ctx.stroke();
    const brass = M('#93743c', 'metal', 0.36, 1), dark = M('#1a1510', 'plain', 0.8), thread = M('#cfc4a8', 'cloth', 0.9);
    const button = { id: 'knopf', set: 'sofa', element: 'staub', num: 0, art: { seed: 4711 }, make: () => at([0, 1, 0], [Math.PI / 2, 0, 0], 1, () => {
      lathe(brass, [[0, 0], [0.98, 0], [1, 0.05], [0.96, 0.13], [0.86, 0.15], [0.76, 0.08], [0.7, 0.07], [0.3, 0.09], [0, 0.1]], undefined, undefined, undefined, 90); ring(brass, [0, 0.085, 0], 0.68, 0.012);
      times(4, (i) => { const a = Math.PI / 4 + i * Math.PI / 2, p = [Math.cos(a) * 0.23, 0.075, Math.sin(a) * 0.23]; cyl(dark, p, 0.085, 0.085, 0.022); ring(brass, [p[0], 0.095, p[2]], 0.092, 0.016); });
      for (const s of [-1, 1]) times(4, (i) => at([0, 0, 0], [0, s * Math.PI / 4, 0], 1, () => cyl(thread, [(i - 1.5) * 0.03, 0.115 + (s > 0 ? 0.03 : 0), -0.235], 0.015, 0.015, 0.47, [Math.PI / 2, 0, 0])));
    }) };
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12; ctx.drawImage(photo(button, 512, 512, { cut: true, zoom: 0.95, y: 1 }), 95, 175, 310, 310); ctx.restore();
    const ink = linear(ctx, 100, 0, 400, 0, ['#c9ac6c', '#f0deb0', '#c9ac6c']); text(ctx, GAME.tcgName, 250, 556, 54, { color: ink, max: 380, space: 1.5 }); text(ctx, 'AUS DEM KRAMLADEN', 250, 602, 13, { font: SANS, color: '#a9b3ae', space: 4.5 });
    return cv.toDataURL();
  });
}

// --- Booster: matte Folientüte mit Foto ---
const PACK_W = 400, PACK_H = 600;
function renderPack(setId) {
  const set = SETS.find((s) => s.id === setId), hero = CARDS.filter((c) => c.set === setId && c.rarity === 'legendary').at(-1);
  const cv = canvas(PACK_W, PACK_H), ctx = cv.getContext('2d'), r = rng(set.level * 131), tone = { sofa: '#1f3336', hof: '#1b2030', dach: '#33201f' }[setId];
  const bag = new Path2D(); bag.moveTo(8, 6); for (let x = 8; x < 391; x += 6.4) { bag.lineTo(x + 3.2, 2); bag.lineTo(x + 6.4, 6); } bag.bezierCurveTo(386, 200, 398, 400, 392, 594); for (let x = 392; x > 9; x -= 6.4) { bag.lineTo(x - 3.2, 598); bag.lineTo(x - 6.4, 594); } bag.bezierCurveTo(2, 400, 14, 200, 8, 6);
  ctx.save(); ctx.clip(bag); paper(ctx, tone, 400, 600);
  ctx.drawImage(photo(hero, 400, 400, { zoom: 1.02, y: 0.95 }), 0, 128, 400, 400);
  ctx.fillStyle = linear(ctx, 0, 127, 0, 230, [tone, `${tone}00`]); ctx.fillRect(0, 127, 400, 103); ctx.fillStyle = linear(ctx, 0, 440, 0, 529, [`${tone}00`, tone]); ctx.fillRect(0, 440, 400, 90);
  const ink = linear(ctx, 60, 0, 340, 0, ['#d3bb82', '#f3e6c2', '#d3bb82']); text(ctx, GAME.tcgName, 200, 92, 56, { color: ink, max: 320, space: 1 }); text(ctx, 'SAMMELKARTEN', 200, 131, 12, { font: SANS, color: '#c9c6bc', space: 5 });
  ctx.fillStyle = '#c4a96c'; ctx.fillRect(170, 494, 60, 1.2); text(ctx, set.name, 200, 517, 27, { color: '#f1ece0', max: 320 }); text(ctx, `EDITION ${SETS.indexOf(set) + 1}`, 200, 541, 10.5, { font: SANS, color: '#c9c6bc', space: 3 });
  // Folie: Wölbung, Knitter an den Nähten, matte Schweißnaht
  ctx.fillStyle = linear(ctx, 0, 0, 400, 0, ['rgba(0,0,0,.6)', 'rgba(255,255,255,.17)', 'rgba(255,255,255,.03)', 'rgba(255,255,255,0)', 'rgba(255,255,255,0)', 'rgba(255,255,255,.02)', 'rgba(255,255,255,.1)', 'rgba(0,0,0,.12)', 'rgba(0,0,0,.62)']); ctx.fillRect(0, 0, 400, 600);
  ctx.filter = 'blur(1.6px)'; for (let i = 0; i < 46; i++) { const low = i % 2, x = 10 + r() * 380, l = 14 + r() * 46, d = (200 - x) * 0.12 * r(), y = low ? 558 : 42; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + d * 0.3, y + (low ? -l : l) * 0.5, x + d, y + (low ? -l : l)); ctx.strokeStyle = i % 4 < 2 ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.34)'; ctx.lineWidth = 1 + r() * 3; ctx.stroke(); } ctx.filter = 'none';
  for (const y of [0, 560]) { ctx.fillStyle = tone; ctx.fillRect(0, y, 400, 40); ctx.fillStyle = linear(ctx, 0, 0, 400, 0, ['rgba(0,0,0,.4)', 'rgba(255,255,255,.3)', 'rgba(255,255,255,.08)', 'rgba(255,255,255,.24)', 'rgba(0,0,0,.35)']); ctx.fillRect(0, y, 400, 40); for (let j = 3; j < 40; j += 4) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(0, y + j, 400, 1.6); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(0, y + j + 1.6, 400, 0.9); } ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(0, y ? 558 : 40, 400, 2); }
  ctx.restore(); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1.4; ctx.stroke(bag);
  return cv;
}

export function drawPackArt(setId, width = 200) {
  const src = memo(`pack|${setId}`, () => renderPack(setId)), cv = canvas(width, width * PACK_H / PACK_W), ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(src, 0, 0, cv.width, cv.height);
  return cv;
}

export function packURL(setId) {
  return memo(`packurl|${setId}`, () => drawPackArt(setId, 200).toDataURL());
}
