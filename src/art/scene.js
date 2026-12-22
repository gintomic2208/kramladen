// Schauplätze der drei Editionen: Boden (scharf, mit dem Kramling gerendert) und Hintergrund (unscharfe Kulisse).
import {
  M, at, both, times, ball, box, cyl, lathe, rod, glow, spark, mist, leaf, rnd, vary,
} from './build.js';

const OAK = ['#7d5734', '#8a623c', '#70492a', '#94693f', '#664428'], GREY = ['#6d6152', '#7a6c5a', '#5f5446', '#83745f', '#574c40'];

function boards(cols, w, gap, rough) {
  for (let x = -7, i = 0; x < 7; x += w, i++) {
    let z = 3 - rnd() * 3; box(M(cols[i * 7 % 5], 'wood', rough), [x, -0.05, 4 - (4 - z) / 2], [w - gap, 0.1, 4 - z - gap], [0, 0, 0], 0.012);
    for (; z > -8; ) { const l = vary(3, 6); box(M(cols[Math.floor(rnd() * 5)], 'wood', rough), [x, -0.05 + rnd() * 0.006, z - l / 2], [w - gap, 0.1, l - gap], [0, 0, 0], 0.012); z -= l; }
  }
  box(M('#0d0a08'), [0, -0.12, -2], [16, 0.06, 14]);
}

