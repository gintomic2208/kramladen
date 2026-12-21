// Gesamtes Audio per WebAudio synthetisiert. Node-importierbar: AudioContext entsteht erst in init().
import { TRACKS } from './music.js';

let ctx = null, master, musicBus, duckBus, sfxBus, noiseBuf;
let current = null; // { id, song, out, send, step, next }
const vol = { master: 0.8, music: 0.6, sfx: 0.8 };
const lastPlayed = {};

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUAL = {
  '': [0, 4, 7, 12], m: [0, 3, 7, 12], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus4: [0, 5, 7, 12],
};
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const pc = (name) => SEMI[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0);
const noteHz = (n) => hz(12 * (Number(n.slice(-1)) + 1) + pc(n));

function env(out, t, dur, peak, attack, release, sustain) {
  const g = ctx.createGain();
  const a = Math.min(attack, dur * 0.5);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(peak * sustain, t + dur);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
  g.connect(out);
  return g;
}

function tone(out, t, f, dur, peak, { type = 'sine', attack = 0.005, release = 0.08, sustain = 0.4, to, cutoff } = {}) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  let head = o;
  if (cutoff) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = cutoff;
    head = o.connect(lp);
  }
  head.connect(env(out, t, dur, peak, attack, release, sustain));
  o.start(t);
  o.stop(t + dur + release + 0.02);
}

function noise(out, t, dur, peak, { type = 'bandpass', f = 1000, to, q = 1, attack = 0.002, release = 0.03, sustain = 0.1 } = {}) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const bq = ctx.createBiquadFilter();
  bq.type = type;
  bq.Q.value = q;
  bq.frequency.setValueAtTime(f, t);
  if (to) bq.frequency.exponentialRampToValueAtTime(to, t + dur);
  s.connect(bq).connect(env(out, t, dur, peak, attack, release, sustain));
  s.start(t, Math.random());
  s.stop(t + dur + release + 0.02);
}

// ---------- Musik ----------
const LEADS = {
  bell: (out, t, f, d) => {
    tone(out, t, f, d, 0.11, { attack: 0.02, release: 0.5, sustain: 0.3 });
    tone(out, t, f * 2, d * 0.6, 0.022, { release: 0.3, sustain: 0.1 });
  },
  pluck: (out, t, f, d) => {
    tone(out, t, f, d, 0.1, { type: 'triangle', release: 0.15, sustain: 0.25 });
    tone(out, t, f * 3, 0.05, 0.012, { release: 0.05 });
  },
  keys: (out, t, f, d) => {
    tone(out, t, f, d, 0.12, { type: 'triangle', attack: 0.015, release: 0.4, sustain: 0.35, cutoff: 2200 });
    tone(out, t, f * 1.004, d, 0.04, { attack: 0.015, release: 0.4 }); // leichtes Verstimmen = Schwebung
  },
};

