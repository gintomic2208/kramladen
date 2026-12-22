// Tauschangebot und Kartenduell.
import { h, eur } from './dom.js';
import { ELEMENTS, cardById } from '../data/cards.js';
import { parseKey } from '../sim/game.js';
import { beats, damage } from '../sim/duel.js';
import { cardImg } from './cardimg.js';
import * as C from '../sim/constants.js';

const elementName = (id) => ELEMENTS.find((e) => e.id === id).name;
const strongAgainst = (id) => ELEMENTS.find((e) => beats(id, e.id)).name;

export function createDuel(ui) {
  const { push, act } = ui;
  const g = () => ui.game;
  const s = () => ui.game.state;
  const b = (label, onclick, { cls = '', disabled, k } = {}) => h('button', { class: cls, onclick, disabled, 'data-k': k }, label);
  const img = (card, width = 150, variant = null) => cardImg(card, { width, variant });

  function trade(customerId) {
    push({
      id: 'trade', title: 'Tauschangebot',
      content: (sc) => {
        const c = s().customers.find((x) => x.id === customerId);
        if (!c?.offer) return [h('p', 'Das Angebot gilt nicht mehr.')];
        const want = parseKey(c.offer.want), give = parseKey(c.offer.give);
        const side = (label, card, variant, key) => h('figure.cardfig', h('figcaption', h('b', label)), img(card, 190, variant), h('div.small', `${card.name} · ${eur(g().cardValue(key))}`));
        return [
          h('p', `${c.name}: „Ich suche ${want.card.name}. Tauschst du gegen meine Karte?“`),
          h('div.row', side('Du gibst', want.card, want.variant, c.offer.want), side('Du bekommst', give.card, give.variant, c.offer.give),
            !s().seen.includes(give.card.id) && h('b.new', 'NEU für dein Album')),
          h('div.row.end',
            b('Ablehnen', () => { g().trade(customerId, false); sc.close(); }),
            b('Tauschen', () => { if (act(g().trade(customerId, true), 'Getauscht!', 'card_flip')) sc.close(); }, { cls: 'primary', k: 'trade' })),
        ];
      },
    });
  }

  function duel(customerId, tournament = false) {
    const picked = [];
    let active = 0;
    push({
      id: 'duel', title: 'Kartenduell', cls: 'wide',
      onClose: () => g().endDuel(),
      content: (sc) => {
        const d = s().duel;
        if (!d) {
          const ids = [...new Set(Object.keys(s().collection).map((k) => parseKey(k).card.id))]
            .sort((a, z) => cardById.get(z).attack.damage + cardById.get(z).hp - cardById.get(a).attack.damage - cardById.get(a).hp);
          if (ids.length < 3) return [h('p', 'Du brauchst mindestens drei verschiedene Karten. Öffne ein paar Booster.')];
          return [
            h('p', tournament ? `Turnier: drei Runden hintereinander, die Gegner werden stärker. Wer alle gewinnt, holt den Pokal und ${eur(C.CHAMPION.money)}.` : ''),
            h('p', `Wähl drei Karten. Sieg: ${eur(C.DUEL.win)}, ${C.DUEL.xp} XP und Ruf. Ein Element mit Vorteil trifft 1,5-mal so hart, Verteidigen halbiert den Schaden und verdoppelt den nächsten Angriff.`),
            h('div.row.spread', h('span', `Gewählt: ${picked.length}/3`), b('Duell beginnen', () => {
              const keys = picked.map((id) => Object.keys(s().collection).find((k) => parseKey(k).card.id === id));
              if (act(tournament ? g().joinTournament(keys) : g().startDuel(customerId, keys), null, 'card_flip')) sc.refresh();
            }, { cls: 'primary', disabled: picked.length !== 3, k: 'go' })),
            h('div.grid', ids.map((id) => {
              const card = cardById.get(id);
              return h('button.cardbtn', { class: picked.includes(id) ? 'on' : '', 'data-k': id, 'aria-pressed': String(picked.includes(id)), onclick: () => {
                const i = picked.indexOf(id);
                if (i >= 0) picked.splice(i, 1); else if (picked.length < 3) picked.push(id);
                sc.refresh();
              } }, img(card), h('small', `${card.hp} KP · ${card.attack.damage} Schaden`), h('small', `${elementName(card.element)}, stark gegen ${strongAgainst(card.element)}`));
            })),
          ];
        }
        if (d.mine[active].hp <= 0) active = Math.max(0, d.mine.findIndex((f) => f.hp > 0));
        const foe = d.foe.find((f) => f.hp > 0);
        const fighter = (f, own, i) => {
          const card = cardById.get(f.id);
          const current = own ? i === active && !d.result : f === foe && !d.result;
          return h(own ? 'button.cardbtn' : 'div.cardbtn', {
            class: `${current ? 'on' : ''} ${f.hp <= 0 ? 'gone' : ''}`, 'data-k': `${own ? 'm' : 'f'}${i}`,
            disabled: own ? f.hp <= 0 || !!d.result : undefined, onclick: own ? () => { active = i; sc.refresh(); } : undefined,
          }, img(card, 120), h('b', `${f.hp}/${f.max} KP${f.charged ? ' · geladen' : ''}`),
          own && foe && f.hp > 0 ? h('small', `macht ${damage(f, foe)} Schaden`) : h('small', elementName(card.element)));
        };
        const turn = (action) => {
          const r = g().playDuel(active, action);
          if (act(r, null, 'place')) {
            if (d.result) ui.sfx(d.result === 'win' ? 'levelup' : 'error');
            sc.refresh();
          }
        };
        return [
          h('h3', 'Gegenseite'), h('div.row', d.foe.map((f, i) => fighter(f, false, i))),
          h('h3', 'Deine Karten'), h('div.row', d.mine.map((f, i) => fighter(f, true, i))),
          h('div', { role: 'status' }, d.log.map((line) => h('div', line))),
          d.round ? h('p.small', `Turnierrunde ${d.round}/${C.CHAMPION.rounds}`) : null,
          d.result
            ? h('div.row.spread', h('b', d.result === 'loss' ? (d.round ? 'Ausgeschieden. Nächstes Turnier!' : 'Verloren. Beim nächsten Gast klappt es.')
              : d.round === C.CHAMPION.rounds ? `Turniersieg! Pokal und ${eur(C.CHAMPION.money)}` : `Gewonnen! +${eur(C.DUEL.win)}`),
            d.result === 'win' && d.round && d.round < C.CHAMPION.rounds
              ? b('Nächste Runde', () => { active = 0; if (act(g().nextRound(), null, 'card_flip')) sc.refresh(); }, { cls: 'primary', k: 'next' })
              : b('Schließen', () => sc.close(), { cls: 'primary', k: 'done' }))
            : h('div.row.end', b('Verteidigen', () => turn('guard'), { k: 'guard' }), b('Angreifen', () => turn('attack'), { cls: 'primary', k: 'attack' })),
        ];
      },
    });
  }

  return { trade, duel };
}
