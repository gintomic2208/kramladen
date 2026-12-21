import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './bot.js';
import { MISSIONS } from '../src/sim/missions.js';

test('Balancing: 60 Spieltage ohne Sackgasse, Freischaltungen über Wochen verteilt', () => {
  for (const seed of [1, 2, 3]) {
    const { log } = play(60, seed);
    const dayOf = (level) => log.find((l) => l.level >= level)?.day ?? Infinity;
    assert.ok(dayOf(3) <= 3, `Level 3 an Tag ${dayOf(3)}`);
    assert.ok(dayOf(5) >= 3 && dayOf(5) <= 9, `Level 5 an Tag ${dayOf(5)}`);
    assert.ok(dayOf(8) >= 7 && dayOf(8) <= 20, `Level 8 an Tag ${dayOf(8)}`);
    assert.ok(dayOf(10) >= 11 && dayOf(10) <= 30, `Level 10 an Tag ${dayOf(10)}`);
    assert.equal(log.at(-1).exp, 3, 'größter Laden erreichbar');
    assert.ok(log.slice(2).every((l) => l.money > -100), 'ordentliches Spiel gerät höchstens kurz ins Minus');
    assert.ok(log[1].rep < 90, `Ruf an Tag 2: ${log[1].rep}`);
  }
});

test('Kampagne: alle Missionen sind von Anfang bis Ende erreichbar', () => {
  const { game, log } = play(90, 2);
  const s = game.state;
  assert.equal(s.mission, MISSIONS.length, `hängt bei Mission ${s.mission + 1}: ${MISSIONS[s.mission]?.title}`);
  assert.ok(log.find((l) => l.mission === MISSIONS.length).day >= 15, 'Finale nicht schon nach wenigen Tagen');
});
