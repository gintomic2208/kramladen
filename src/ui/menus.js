// Hauptmenü, Pause, Einstellungen, Hilfe, Credits, Bestätigung, Level-up, Tagesabschluss.
import { h, eur } from './dom.js';
import { GAME } from '../data/cards.js';
import { parseKey } from '../sim/game.js';
import { cardURL } from '../art/cardArt.js';

export function createMenus(ui) {
  const { actions, push, toast } = ui;
  const button = (label, onclick, cls = '') => h('button', { class: cls, onclick }, label);

  function confirm(question, yes, onYes) {
    push({
      id: 'confirm', title: 'Bist du sicher?', cls: 'small',
      content: (s) => [h('p', question), h('div.row.end',
        h('button', { onclick: s.close, autofocus: true }, 'Abbrechen'),
        button(yes, () => { s.close(); onYes(); }, 'danger'))],
    });
  }

  function main() {
    push({
      id: 'main', bare: true, closable: false,
      content: () => {
        const status = actions.saveStatus();
        const start = () => { actions.newGame(); ui.enterGame(); };
        return h('div.menu',
          h('h1', GAME.title),
          h('p.tagline', `Dein Kartenladen für ${GAME.tcgName}`),
          status === 'restored' && h('p.notice', 'Der letzte Spielstand war beschädigt. Die Sicherung davor wurde wiederhergestellt.'),
          status === 'corrupt' && h('p.notice', 'Der Spielstand ist beschädigt und lässt sich nicht laden. Bitte starte ein neues Spiel.'),
          (status === 'ok' || status === 'restored') && button('Fortsetzen', () => {
            if (actions.continueGame()) ui.enterGame();
            else ui.error('Der Spielstand konnte nicht geladen werden.');
          }, 'primary'),
          button('Neues Spiel', () => {
            if (status === 'none') start();
            else confirm('Ein neues Spiel überschreibt deinen bisherigen Spielstand.', 'Überschreiben', start);
          }, status === 'ok' || status === 'restored' ? '' : 'primary'),
          button('Einstellungen', settings),
          button('Steuerung & Hilfe', help),
          button('Credits', credits));
      },
    });
  }

  function pause() {
    push({
      id: 'pause', title: 'Pause', cls: 'small',
      content: (s) => h('div.col',
        button('Weiter', s.close, 'primary'),
        button('Einstellungen', settings),
        button('Steuerung & Hilfe', help),
        ui.tutorialActive() && button('Tutorial überspringen', () => { ui.skipTutorial(); s.refresh(); }),
        button('Speichern', () => { if (actions.saveNow()) toast('Gespeichert.', 'good'); }),
        button('Speichern & Hauptmenü', ui.quit)),
    });
  }

  function settings() {
    push({
      id: 'settings', title: 'Einstellungen', cls: 'small',
      content: (s) => {
        const v = actions.getSettings();
        const slider = (key, label, min, max, step, format) => {
          const out = h('output', format(v[key]));
          return h('label.field', h('span', label), h('input', {
            type: 'range', min, max, step, value: v[key], 'data-k': key,
            oninput: (e) => { const n = Number(e.target.value); actions.setSettings({ [key]: n }); out.textContent = format(n); },
            onchange: () => ui.sfx('click'),
          }), out);
        };
        const pct = (n) => `${Math.round(n * 100)} %`;
        return [
          slider('master', 'Gesamtlautstärke', 0, 1, 0.05, pct),
          slider('music', 'Musik', 0, 1, 0.05, pct),
          slider('sfx', 'Effekte', 0, 1, 0.05, pct),
          slider('sensitivity', 'Mausempfindlichkeit', 0.2, 2.5, 0.1, (n) => `${n.toFixed(1).replace('.', ',')}×`),
          slider('fov', 'Sichtfeld', 60, 100, 1, (n) => `${n}°`),
          h('label.field', h('span', 'Grafikqualität'), h('select', { 'data-k': 'quality', onchange: (e) => actions.setSettings({ quality: e.target.value }) },
            ['hoch', 'niedrig'].map((q) => h('option', { value: q, selected: v.quality === q }, q === 'hoch' ? 'Hoch' : 'Niedrig')))),
          h('div.field', h('span', 'Spieltempo'), h('div.row', [1, 2, 3].map((n) =>
            h('button', { class: v.speed === n ? 'on' : '', 'data-k': `speed${n}`, 'aria-pressed': String(v.speed === n), onclick: () => { actions.setSettings({ speed: n }); s.refresh(); } }, `${n}×`)))),
          h('div.row.end', button('Fertig', s.close, 'primary')),
        ];
      },
    });
  }

  function help() {
    const keys = [
      ['W A S D / Pfeile', 'Laufen'], ['Rechte Maustaste halten + Maus', 'Umsehen'], ['E / Linksklick', 'Interagieren, 1 Stück einräumen'],
      ['R / Rechtsklick', 'Zweitaktion: alles einräumen, Möbel verschieben, beim Bauen drehen'], ['Shift + E', 'Alles einräumen'],
      ['Tab oder C', 'Laden-Computer'], ['I', 'Lager'], ['B', 'Sammelalbum'], ['M', 'Missionen'], ['F3', 'Bildrate anzeigen'], ['1 / 2 / 3', 'Spieltempo'], ['Esc', 'Pause / Schließen / Abbrechen'],
    ];
    push({
      id: 'help', title: 'Steuerung & Hilfe',
      content: () => [
        h('table', keys.map(([k, d]) => h('tr', h('th', h('kbd', k)), h('td', d)))),
        h('h3', 'So läuft ein Tag'),
        h('p', 'Kartons aufheben, Regale einräumen, Preise setzen und das Schild umdrehen. Kassiere die Kundschaft, bestell am Computer nach und öffne selbst Booster für dein Album. Nach Feierabend gibt es die Tagesbilanz.'),
        h('p', 'Zu teure Ware bleibt liegen. Der Richtpreis in der Preisliste zeigt, was üblich ist. Müffelnde Kunden freuen sich über Lavendelspray (E).'),
      ],
    });
  }

  function credits() {
    push({
      id: 'credits', title: 'Credits', cls: 'small',
      content: () => [
        h('p', h('b', GAME.title), ' – ', GAME.tagline),
        h('p', `${GAME.tcgName}, Grafik, Musik und Geräusche sind eigens für dieses Spiel entstanden und werden vollständig im Browser erzeugt.`),
        h('p', 'Technik: three.js (MIT-Lizenz) und Vite (MIT-Lizenz).'),
      ],
    });
  }

  function levelUp({ level, unlocks }) {
    push({
      id: 'levelup', title: `Level ${level} erreicht!`, cls: 'small',
      content: (s) => [
        h('div.stars', '★ ★ ★'),
        unlocks.length ? [h('p', 'Neu freigeschaltet:'), h('ul.unlocks', unlocks.map((u) => h('li', u)))] : h('p', 'Dein Laden macht sich. Weiter so!'),
        unlocks.length ? h('p.small', 'Lizenzen, Möbel und Personal findest du am Computer.') : null,
        h('div.row.end', button('Weiter', s.close, 'primary')),
      ],
    });
  }

  function dayEnd(sum = {}) {
    const n = (v) => v ?? 0;
    const line = (label, value, cls = '') => h('tr', { class: cls }, h('td', label), h('td.num', value));
    push({
      id: 'dayend', title: `Tag ${n(sum.day)} – Kassensturz`, closable: false,
      content: (s) => [
        h('table.ledger',
          line('Einnahmen', eur(n(sum.revenue))), line('Wareneinkauf', `− ${eur(n(sum.goods))}`),
          line('Miete', `− ${eur(n(sum.rent))}`), line('Löhne', `− ${eur(n(sum.wages))}`), line('Strom', `− ${eur(n(sum.power))}`),
          line('Ergebnis', eur(n(sum.profit)), n(sum.profit) < 0 ? 'total neg' : 'total pos')),
        h('table', line('Bediente Kundschaft', n(sum.served)), line('Verkaufte Artikel', n(sum.items)),
          line('Verloren an der Schlange', n(sum.lost)), line('„Zu teuer!“', n(sum.tooExpensive)),
          line('Leere Regale bemerkt', n(sum.emptyShelf)), line('Erhaltene XP', n(sum.xp))),
        h('div.row.end', button('Nächster Tag ▶', () => {
          const r = ui.game.nextDay();
          if (!ui.act(r)) return;
          actions.saveNow();
          s.close();
          if (r.relief) toast(`Ein Nachbar hilft dir aus: ${eur(r.relief)}.`, 'good');
          if (r.graded.length) gradedResult(r.graded);
        }, 'primary')),
      ],
    });
  }

  function gradedResult(graded) {
    push({
      id: 'graded', title: 'Post von der Kartenbewertung',
      content: (s) => [
        h('div.grid', graded.map(({ key, grade }) => {
          const p = parseKey(key);
          return h('figure.cardfig', h('img', { src: cardURL(p.card, { variant: p.variant, grade: p.grade, width: 180 }), alt: p.card.name }),
            h('figcaption', h('b', `Note ${grade}/10`), h('br'), eur(ui.game.cardValue(key))));
        })),
        h('div.row.end', button('Ins Album gelegt', s.close, 'primary')),
      ],
    });
  }

  return { main, pause, settings, help, credits, confirm, levelUp, dayEnd };
}