function playStep(tr, t) {
  const { song, out, send, step } = tr;
  const e = 30 / song.bpm; // Achtel in s
  const bars = song.form.length * 8;
  const bar = Math.floor(step / 8) % bars;
  const s = step % 8;
  const part = song.form[Math.floor(bar / 8)];
  const name = part.chords[bar % 8];
  const [, rootName, qual] = name.match(/^([A-G][#b]?)(.*)$/);
  const root = pc(rootName);
  const iv = QUAL[qual];
  if (s % 2) t += e * song.swing;

  // Liefert die Länge eines Tokens samt folgender Halte-Zeichen
  const held = (arr) => { let n = 1; while (arr[s + n] === '-') n++; return n * e; };

  const mel = part.mel[bar % 8].split(' ');
  if (mel[s] !== '.' && mel[s] !== '-') LEADS[song.lead](send, t, noteHz(mel[s]), held(mel) * 0.95);

  // Harmonie: Fläche je Takt, dazu Arpeggio oder Anschläge
  if (s === 0) {
    for (const i of iv.slice(0, 4)) {
      tone(out, t, hz(48 + root + i), e * 8, 0.022, { type: 'triangle', attack: 0.3, release: 0.6, sustain: 0.8, cutoff: 1400 });
    }
  }
  if (part.arp && part.arp[s] !== '.') tone(send, t, hz(60 + root + iv[part.arp[s]]), e * 0.9, 0.03, { release: 0.2, sustain: 0.2 });
  if (part.comp?.[s] === 'x') {
    for (const i of iv.slice(1, 4)) tone(out, t, hz(60 + root + i), e * 0.8, 0.022, { type: 'triangle', release: 0.12, cutoff: 2500 });
  }

  const b = part.bass[s];
  if (b !== '.' && b !== '-') {
    const off = { r: 0, 3: iv[1], 5: iv[2], 8: 12 }[b];
    const f = hz(36 + root + off);
    const d = held(part.bass) * 0.9;
    tone(out, t, f, d, 0.16, { attack: 0.01, sustain: 0.6 });
    tone(out, t, f * 2, d, 0.03, { type: 'triangle', sustain: 0.4, cutoff: 600 }); // hörbar auf kleinen Boxen
  }

  if (part.kick[s] === 'x') tone(out, t, 120, 0.12, 0.2, { to: 45, sustain: 0.1 });
  if (part.snare[s] === 'x') noise(out, t, 0.11, 0.055, { f: 1900, q: 0.8 });
  if (part.hat[s] === 'x') noise(out, t, 0.035, s % 2 ? 0.015 : 0.028, { type: 'highpass', f: 7500 });
}

function schedule() {
  if (!current) return;
  const now = ctx.currentTime;
  // Hintergrund-Tabs drosseln Timer auf ~1 s, daher dort weiter vorausplanen
  const ahead = globalThis.document?.hidden ? 1.6 : 0.2;
  const e = 30 / current.song.bpm;
  if (current.next < now - 0.05) current.next = now + 0.05; // nach Pause nicht nachholen
  while (current.next < now + ahead) {
    playStep(current, current.next);
    current.next += e;
    current.step++;
  }
}

function fadeOut(tr, secs = 1.5) {
  const g = tr.out.gain;
  const now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(0, now + secs);
  setTimeout(() => tr.out.disconnect(), (secs + 2) * 1000);
}

function startTrack(id) {
  const song = TRACKS[id];
  const now = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, now);
  out.gain.linearRampToValueAtTime(1, now + 1.5);
  out.connect(duckBus);
  // Melodie-Send mit punktiertem Echo
  const send = ctx.createGain();
  const delay = ctx.createDelay(2);
  const fb = ctx.createGain();
  const wet = ctx.createGain();
  delay.delayTime.value = (30 / song.bpm) * 3;
  fb.gain.value = 0.3;
  wet.gain.value = 0.25;
  send.connect(out);
  send.connect(delay).connect(wet).connect(out);
  delay.connect(fb).connect(delay);
  return { id, song, out, send, step: 0, next: now + 0.1 };
}

function duck(secs) {
  const g = duckBus.gain;
  const now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(0.35, now + 0.1);
  g.setValueAtTime(0.35, now + secs);
  g.linearRampToValueAtTime(1, now + secs + 0.6);
}

// ---------- Soundeffekte ----------
const arpeggio = (t, notes, gap, dur, peak, opts) => notes.forEach((n, i) => tone(sfxBus, t + i * gap, noteHz(n), dur, peak, opts));
const coin = (t, f, peak = 0.16) => {
  tone(sfxBus, t, f, 0.06, peak, { release: 0.2 });
  tone(sfxBus, t, f * 2.76, 0.03, peak * 0.4, { release: 0.1 }); // unharmonischer Oberton = Metall
};
const rnd = (a, b) => a + Math.random() * (b - a);

const SFX = {
  click: (t) => tone(sfxBus, t, 900, 0.03, 0.35, { to: 500, release: 0.02 }),
  hover: (t) => tone(sfxBus, t, 1300, 0.025, 0.06, { release: 0.02 }),
  cash: (t) => { // Schublade + Klingel
    noise(sfxBus, t, 0.08, 0.3, { f: 900, to: 300 });
    coin(t + 0.08, noteHz('B5'), 0.2);
    coin(t + 0.17, noteHz('E6'), 0.24);
  },
  coins: (t) => { for (let i = 0; i < 6; i++) coin(t + i * 0.055 + rnd(0, 0.02), rnd(2100, 3300), 0.11); },
  pack_rip: (t) => {
    for (let i = 0; i < 14; i++) noise(sfxBus, t + i * 0.022 + rnd(0, 0.01), 0.02, rnd(0.15, 0.4), { f: 1800 + i * 300, q: 1.5 });
    noise(sfxBus, t, 0.34, 0.2, { type: 'highpass', f: 1500, to: 6000, attack: 0.05, sustain: 0.6 });
  },
  card_flip: (t) => {
    noise(sfxBus, t, 0.09, 0.5, { f: 1200, to: 4500, attack: 0.03 });
    noise(sfxBus, t + 0.1, 0.02, 0.25, { f: 2500 });
  },
  rare: (t) => {
    duck(0.8);
    arpeggio(t, ['E5', 'G#5', 'B5', 'E6'], 0.08, 0.25, 0.16, { type: 'triangle', release: 0.4 });
    noise(sfxBus, t + 0.2, 0.5, 0.05, { type: 'highpass', f: 6000, attack: 0.15 });
  },
  legendary: (t) => {
    duck(2.2);
    tone(sfxBus, t, 70, 0.5, 0.35, { to: 40, release: 0.3 });
    arpeggio(t, ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'], 0.09, 0.3, 0.12, { type: 'triangle', release: 0.5 });
    for (const n of ['C4', 'G4', 'E5', 'C6']) {
      tone(sfxBus, t + 0.6, noteHz(n), 1.2, 0.07, { type: 'sawtooth', attack: 0.08, release: 0.9, sustain: 0.6, cutoff: 3000 });
    }
    for (let i = 0; i < 10; i++) tone(sfxBus, t + 0.7 + i * 0.11, rnd(2500, 5000), 0.05, 0.035, { release: 0.2 });
  },
  place: (t) => {
    tone(sfxBus, t, 180, 0.08, 0.35, { to: 70 });
    noise(sfxBus, t, 0.05, 0.2, { type: 'lowpass', f: 900 });
  },
  order: (t) => arpeggio(t, ['G5', 'D6'], 0.12, 0.18, 0.18, { release: 0.25 }),
  door: (t) => { // Ladenglocke
    for (const [n, d] of [['E6', 0], ['C6', 0.18]]) {
      tone(sfxBus, t + d, noteHz(n), 0.4, 0.13, { release: 0.6, sustain: 0.2 });
      tone(sfxBus, t + d, noteHz(n) * 2.4, 0.15, 0.03, { release: 0.3 });
    }
  },
  levelup: (t) => {
    duck(1.2);
    arpeggio(t, ['C5', 'E5', 'G5', 'C6'], 0.1, 0.14, 0.14, { type: 'square', cutoff: 3500 });
    for (const n of ['C5', 'E5', 'G5', 'C6']) tone(sfxBus, t + 0.45, noteHz(n), 0.6, 0.09, { type: 'triangle', release: 0.5, sustain: 0.6 });
  },
  error: (t) => arpeggio(t, ['E3', 'C3'], 0.13, 0.11, 0.2, { type: 'square', cutoff: 900, sustain: 0.8 }),
  dayend: (t) => {
    duck(2);
    arpeggio(t, ['G5', 'E5', 'C5', 'G4'], 0.28, 0.35, 0.16, { type: 'triangle', release: 0.5 });
    for (const n of ['C4', 'E4', 'G4']) tone(sfxBus, t + 1.1, noteHz(n), 0.8, 0.08, { attack: 0.1, release: 0.8, sustain: 0.6 });
  },
  footstep: (t) => {
    noise(sfxBus, t, 0.05, rnd(0.3, 0.4), { type: 'lowpass', f: rnd(450, 750) });
    tone(sfxBus, t, rnd(80, 110), 0.05, 0.18, { to: 50 });
  },
  scan: (t) => tone(sfxBus, t, 1850, 0.09, 0.1, { type: 'square', cutoff: 5000, sustain: 0.9, release: 0.02 }),
};

function applyVolumes() {
  // quadratisch: Regler fühlt sich gleichmäßig an
  for (const [node, v] of [[master, vol.master], [musicBus, vol.music], [sfxBus, vol.sfx]]) {
    node.gain.setTargetAtTime(v * v, ctx.currentTime, 0.02);
  }
}

export const audio = {
  init() {
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      musicBus = ctx.createGain();
      duckBus = ctx.createGain();
      sfxBus = ctx.createGain();
      const limiter = ctx.createDynamicsCompressor(); // Sicherheitsnetz
      limiter.threshold.value = -10;
      limiter.knee.value = 6;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.25;
      const trim = ctx.createGain();
      trim.gain.value = 0.8; // gleicht das automatische Makeup-Gain des Kompressors aus
      duckBus.connect(musicBus).connect(master);
      sfxBus.connect(master);
      master.connect(limiter).connect(trim).connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      applyVolumes();
      setInterval(schedule, 25);
    }
    if (ctx.state === 'suspended') ctx.resume()?.catch(() => {});
  },
  setVolumes(v = {}) {
    for (const k of Object.keys(vol)) {
      if (Number.isFinite(v[k])) vol[k] = Math.min(1, Math.max(0, v[k]));
    }
    if (ctx) applyVolumes();
  },
  playMusic(id) {
    if (!ctx || !TRACKS[id] || current?.id === id) return;
    if (current) fadeOut(current);
    current = startTrack(id);
    schedule();
  },
  stopMusic() {
    if (!ctx || !current) return;
    fadeOut(current);
    current = null;
  },
  sfx(name) {
    if (!ctx || !Object.hasOwn(SFX, name)) return;
    const now = ctx.currentTime;
    if (now - lastPlayed[name] < 0.04) return; // gegen Stapeln im selben Moment
    lastPlayed[name] = now;
    SFX[name](now + 0.005);
  },
};
