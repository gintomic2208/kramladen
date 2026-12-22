// Kern der Oberfläche: Bildschirm-Stapel, HUD, Toasts, Tasten, Interaktionen, Tutorial.
import './ui.css';
import { h, eur, clock } from './dom.js';
import { createMenus } from './menus.js';
import { createPanels } from './panels.js';
import { createPlay } from './play.js';
import { createDuel } from './duel.js';
import { MISSIONS } from '../sim/missions.js';
import { ELEMENTS } from '../data/cards.js';
import { productName } from '../sim/game.js';
import { FURNITURE, DUEL, VARIANTS, TREND_MULT, WEEKLY, CLOSE_MINUTE, MAX_LEVEL, xpForLevel } from '../sim/constants.js';

const TUTORIAL = [
  ['Karton aufheben', 'Am Eingang steht eine Lieferung. Schau den Karton an und drück E.'],
  ['Regal einräumen', 'Geh zum Warenregal: E räumt 1 Stück ein, Shift+E oder R alles.'],
  ['Preis festlegen', 'Schau das Regal mit leeren Händen an (E) und setz einen Preis. Alternativ am Computer (Tab).'],
  ['Laden öffnen', 'Dreh das Schild an der Tür um (E).'],
  ['Kassieren', 'Wenn jemand ansteht: an die Kasse gehen, E, Artikel scannen und bezahlen lassen.'],
  ['Booster öffnen', 'Drück I (Lager) und öffne einen Booster. Lager leer? Stell einen Karton ins Lagerregal oder bestell nach.'],
  ['Ware nachbestellen', 'Öffne den Computer (Tab) und bestell neue Ware.'],
];

