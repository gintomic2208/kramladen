// Selbsttest ohne Browser: jede Karte hat ein Modell mit endlichen Koordinaten. Aufruf: node --test src/art/
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../data/cards.js';
import { KRAMLINGE } from './cardArt.js';
import { model, STRIDE } from './build.js';

test('alle Kramlinge lassen sich bauen', () => {
  assert.deepEqual(Object.keys(KRAMLINGE).sort(), CARDS.map((c) => c.id).sort());
  for (const c of CARDS) {
    const { solid, glass } = model(KRAMLINGE[c.id], c.art.seed);
    assert.ok(solid.n > 100, c.id);
    for (const q of [solid, glass]) for (let i = 0; i < q.n * STRIDE; i++) assert.ok(Number.isFinite(q.v[i]), `${c.id}: Wert ${i}`);
  }
});
