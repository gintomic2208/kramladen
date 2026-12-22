// Kartenbilder nacheinander erzeugen, damit Album und Listen sofort aufgehen.
import { h } from './dom.js';
import { cardURL, hasCardURL, drawMonster } from '../art/cardArt.js';

const BLANK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='250' height='350'%3E%3Crect width='100%25' height='100%25' rx='12' fill='%23dcddd9'/%3E%3C/svg%3E";
const queue = [];
let running = false;

function pump() {
  const [node, job] = queue.shift();
  if (node.isConnected) job(); // geschlossene Fenster kosten nichts mehr
  if (queue.length) setTimeout(pump, node.isConnected ? 24 : 0);
  else running = false;
}
function later(node, job) {
  queue.push([node, job]);
  if (!running) { running = true; setTimeout(pump, 30); }
}

export function cardImg(card, opts, attrs = {}) {
  const ready = hasCardURL(card, opts);
  const img = h('img', { alt: card.name, draggable: 'false', ...attrs, src: ready ? cardURL(card, opts) : BLANK });
  if (!ready) later(img, () => { img.src = cardURL(card, opts); });
  return img;
}
export function silhouette(card) {
  const canvas = h('canvas', { width: 160, height: 224, 'aria-hidden': 'true' });
  later(canvas, () => drawMonster(canvas.getContext('2d'), card, 5, 37, 150));
  return canvas;
}
