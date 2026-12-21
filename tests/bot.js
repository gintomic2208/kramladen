// Spielt das Spiel headless wie ein ordentlicher Spieler. Genutzt von tests/balance.test.js.
import { createGame, newState } from '../src/sim/game.js';
import * as C from '../src/sim/constants.js';
import { parseKey } from '../src/sim/game.js';
import { cardById } from '../src/data/cards.js';

export function rng(seed = 1) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RESERVE = 120; // Geld, das für Ware liegen bleibt

function invest(g) {
  const s = g.state;
  const spare = (cost) => s.money - cost > RESERVE;
  for (const p of C.PRODUCTS)
    if (!s.licenses.includes(p.id) && s.level >= p.level && spare(p.license)) g.buyLicense(p.id);
  const next = C.EXPANSIONS[s.expansion + 1];
  if (next && s.level >= next.level && spare(next.cost)) g.expand();
  for (const [role, def] of Object.entries(C.STAFF))
    if (s.level >= def.level && spare(def.hire + 200)) g.hire(role);
  const wh = C.WAREHOUSE[s.warehouse + 1];
  if (wh && s.level >= wh.level && spare(wh.cost)) g.expandWarehouse();
  const shelves = s.furniture.filter((f) => f.type === 'shelf').length;
  const tables = s.furniture.filter((f) => f.type === 'table').length;
  const want = [
    shelves < 3 + s.expansion * 2 && 'shelf',
    !s.furniture.some((f) => f.type === 'case') && s.level >= 2 && 'case',
    tables < 1 && s.level >= 3 && 'table',
    s.level >= 5 && !s.furniture.some((f) => f.type === 'freshener') && 'freshener',
    s.level >= 6 && !s.furniture.some((f) => f.type === 'opener') && 'opener',
  ].filter(Boolean);
  for (const type of want) {
    if (!spare(C.FURNITURE[type].cost)) continue;
    const size = C.EXPANSIONS[s.expansion];
    search: for (let z = size.d - 1; z >= 0; z--)
      for (let x = 0; x < size.w; x++)
        for (let rot = 0; rot < 4; rot++)
          if (g.canPlace({ type, x, z, rot })) { g.placeFurniture(type, x, z, rot); break search; }
  }
}

function restock(g) {
  const s = g.state;
  if (s.holding) g.storeHeld();
  while (s.boxes.length && !s.holding) { g.takeBox(s.boxes[0].id); g.storeHeld(); }
  const sellable = C.PRODUCTS.filter((p) => s.licenses.includes(p.id) && s.level >= p.level)
    .sort((a, b) => b.popularity - a.popularity);
  const shelves = s.furniture.filter((f) => f.type === 'shelf');
  shelves.forEach((f, i) => {
    const id = (f.count && f.product) || sellable[i % sellable.length].id;
    g.setPrice(id, g.marketPrice(id));
    const have = (s.storage[id] || 0) + s.pending.filter((d) => d.product === id).reduce((a, d) => a + d.qty, 0);
    if (have < g.shelfSpace(id)) g.order(id);
    while (f.count < g.shelfSpace(id) && g.takeFromStorage(id).ok) {
      g.stockShelf(f.id, 99);
      if (s.holding) g.storeHeld();
    }
  });
  for (const f of s.furniture.filter((x) => x.type === 'opener')) {
    if (f.packs.length || s.money < 200) continue;
    if ((s.storage.pack1 || 0) < 12) g.order('pack1', 2);
    else g.loadOpener(f.id, 'pack1');
  }
  if (s.totals.packsOpened < 1 && s.storage.pack1) g.openPack('pack1');
  for (const f of s.furniture.filter((x) => x.type === 'case')) {
    while (f.cards.length < C.FURNITURE.case.slots) {
      const best = Object.keys(s.collection).sort((a, b) => g.cardValue(b) - g.cardValue(a))[0];
      if (!best || !g.addToCase(f.id, best).ok) break;
    }
  }
}

export function play(days, seed = 1) {
  const g = createGame(newState(), rng(seed));
  const s = g.state;
  const log = [];
  for (let day = 1; day <= days; day++) {
    invest(g);
    restock(g);
    for (let i = 0; i < 40; i++) g.tick(1); // Lieferungen abwarten
    restock(g);
    if (s.level >= C.TOURNAMENT.level) g.planTournament();
    g.openShop();
    for (let t = 0; s.phase !== 'summary' && t < 5000; t++) {
      g.tick(1);
      if (t % 4 === 0) restock(g);
      for (const c of s.customers) {
        if (c.offer) g.trade(c.id, true);
        if (g.duelPartner(c) && s.level >= C.DUEL.level && !s.duel) {
          const best = [...new Set(Object.keys(s.collection).map((k) => parseKey(k).card.id))]
            .sort((a, b) => cardById.get(b).attack.damage - cardById.get(a).attack.damage).slice(0, 3);
          if (best.length === 3 && g.startDuel(c.id, best).ok) {
            while (!s.duel.result) g.playDuel(s.duel.mine.findIndex((f) => f.hp > 0), 'attack');
            g.endDuel();
          }
        }
      }
      const gradeKey = !s.totals.graded && s.level >= C.GRADING.level && s.money > 100 && Object.keys(s.collection)[0];
      if (gradeKey) g.gradeCard(gradeKey);
      if (!s.staff.includes('cashier') && g.frontCustomer()) {
        const { checkout } = g.startCheckout();
        while (g.scanItem().ok);
        g.finishCheckout(checkout.method === 'cash' ? Math.round((checkout.given - checkout.total) * 100) / 100 : checkout.total);
      }
    }
    if (s.phase !== 'summary') throw new Error(`Tag ${day} endet nicht`);
    log.push({ day, level: s.level, money: s.money, served: s.today.served, rep: Math.round(s.reputation), profit: s.history.at(-1).profit, exp: s.expansion, mission: s.mission });
    g.nextDay();
  }
  return { game: g, log };
}