export function createUI(root, { world, audio, actions }) {
  let game = null;
  let inGame = false;
  let off = null;
  let shift = false;
  let target = null;
  let wasBuilding = false;
  let expectUnlock = false;
  let summaryDue = null;
  let finale = false;
  const levelups = [];
  const flags = new Set();
  const stack = [];

  const top = () => stack.at(-1);
  const sfx = (n) => audio.sfx(n);
  const paused = () => !inGame || stack.some((s) => s.pauses);

  // ---------- HUD ----------
  const el = {};
  const span = (key, cls = '') => (el[key] = h('span', { class: cls }));
  const speedButtons = [1, 2, 3].map((n) => h('button.speed', { onclick: () => setSpeed(n), title: `Tempo ${n} (Taste ${n})` }, '▶'.repeat(n)));
  const hud = h('div.hud.hidden',
    h('div.hud-tl',
      h('div.tag.money', span('money')),
      h('div.tag', span('day'), ' · ', span('time', 'mono'), ' ', span('phase', 'chip'), ' ', span('trend', 'chip warn')),
      h('div.tag.level', span('level'), (el.xpbar = h('div.bar', (el.xpfill = h('i')))), span('xptext', 'small')),
      h('div.tag', 'Ruf ', span('rep'), h('div.bar.rep', (el.repfill = h('i')))),
      (el.mission = h('div.tag.mission', span('mchapter', 'small'), (el.mtitle = h('b')), span('mtext', 'small')))),
    (el.tutorial = h('div.tutorial.hidden')),
    h('div.hud-tr', h('div.tag.speeds', speedButtons), h('div.keys', 'Tab Computer · I Lager · B Album · M Missionen · Esc Pause')),
    (el.crosshair = h('div.crosshair')),
    (el.hint = h('div.hint')),
    (el.holding = h('div.tag.holding.hidden')),
    (el.build = h('div.build.hidden', 'Möbel platzieren: Klick setzt · R dreht · Esc bricht ab')));
  const layer = h('div.layer');
  const toasts = h('div.toasts', { role: 'status', 'aria-live': 'polite' });
  root.classList.add('ui-root');
  root.append(hud, layer, toasts);

  const cache = new Map();
  function text(key, value) {
    if (cache.get(key) === value) return false;
    cache.set(key, value);
    el[key].textContent = value;
    return true;
  }
  function show(node, visible) { node.classList.toggle('hidden', !visible); }

  function toast(message, kind = '') {
    const same = [...toasts.children].find((t) => t.textContent === message);
    same?.remove();
    const node = h('div.toast', { class: kind }, message);
    toasts.append(node);
    while (toasts.children.length > 4) toasts.firstChild.remove();
    setTimeout(() => node.remove(), 3800);
  }
  const error = (message) => { sfx('error'); toast(message, 'bad'); };

  // Ergebnis einer Spielaktion: Fehlertext als Toast, sonst optional Meldung/Sound
  function act(result, message, sound) {
    if (!result.ok) error(result.error);
    else {
      if (sound) sfx(sound);
      if (message) toast(message, 'good');
    }
    return result.ok;
  }

  // ---------- Bildschirm-Stapel ----------
  // def: { id, title, content() -> Knoten, pauses=true, closable=true, bare, cls, onKey(e) -> bool, tick(), onClose() }
  function push(def) {
    const screen = { pauses: true, closable: true, cls: '', ...def };
    screen.body = h('div.body');
    const box = screen.bare ? screen.body : h('div.panel',
      h('header', h('h2', screen.title), screen.closable ? h('button.x', { onclick: () => close(screen), 'aria-label': 'Schließen' }, '✕') : null),
      screen.body);
    screen.el = h('div.screen', { class: `${screen.cls} s-${screen.id}`, role: 'dialog', 'aria-label': screen.title || screen.id }, box);
    screen.refresh = () => {
      const scroll = screen.body.scrollTop;
      const focus = screen.body.contains(document.activeElement) ? document.activeElement.dataset.k : null;
      screen.body.replaceChildren(...[screen.content(screen)].flat(Infinity).filter(Boolean));
      screen.body.scrollTop = scroll;
      if (focus) screen.body.querySelector(`[data-k="${focus}"]`)?.focus();
    };
    screen.close = () => close(screen);
    if (top()) top().el.inert = true;
    else if (inGame) freeze();
    stack.push(screen);
    layer.append(screen.el);
    screen.refresh();
    (screen.el.querySelector('[autofocus]') || screen.el.querySelector('.body button:not(:disabled)') || screen.el.querySelector('button'))?.focus({ preventScroll: true });
    return screen;
  }

  function freeze() {
    world.setControls(false);
    if (document.pointerLockElement) expectUnlock = true;
    world.unlockPointer();
  }
  function resume() {
    world.setControls(true);
    world.lockPointer();
  }

  function close(screen = top()) {
    const i = stack.indexOf(screen);
    if (i < 0) return;
    stack.splice(i, 1);
    screen.el.remove();
    screen.onClose?.();
    const next = top();
    if (next) {
      next.el.inert = false;
      next.refresh();
      next.el.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    } else if (inGame) resume();
  }
  function closeAll() {
    while (stack.length) {
      const s = stack.pop();
      s.el.remove();
      s.onClose?.();
    }
    if (inGame) resume();
  }

  // Klicks und Hover auf allen Knöpfen vertonen
  layer.addEventListener('click', (e) => { if (e.target.closest('button')) sfx('click'); }, true);
  layer.addEventListener('pointerover', (e) => {
    const b = e.target.closest('button');
    if (b && !b.contains(e.relatedTarget) && !b.disabled) sfx('hover');
  });

  function startBuild(type, moveId) {
    closeAll();
    world.startBuild(type, moveId);
    world.lockPointer();
  }
  function setSpeed(n) {
    actions.setSettings({ speed: n });
    toast(`Tempo ${n}×`);
  }

  const ctx = {
    get game() { return game; },
    world, audio, actions, sfx, toast, error, act, push, close, closeAll, top, flags, startBuild,
    skipTutorial() { game.state.tutorial = TUTORIAL.length; toast('Tutorial übersprungen.'); },
    tutorialActive: () => game.state.tutorial < TUTORIAL.length,
    // nach Neues Spiel / Fortsetzen aus dem Menü
    enterGame() {
      inGame = true;
      closeAll();
      if (game.state.phase === 'summary') menus.dayEnd(game.state.history.at(-1));
    },
    quit() {
      actions.quitToMenu();
    },
    openStorage: () => panels.storage(),
    playTournament: () => social.duel(0, true),
    openPack: (productId) => play.pack(productId),
  };
  const menus = createMenus(ctx);
  const panels = createPanels(ctx);
  const play = createPlay(ctx);
  const social = createDuel(ctx);

  // ---------- Interaktionen ----------
  function onInteract(t, button) {
    if (!t || !game || !inGame || stack.length || world.building()) return;
    const s = game.state;
    const secondary = button === 'secondary';
    const piece = s.furniture.find((f) => f.id === t.id);
    const move = () => { if (piece) startBuild(null, piece.id); };
    switch (t.type) {
      case 'shelf':
        if (s.holding) {
          const r = game.stockShelf(t.id, shift || secondary ? 999 : 1);
          act(r, r.moved > 1 ? `${r.moved} Stück eingeräumt.` : null, 'place');
        } else if (secondary) move();
        else panels.shelf(t.id);
        break;
      case 'case': if (secondary) move(); else panels.showcase(t.id); break;
      case 'opener': if (secondary) move(); else panels.opener(t.id); break;
      case 'freshener': if (secondary) move(); else panels.freshener(t.id); break;
      case 'table':
        if (secondary) move();
        else toast('Spieltisch: Hier setzen sich Spieler hin. Sprich sie an, um sie zum Duell zu fordern.');
        break;
      case 'decor':
        if (secondary) move();
        else if (piece) toast(`${FURNITURE[piece.type].name}: macht den Laden beliebter. Rechtsklick verschiebt.`);
        break;
      case 'box': {
        const box = s.boxes.find((b) => b.id === t.id);
        act(game.takeBox(t.id), box && `${box.qty}× ${productName(box.product)} in der Hand.`, 'place');
        break;
      }
      case 'storage':
        if (s.holding && !secondary) {
          const { qty, product } = s.holding;
          act(game.storeHeld(), `${qty}× ${productName(product)} eingelagert.`, 'place');
        } else panels.storage();
        break;
      case 'sign':
        if (s.phase === 'prep') act(game.openShop(), null, 'door');
        else toast(s.phase === 'open' ? `Geöffnet bis ${clock(CLOSE_MINUTE)}.` : 'Feierabend: nur noch die letzte Kundschaft.');
        break;
      case 'computer': panels.computer(); break;
      case 'counter': {
        const r = game.startCheckout();
        if (act(r)) play.checkout();
        break;
      }
      case 'customer': {
        const c = s.customers.find((x) => x.id === t.id);
        if (!c) break;
        if (c.smelly) act(game.spray(c.id), `${c.name} duftet jetzt nach Lavendel.`, 'place');
        else if (c.offer) social.trade(c.id);
        else if (s.level >= DUEL.level && game.duelPartner(c)) social.duel(c.id);
        else toast(`${c.name}: „${c.thought || 'Ich schau mich nur um.'}“`);
        break;
      }
    }
  }

  function hintFor(t) {
    const s = game.state;
    if (!t) return '';
    const holding = s.holding && productName(s.holding.product);
    const piece = s.furniture.find((f) => f.id === t.id);
    switch (t.type) {
      case 'shelf': {
        const content = piece?.count ? `${piece.count}× ${productName(piece.product)} · ${eur(s.prices[piece.product])}` : 'leer';
        return holding ? `Regal (${content})\nE: 1 einräumen · Shift+E / R: alles` : `Regal (${content})\nE: Regal öffnen · R: verschieben`;
      }
      case 'case': return `Kartenvitrine (${piece?.cards.length ?? 0} Karten)\nE: öffnen · R: verschieben`;
      case 'opener': return `Öffnungsautomat (${piece?.packs.length ?? 0} Booster)\nE: befüllen · R: verschieben`;
      case 'freshener': return `Duftautomat (${piece?.charges ?? 0} Füllungen)\nE: öffnen · R: verschieben`;
      case 'table': return 'Spieltisch\nE: Info · R: verschieben';
      case 'decor': return `${FURNITURE[piece?.type]?.name ?? 'Dekoration'}\nE: Info · R: verschieben`;
      case 'box': {
        const b = s.boxes.find((x) => x.id === t.id);
        return b ? `Karton: ${b.qty}× ${productName(b.product)}\n${holding ? 'Du trägst schon etwas' : 'E: aufheben'}` : '';
      }
      case 'storage': return holding ? 'Lagerregal\nE: einlagern · R: Lager ansehen' : 'Lagerregal\nE: Lager ansehen';
      case 'sign': return s.phase === 'prep' ? 'Schild\nE: Laden öffnen' : s.phase === 'open' ? 'Schild: GEÖFFNET' : 'Schild: GESCHLOSSEN';
      case 'computer': return 'Laden-Computer\nE: benutzen';
      case 'counter': return game.frontCustomer() || s.checkout ? 'Kasse\nE: kassieren' : 'Kasse\nniemand wartet';
      case 'customer': {
        const c = s.customers.find((x) => x.id === t.id);
        if (!c) return '';
        const action = c.smelly ? 'E: Lavendelspray benutzen (müffelt!)' : c.offer ? 'E: Tauschangebot ansehen'
          : s.level >= DUEL.level && game.duelPartner(c) ? 'E: zum Kartenduell fordern' : 'E: Gedanken lesen';
        return `${c.name}\n${action}`;
      }
      default: return '';
    }
  }

  // ---------- Tasten ----------
  const typing = () => /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName);
  addEventListener('keyup', (e) => { if (e.key === 'Shift') shift = false; });
  addEventListener('blur', () => { shift = false; });
  addEventListener('keydown', (e) => {
    shift = e.shiftKey;
    if (!game) return;
    const screen = top();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (e.repeat) return;
      if (inGame && (world.building() || wasBuilding)) { world.cancelBuild(); wasBuilding = false; return; }
      if (screen) { if (screen.closable) close(screen); }
      else if (inGame) menus.pause();
      return;
    }
    if (screen?.onKey?.(e)) { e.preventDefault(); return; }
    if (!inGame || typing() || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const panelKey = k === 'tab' || k === 'c' ? 'computer' : k === 'i' ? 'storage' : k === 'b' ? 'album' : k === 'm' ? 'missions' : null;
    if (panelKey) {
      // in anderen Dialogen bleibt Tab die normale Fokus-Navigation
      if (screen && screen.id !== panelKey) return;
      e.preventDefault();
      if (e.repeat) return;
      if (screen) close(screen);
      else { world.cancelBuild(); panels[panelKey](); }
    } else if (!screen && ['1', '2', '3'].includes(k)) setSpeed(Number(k));
  });
  // Esc bei gefangenem Mauszeiger erreicht die Seite nicht: verlorene Sperre = Pause
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) { expectUnlock = false; if (stack.length) freeze(); return; }
    if (expectUnlock) { expectUnlock = false; return; }
    if (!inGame || stack.length) return;
    if (world.building() || wasBuilding) { world.cancelBuild(); wasBuilding = false; }
    else menus.pause();
  });

  // ---------- Ereignisse ----------
  function onEvent(e) {
    switch (e.type) {
      case 'door': sfx('door'); break;
      case 'delivery': sfx('order'); toast(`Lieferung da: ${productName(e.product)}`); break;
      case 'sale': sfx('cash'); toast(`Verkauft für ${eur(e.total)}`, 'good'); break;
      case 'levelup': levelups.push(e); break;
      case 'tournament': toast(`Turnier mit ${e.players} Spielern: ${eur(e.fees)} Startgeld!`, 'good'); break;
      case 'opened': toast('Der Laden ist geöffnet!', 'good'); break;
      case 'dayEnd': summaryDue = e.summary; break;
      case 'page': sfx('levelup'); toast(`Albumseite voll: ${e.cards} Karten aus „${e.set.name}“ (+${eur(e.money)})`, 'good'); break;
      case 'weekly': sfx('levelup'); toast(`Wochenziel geschafft (+${eur(e.def.money)})`, 'good'); break;
      case 'dayStart': toast(`Heute gefragt: ${ELEMENTS.find((x) => x.id === game.state.trend).name}-Kramlinge (+${Math.round((TREND_MULT - 1) * 100)} % Wert)`); break;
      case 'mission':
        sfx('levelup');
        toast(`Mission erfüllt: ${e.mission.title} (+${eur(e.mission.money)})`, 'good');
        if (e.done) finale = true;
        break;
      case 'autoPack': {
        const hit = e.cards.find((c) => c.variant === 'rgb' || c.variant === 'gold' || c.card.rarity === 'legendary' || c.card.rarity === 'secret');
        if (hit) toast(`Automat: ${hit.card.name}${hit.variant ? ` (${VARIANTS[hit.variant].name})` : ''} gezogen!`, 'good');
        break;
      }
    }
  }

  function updateTutorial() {
    const s = game.state;
    const done = [
      () => s.holding || s.furniture.some((f) => f.count > 0),
      () => s.furniture.some((f) => f.count > 0),
      () => flags.has('price') || s.phase !== 'prep' || s.day > 1,
      () => s.phase !== 'prep' || s.day > 1,
      () => s.totals.served > 0,
      () => s.totals.packsOpened > 0,
      () => flags.has('order'),
    ];
    while (s.tutorial < TUTORIAL.length && done[s.tutorial]()) {
      s.tutorial++;
      sfx('coins');
      if (s.tutorial === TUTORIAL.length) toast('Tutorial geschafft. Viel Erfolg mit deinem Laden!', 'good');
    }
    const i = s.tutorial;
    show(el.tutorial, i < TUTORIAL.length);
    if (i < TUTORIAL.length && cache.get('tut') !== i) {
      cache.set('tut', i);
      el.tutorial.replaceChildren(
        h('small', `Einstieg ${i + 1}/${TUTORIAL.length}`), h('b', TUTORIAL[i][0]), h('p', TUTORIAL[i][1]),
        h('button.link', { onclick: ctx.skipTutorial }, 'Tutorial überspringen'));
    }
  }

  function update() {
    if (!game) return;
    show(hud, inGame);
    if (!inGame) return;
    const s = game.state;
    if (summaryDue) {
      const summary = summaryDue;
      summaryDue = null;
      world.cancelBuild();
      sfx('dayend');
      closeAll();
      menus.dayEnd(summary);
    }
    // Level-up erst zeigen, wenn keine Animation oder kein anderer Dialog dadurch gestört wird
    if (levelups.length && (!top() || top().id === 'checkout')) {
      sfx('levelup');
      menus.levelUp(levelups.shift());
    }
    for (const screen of stack) screen.tick?.(screen);
    if (finale && !top()) {
      finale = false;
      push({ id: 'finale', title: 'Kramladen-Legende', cls: 'small', content: (sc) => [
        h('p', h('b', `Alle ${MISSIONS.length} Missionen erfüllt!`)),
        h('p', `Tag ${s.day}: ${s.totals.served} Leute bedient, ${s.totals.packsOpened} Booster geöffnet, ${s.seen.length} Kramlinge entdeckt, ${eur(s.totals.revenue)} Umsatz.`),
        h('p', 'Dein Laden läuft weiter, solange du magst.'),
        h('div.row.end', h('button.primary', { onclick: sc.close }, 'Weiterspielen')),
      ] });
    }

    const money = eur(s.money);
    if (text('money', money)) {
      el.money.classList.remove('bump');
      void el.money.offsetWidth; // Animation neu starten
      el.money.classList.add('bump');
      el.money.classList.toggle('neg', s.money < 0);
    }
    text('day', `Tag ${s.day}`);
    text('time', clock(s.minute));
    text('phase', { prep: 'Vorbereitung', open: 'Geöffnet', closing: 'Feierabend', summary: 'Abschluss' }[s.phase]);
    text('level', `Level ${s.level}`);
    const from = xpForLevel(s.level), to = xpForLevel(s.level + 1);
    el.xpfill.style.width = `${s.level >= MAX_LEVEL ? 100 : Math.min(100, Math.max(0, (100 * (s.xp - from)) / (to - from)))}%`;
    text('xptext', s.level >= MAX_LEVEL ? 'Maximum' : `${Math.floor(s.xp - from)}/${to - from} XP`);
    text('rep', `${Math.round(s.reputation)}`);
    show(el.trend, !!s.trend);
    if (s.trend) text('trend', `▲ ${ELEMENTS.find((x) => x.id === s.trend).name}`);
    el.repfill.style.width = `${s.reputation}%`;
    speedButtons.forEach((b, i) => b.classList.toggle('on', actions.getSettings().speed === i + 1));

    wasBuilding = world.building();
    show(el.build, wasBuilding);
    const free = !stack.length;
    show(el.crosshair, free);
    const hint = !free || wasBuilding ? '' : hintFor(target) || (document.pointerLockElement ? '' : 'Rechte Maustaste halten und ziehen zum Umsehen');
    text('hint', hint);
    show(el.hint, !!hint);
    el.crosshair.classList.toggle('active', !!target && free);
    show(el.holding, !!s.holding);
    if (s.holding) text('holding', `In der Hand: ${s.holding.qty}× ${productName(s.holding.product)}`);
    updateTutorial();
    updateMission();
  }

  function updateMission() {
    const s = game.state;
    const m = MISSIONS[s.mission];
    const w = !m && s.weekly && WEEKLY[s.weekly.type];
    show(el.mission, !!m || !!w);
    if (w) {
      text('mchapter', 'Wochenziel');
      el.mtitle.textContent = `${w.name} (${Math.min(w.target, game.weeklyProgress())}/${w.target})`;
      text('mtext', `Bis Tag ${s.weekly.until}`);
    }
    if (!m) return;
    text('mchapter', `Mission ${s.mission + 1}/${MISSIONS.length}`);
    const title = `${m.title} (${Math.min(m.target, Math.floor(m.value(s)))}/${m.target})`;
    if (el.mtitle.textContent !== title) el.mtitle.textContent = title;
    text('mtext', m.text);
  }

  return {
    setGame(next) {
      off?.();
      game = next;
      off = game.on(onEvent);
      flags.clear();
      cache.clear();
      levelups.length = 0;
      summaryDue = null;
      target = null;
    },
    update,
    paused,
    showMenu() {
      inGame = false;
      closeAll();
      world.cancelBuild();
      world.setControls(false);
      world.unlockPointer();
      show(hud, false);
      menus.main();
    },
    onTarget(t) { target = t; },
    onInteract,
    toast,
  };
}
