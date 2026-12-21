// Kartenduell 3 gegen 3. Jede Runde: angreifen oder verteidigen (halbiert den Schaden, nächster Angriff doppelt).
import { CARDS, ELEMENTS, cardById } from '../data/cards.js';

// jedes Element ist stark gegen das nächste in der Liste
export const beats = (a, b) => ELEMENTS[(ELEMENTS.findIndex((e) => e.id === a) + 1) % ELEMENTS.length].id === b;

const fighter = (id) => ({ id, hp: cardById.get(id).hp, max: cardById.get(id).hp, charged: false });

export function newDuel(customerId, ids, rng) {
  // Gegner bekommt Karten ähnlicher Stärke aus denselben Editionen
  const foe = ids.map((id) => {
    const mine = cardById.get(id);
    const pool = CARDS.filter((c) => c.set === mine.set && c.rarity === mine.rarity);
    return fighter(pool[Math.floor(rng() * pool.length)].id);
  });
  return { customerId, mine: ids.map(fighter), foe, log: [], result: null };
}

export function damage(attacker, defender) {
  const a = cardById.get(attacker.id), d = cardById.get(defender.id);
  return Math.round(a.attack.damage * (beats(a.element, d.element) ? 1.5 : 1) * (attacker.charged ? 2 : 1));
}

// index: welche eigene Karte kämpft; action: 'attack' | 'guard'
export function duelTurn(duel, index, action, rng) {
  const me = duel.mine[index];
  const foe = duel.foe.find((f) => f.hp > 0);
  const foeGuards = !foe.charged && rng() < 0.25;
  const guard = action === 'guard';
  const log = [];
  const hit = (from, to, halved) => {
    const dmg = Math.round(damage(from, to) * (halved ? 0.5 : 1));
    from.charged = false;
    to.hp = Math.max(0, to.hp - dmg);
    log.push(`${cardById.get(from.id).name} trifft ${cardById.get(to.id).name}: ${dmg} Schaden.`);
  };
  if (guard) log.push(`${cardById.get(me.id).name} geht in Deckung.`);
  else hit(me, foe, foeGuards);
  if (foe.hp > 0) {
    if (foeGuards) { log.push(`${cardById.get(foe.id).name} verteidigt und sammelt Kraft.`); foe.charged = true; }
    else hit(foe, me, guard);
  }
  if (guard) me.charged = true;
  if (duel.foe.every((f) => f.hp <= 0)) duel.result = 'win';
  else if (duel.mine.every((f) => f.hp <= 0)) duel.result = 'loss';
  duel.log = log;
  return duel;
}
