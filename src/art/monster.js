// Ein Kramling je Karte: jede Zeichnung liegt unter ihrer Karten-id in kram-<edition>.js.
import { begin } from './ink.js';
import { SOFA } from './kram-sofa.js';
import { HOF } from './kram-hof.js';
import { DACH } from './kram-dach.js';

const KRAM = { ...SOFA, ...HOF, ...DACH };

// Ausladende Kramlinge, die im reinen Quadrat (Poster, Figur, Silhouette) sonst angeschnitten wären.
// Gemessen am deckenden Umriss; auf der Karte dürfen sie über den Rand ragen.
export const FIT = {
  'sofa-06': 0.98, 'sofa-12': 0.95, 'sofa-35': 0.9, 'sofa-36': 0.98,
  'hof-04': 0.98, 'hof-16': 0.96, 'hof-20': 0.99, 'hof-21': 0.93, 'hof-23': 0.98, 'hof-24': 0.99, 'hof-25': 0.99, 'hof-27': 0.97,
  'hof-28': 0.99, 'hof-30': 0.95, 'hof-32': 0.84, 'hof-33': 0.91, 'hof-34': 0.97, 'hof-35': 0.96, 'hof-36': 0.95,
  'dach-04': 0.97, 'dach-08': 0.97, 'dach-16': 0.92, 'dach-17': 0.96, 'dach-20': 0.98, 'dach-21': 0.97, 'dach-26': 0.98, 'dach-27': 0.99,
  'dach-29': 0.99, 'dach-31': 0.81, 'dach-32': 0.95, 'dach-34': 0.83, 'dach-35': 0.92, 'dach-36': 0.93,
};

/** Zeichnet das Monster in ein 100x100-Feld, Boden bei y = 90 */
export function monster(ctx, card) {
  ctx.save();
  ctx.translate(4, 7.2); ctx.scale(0.92, 0.92); // Luft für Kronen und Flügel, Boden bleibt bei 90
  begin(ctx, card);
  KRAM[card.id]();
  ctx.restore();
}