export const SETS3D = {
  // Unter dem Sofa: Dielen, flaches Tageslicht vom Zimmer, hinten Sofafüße und Fußleiste
  sofa: {
    key: { dir: [-3.2, 2.7, 3.4], color: '#ffe9cf', power: 3.4, size: 0.55 }, sky: ['#8fa0b4', 0.85], ground: '#3a2a1c', exposure: 1.12, tint: '#d8d2c4',
    env: [['#ffeedd', 16, [-6, 3, 4], [1.2, 4, 5]], ['#a9bcd4', 3, [6, 2.5, 1], [0.5, 3, 4]], ['#6b4c30', 0.6, [0, -4, 0], [12, 0.3, 12]], ['#fff2dc', 2.6, [1, 0.9, -7], [7, 0.7, 0.3]]],
    floor() {
      boards(OAK, 0.62, 0.014, 0.42);
      times(26, () => ball(M('#b98d55', 'crumb', 0.9), [vary(-2.4, 2.4), 0.012, vary(-1.6, 1.4)], [vary(0.01, 0.035), vary(0.01, 0.02), vary(0.01, 0.03)]));
    },
    back() {
      box(M('#7d756b', 'plain', 0.6), [0, 0.35, -8.2], [18, 0.75, 0.2]); box(M('#5b554d', 'stone', 0.9), [0, 4, -8.4], [18, 7, 0.2]);
      const tuch = M('#3c4a4e', 'cloth', 0.95), holz = M('#4a2f1c', 'wood', 0.4);
      box(tuch, [0, 3.55, -4.2], [13, 2.4, 1.6], [0, 0, 0], 0.2);
      for (const x of [-2.9, 3.1]) lathe(holz, [[0, 0], [0.13, 0], [0.17, 0.3], [0.12, 0.42], [0.2, 0.6], [0.3, 1.7], [0.34, 2.4]], [x, 0, -3.9]);
      ball(M('#6d6a66', 'fur', 1), [1.7, 0.15, -3.4], [0.42, 0.16, 0.3]); ball(M('#93502c', 'cloth', 0.9), [-1.6, 0.22, -5], [0.5, 0.22, 0.4]);
      glow(4.4, 1.3, -8, 3.6, '#ffe6c0', 0.55); glow(-5, 1.1, -8, 2.6, '#cfe0f0', 0.25);
    },
  },
  // Hinterhof nach Mitternacht: nasses Pflaster, Ziegelwand, Laternen und Fenster als Lichtflecke
  hof: {
    key: { dir: [-2.6, 4.4, 2.6], color: '#ffc98c', power: 3.3, size: 0.4 }, sky: ['#6f8fc4', 0.95], ground: '#141a24', exposure: 1.2, tint: '#c4cede',
    env: [['#ffc78a', 26, [-5, 6, 3], [1.6, 1.6, 1.6]], ['#7fa3dc', 2.2, [5, 4, 2], [0.5, 5, 6]], ['#27364f', 0.8, [0, 8, 0], [16, 0.3, 16]], ['#ffb066', 8, [4, 2, -7], [1.1, 1.5, 0.3]], ['#8fb0e6', 5, [-3, 3, -7], [0.8, 2, 0.3]]],
    floor() {
      box(M('#16171a', 'dirt', 0.9), [0, -0.1, -2], [16, 0.1, 14]);
      for (let z = 2.6, j = 0; z > -7; z -= 0.4, j++) for (let x = -5.4 + (j % 2) * 0.21; x < 5.4; x += 0.43) box(M(['#4c4e52', '#5a5a5a', '#44474d', '#625e58'][Math.floor(rnd() * 4)], 'stone', 0.5), [x + vary(-0.012, 0.012), -0.075 + rnd() * 0.022, z], [0.395, 0.15, 0.365], [vary(-0.03, 0.03), vary(-0.04, 0.04), vary(-0.03, 0.03)], 0.06);
      times(7, () => leaf(M(['#6b4a22', '#7d5a24', '#5a3a1c'][Math.floor(rnd() * 3)], 'skin', 0.6), [vary(-2.4, 2.4), 0.02, vary(-1.8, 1)], [vary(-1, 1), 0.05, vary(-1, 1)], [0, 1, 0], vary(0.14, 0.24), 0.8));
    },
    back() {
      box(M('#3a2c2b', 'brick', 0.9), [0, 4, -7.2], [18, 9, 0.3]);
      box(M('#2c3a38', 'chipped', 0.5), [3.7, 1.1, -5.4], [1.7, 2.1, 1.2], [0, -0.2, 0], 0.1); box(M('#1f2826', 'plain', 0.5), [3.7, 2.25, -5.3], [1.8, 0.2, 1.3], [0, -0.2, 0], 0.08);
      box(M('#3b3329', 'wood', 0.8), [-3.9, 1.3, -6.6], [1.7, 2.8, 0.2]); rod(M('#23262a', 'metal', 0.5, 0.6), [-1.9, 0, -5.6], [-1.9, 6, -5.6], 0.08);
      for (const [x, y, s, c, a] of [[-1.9, 2.75, 0.75, '#ffb765', 1.5], [2.3, 2.3, 0.34, '#ffcf8a', 1.1], [2.95, 2.36, 0.3, '#ffcf8a', 0.8], [-3.9, 2.0, 0.36, '#9fc0ff', 0.6], [0.7, 2.9, 0.22, '#ffdca8', 0.7], [-0.6, 1.7, 0.14, '#ff8a5a', 0.7], [1.4, 1.5, 0.12, '#a9c4ff', 0.6]]) { glow(x, y, -5, s * 2.6, c, a * 0.32); spark(x, y, -5, s * 0.55, c); }
      mist(-1.5, 1.5, -5.2, 3.4, '#7a8494', 0.16); mist(2.5, 1.2, -5, 3, '#7a8494', 0.12);
    },
  },
  // Dachboden: alte Dielen, Balken, Dachluke mit Lichtbahn, Kisten im Halbdunkel
  dach: {
    key: { dir: [2.9, 4.2, 2.3], color: '#ffe0b0', power: 3.5, size: 0.45 }, sky: ['#93866f', 0.7], ground: '#33261a', exposure: 1.12, tint: '#dccfb6',
    env: [['#ffe6bf', 20, [5, 6, 3], [2.6, 1, 2.6]], ['#8c9db0', 2.2, [-6, 2, 2], [0.5, 4, 4]], ['#5a432c', 0.6, [0, -4, 0], [12, 0.3, 12]], ['#fff0d0', 12, [-2, 4, -6], [1.8, 1.8, 0.3]]],
    floor() { boards(GREY, 0.86, 0.022, 0.78); },
    back() {
      both((s) => at([s * 4.6, 2.8, -6], [0, 0, s * 0.62], 1, () => box(M('#4f3c29', 'wood', 0.9), [0, 0, 0], [0.4, 9, 9])));
      box(M('#5b4935', 'wood', 0.9), [0, 3, -8.4], [14, 8, 0.2]); both((s) => box(M('#3a2a1b', 'wood', 0.85), [s * 2.5, 2.8, -5.6], [0.3, 6, 0.3], [0, 0, s * 0.35]));
      box(M('#3a2a1b', 'wood', 0.85), [0, 3.7, -5.6], [9, 0.32, 0.3]);
      box(M('#4b3322', 'wood', 0.6), [-2.9, 0.62, -4.8], [1.9, 1.2, 1.1], [0, 0.25, 0], 0.05); box(M('#8a7250', 'paper', 0.9), [-2.7, 1.5, -4.8], [1.1, 0.55, 0.9], [0, 0.1, 0]);
      cyl(M('#7b5560', 'paper', 0.85), [2.9, 0, -4.7], 0.7, 0.7, 0.8); cyl(M('#5a6a62', 'paper', 0.85), [2.8, 0.8, -4.7], 0.55, 0.55, 0.6);
      box(M('#ffffff', 'plain', 1, 0, 3.2), [0.9, 4.5, -8], [1.5, 1.2, 0.1]); glow(0.9, 4.5, -7.8, 2.6, '#ffe9c4', 0.6);
      times(5, (i) => mist(0.7 - i * 0.45, 3.9 - i * 0.75, -6.5 + i * 0.4, 1.7, '#ffe2b0', 0.16));
    },
  },
};

/** Element-Akzente: Streiflicht von hinten, Belag auf dem Boden, Schwebeteilchen */
export const ACCENT = {
  glut: { shift: 0.9, rim: '#ff7a35', power: 9, wet: 0, frost: 0, moss: 0, mote: '#ff9a50' },
  tropf: { shift: -1.3, rim: '#8fbce0', power: 6, wet: 1, frost: 0, moss: 0, mote: null },
  moos: { shift: 0, rim: '#c2d68a', power: 5, wet: 0.15, frost: 0, moss: 1, mote: null },
  knister: { shift: 1.7, rim: '#ffd88a', power: 7, wet: 0, frost: 0, moss: 0, mote: null },
  staub: { shift: -0.6, rim: '#e6dcd0', power: 6, wet: 0, frost: 0, moss: 0, mote: '#e8dcc8' },
  reif: { shift: -2.0, rim: '#bfe0f2', power: 8, wet: 0, frost: 1, moss: 0, mote: '#dcecf5' },
};
