import { createGame, newState } from './sim/game.js';
import { save, load, SETTINGS_KEY } from './sim/save.js';
import { audio } from './audio/audio.js';
import { createWorld } from './world/world.js';
import { createUI } from './ui/ui.js';

const DEFAULTS = { master: 0.8, music: 0.6, sfx: 0.8, sensitivity: 1, fov: 75, quality: 'hoch', speed: 1 };

function loadSettings() {
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
    // nur bekannte Schlüssel mit passendem Typ übernehmen
    return Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, typeof stored[k] === typeof v ? stored[k] : v]));
  } catch {
    return { ...DEFAULTS };
  }
}
const settings = loadSettings();

let game = null;
let playing = false;
let saveStatus = load(localStorage).status;

const canvas = document.getElementById('world');
let ui;
const world = createWorld(canvas, {
  onTarget: (t) => ui?.onTarget(t),
  onInteract: (t, b) => ui?.onInteract(t, b),
});

function start(state) {
  game = createGame(state);
  game.on((e) => {
    // automatisch speichern an sicheren Punkten
    if (e.type === 'dayEnd' || e.type === 'dayStart' || e.type === 'opened' || e.type === 'levelup') queueMicrotask(actions.saveNow);
  });
  world.setGame(game);
  ui.setGame(game);
  world.menuMode(false);
  playing = true;
}

const actions = {
  newGame() { start(newState()); actions.saveNow(); },
  continueGame() {
    const result = load(localStorage);
    if (!result.state) return false;
    start(result.state);
    return true;
  },
  saveNow() {
    if (!game || !playing) return false;
    const ok = save(localStorage, game.state);
    if (ok) saveStatus = 'ok';
    else ui.toast('Speichern fehlgeschlagen (Browser-Speicher voll oder gesperrt).');
    return ok;
  },
  quitToMenu() {
    actions.saveNow();
    playing = false;
    world.menuMode(true);
    ui.showMenu();
  },
  saveStatus: () => saveStatus,
  getSettings: () => ({ ...settings }),
  setSettings(patch) {
    Object.assign(settings, patch);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Einstellungen gelten nur für diese Sitzung */ }
    audio.setVolumes(settings);
    world.setSettings(settings);
  },
};

ui = createUI(document.getElementById('ui'), { world, audio, actions });

// Im Menü läuft der Laden im Hintergrund als Kulisse
game = createGame(load(localStorage).state || newState());
world.setGame(game);
ui.setGame(game);
world.setSettings(settings);
world.menuMode(true);
ui.showMenu();

const unlockAudio = () => { audio.init(); audio.setVolumes(settings); audio.playMusic(playing ? 'day' : 'menu'); };
addEventListener('pointerdown', unlockAudio, { once: true });
addEventListener('keydown', unlockAudio, { once: true });
addEventListener('beforeunload', () => actions.saveNow());
document.addEventListener('visibilitychange', () => { if (document.hidden) actions.saveNow(); });

let last = performance.now();
let autosave = 0;
// F3: Bildrate, Auflösung und Grafikkarte, um Ruckeln einzuordnen
const meter = document.body.appendChild(document.createElement('div'));
meter.style.cssText = 'position:fixed;left:50%;bottom:4px;transform:translateX(-50%);z-index:50;padding:2px 8px;background:#000c;color:#fff;font:13px monospace;display:none;white-space:nowrap';
addEventListener('keydown', (e) => {
  if (e.key !== 'F3') return;
  e.preventDefault();
  meter.style.display = meter.style.display === 'none' ? 'block' : 'none';
});
let metered = 0;
function frame(now) {
  if (meter.style.display !== 'none' && now - metered > 500) {
    metered = now;
    const s = world.stats();
    meter.textContent = `${s.fps} Bilder/s · ${s.width}×${s.height} · ${s.gpu}`;
  }
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const paused = !playing || ui.paused();
  if (!paused) {
    for (let i = 0; i < settings.speed; i++) game.tick(dt);
    if ((autosave += dt) > 30) { autosave = 0; actions.saveNow(); }
  }
  audio.playMusic(!playing ? 'menu' : game.state.minute >= 17 * 60 ? 'evening' : 'day');
  world.update(dt, paused);
  ui.update(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env?.DEV || location.search.includes('debug')) window.__debug = { get game() { return game; }, world, ui, actions, audio };
