import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, newState, rollPack, productName, parseKey, variantMark } from '../src/sim/game.js';
import { serialize, deserialize, save, load, SAVE_KEY, BACKUP_KEY } from '../src/sim/save.js';
import * as C from '../src/sim/constants.js';
import { canPlace, findPath, spotsOf } from '../src/sim/grid.js';
import { CARDS, SETS, RARITIES, cardById } from '../src/data/cards.js';

function rng(seed = 1) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const fresh = (seed, patch) => createGame(Object.assign(newState(), patch), rng(seed));
const run = (g, minutes) => { for (let i = 0; i < minutes; i++) g.tick(1 / C.MINUTES_PER_SECOND); };
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
function stockFirstShelf(g) {
  assert.ok(g.takeBox(3).ok);
  assert.ok(g.stockShelf(1, 99).ok);
}

test('Kartendaten: 3 Editionen mit je 36 Karten in der vereinbarten Verteilung', () => {
  assert.equal(SETS.length, 3);
  assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length);
  assert.equal(new Set(CARDS.map((c) => c.name)).size, CARDS.length);
  const want = { common: 14, uncommon: 10, rare: 6, epic: 3, legendary: 2, secret: 1 };
  assert.deepEqual(RARITIES.map((r) => r.id), Object.keys(want));
  for (const set of SETS)
    for (const [rarity, n] of Object.entries(want))
      assert.equal(CARDS.filter((c) => c.set === set.id && c.rarity === rarity).length, n, `${set.id} ${rarity}`);
});

test('Booster: Slot-Wahrscheinlichkeiten ergeben 1 und werden eingehalten', () => {
  for (const slot of C.SLOT_ODDS) assert.ok(Math.abs(Object.values(slot).reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const r = rng(7), N = 100000, last = {};
  let foils = 0;
  for (let i = 0; i < N; i++) {
    const pack = rollPack(0, r);
    assert.equal(pack.length, 6);
    foils += pack.filter((c) => c.foil).length;
    const rarity = cardById.get(pack[5].id).rarity;
    last[rarity] = (last[rarity] || 0) + 1;
  }
  for (const [rarity, p] of Object.entries(C.SLOT_ODDS[5]))
    assert.ok(Math.abs(last[rarity] / N - p) < Math.max(0.003, p * 0.1), `${rarity}: ${last[rarity] / N}`);
  const total = Object.values(C.VARIANTS).reduce((a, v) => a + v.chance, 0);
  assert.ok(Math.abs(foils / (N * 6) - total) < 0.003);
});

test('Booster: mittlerer Kartenwert liegt unter dem Verkaufspreis, Händler zahlt unter Einkauf', () => {
  const g = fresh(11);
  for (const p of C.PRODUCTS.filter((x) => x.kind === 'pack')) {
    const r = rng(5), N = 60000;
    let sum = 0;
    for (let i = 0; i < N; i++) for (const c of rollPack(p.set, r)) sum += g.cardValue(c.id + variantMark(c.variant));
    const ev = sum / N;
    assert.ok(ev > p.market * 0.65 && ev < p.market * 0.98, `${p.id}: EV ${ev.toFixed(2)}`);
    assert.ok(ev * C.DEALER_SHARE < p.cost, 'kein Geldautomat über den Händler');
  }
});

test('Wirtschaft: Bestellen kostet Geld, ohne Geld oder Level/Lizenz abgelehnt', () => {
  const g = fresh(1);
  const before = g.state.money;
  assert.ok(g.order('pack1').ok);
  assert.equal(g.state.money, before - g.orderCost('pack1'));
  g.state.money = 0;
  assert.equal(g.order('pack1').ok, false);
  g.state.money = 10000;
  assert.match(g.order('pack3').error, /Level/);
  g.state.level = 8;
  assert.match(g.order('pack3').error, /Lizenz/);
  assert.ok(g.buyLicense('pack3').ok);
  assert.ok(g.order('pack3').ok);
  for (const n of [0, -1, 1.5, NaN, 99]) assert.equal(g.order('pack1', n).ok, false);
});

test('Wirtschaft: ungültige Preise werden abgelehnt', () => {
  const g = fresh(1);
  for (const bad of [0, -3, NaN, Infinity, '5', null, 1e9]) assert.equal(g.setPrice('pack1', bad).ok, false);
  assert.equal(g.state.prices.pack1, 4);
  assert.ok(g.setPrice('pack1', 4.999).ok);
  assert.equal(g.state.prices.pack1, 5);
  assert.equal(g.setPrice('nix', 2).ok, false);
});

test('Lager: Karton tragen, einräumen, volles Regal, falsche Ware, Ausräumen', () => {
  const g = fresh(1);
  assert.equal(g.stockShelf(1).ok, false);
  stockFirstShelf(g);
  assert.equal(g.state.furniture[0].count, 12);
  assert.equal(g.state.holding, null);
  g.state.storage.pack1 = 30;
  g.takeFromStorage('pack1');
  g.stockShelf(1, 99);
  g.takeFromStorage('pack1');
  g.stockShelf(1, 99);
  assert.equal(g.state.furniture[0].count, C.FURNITURE.shelf.capacity);
  assert.match(g.stockShelf(1, 1).error, /voll/);
  g.storeHeld();
  g.state.storage.sleeves = 5;
  g.takeFromStorage('sleeves');
  assert.equal(g.stockShelf(1, 1).ok, false);
  g.storeHeld();
  assert.ok(g.unstockShelf(1).ok);
  assert.equal((g.state.storage.pack1 || 0), 30 + 12);
  assert.equal(g.takeFromStorage('plush').ok, false);
});

test('Lager: Eingang läuft nicht über', () => {
  const g = fresh(1, { money: 100000 });
  while (g.order('pack1').ok);
  assert.equal(g.state.boxes.length + g.state.pending.length, C.MAX_FLOOR_BOXES);
});

test('Karten: öffnen, Vitrine, Händler, Bewertung', () => {
  const g = fresh(3, { money: 1000, level: 5 });
  assert.equal(g.openPack('pack1').ok, false);
  g.state.storage.pack1 = 2;
  const { cards } = g.openPack('pack1');
  assert.equal(cards.length, 6);
  assert.equal(Object.values(g.state.collection).reduce((a, b) => a + b, 0), 6);
  const k = cards[0].key;
  const caseId = g.placeFurniture('case', 0, 4, 1).id;
  assert.ok(caseId);
  assert.equal(g.addToCase(caseId, k, -1).ok, false);
  assert.ok(g.addToCase(caseId, k, 2).ok);
  assert.ok(g.removeFromCase(caseId, 0).ok);
  const money = g.state.money;
  assert.ok(g.sellToDealer(k, 1).ok);
  assert.ok(g.state.money > money);
  assert.equal(g.sellToDealer(k, 99).ok, false);
  const k2 = Object.keys(g.state.collection)[0];
  assert.ok(g.gradeCard(k2).ok);
  g.state.phase = 'summary';
  const day = g.nextDay();
  assert.equal(day.graded.length, 1);
  assert.ok(parseKey(day.graded[0].key).grade >= 1);
});

test('Booster-Display wird zu 8 Boostern', () => {
  const g = fresh(1);
  g.state.storage.box1 = 1;
  assert.equal(g.openPack('box1').packsAdded, 8);
  assert.equal(g.state.storage.pack1, 8);
  assert.equal(g.state.storage.box1, undefined);
});

test('Einrichtung: Laufwege bleiben frei, Geld wird geprüft', () => {
  const g = fresh(1, { money: 10000, level: 12 });
  assert.equal(g.canPlace({ type: 'shelf', x: 3, z: 0, rot: 0 }), false, 'Tür');
  assert.equal(g.canPlace({ type: 'shelf', x: 6, z: 2, rot: 0 }), false, 'Schlange');
  assert.equal(g.canPlace({ type: 'shelf', x: 9, z: 8, rot: 0 }), false, 'außerhalb');
  assert.equal(g.canPlace({ type: 'shelf', x: 0, z: 8, rot: 2 }), false, 'belegt');
  assert.equal(g.canPlace({ type: 'plant', x: 0, z: 7, rot: 0 }), false, 'Front zugestellt');
  assert.ok(g.placeFurniture('table', 1, 4, 0).ok);
  assert.ok(g.expand().ok && g.expand().ok && g.expand().ok);
  assert.equal(g.expand().ok, false);
  g.state.money = 0;
  assert.match(g.placeFurniture('plant', 12, 6, 0).error, /Geld/);
  for (const f of g.state.furniture) for (const s of spotsOf(f)) assert.ok(findPath(g.state, C.DOOR, s));
  assert.ok(g.moveFurniture(1, 10, 11, 2).ok);
  assert.ok(g.sellFurniture(1).ok);
});

test('Kunden: kaufen, stellen sich an, Kasse rechnet richtig', () => {
  const g = fresh(4);
  stockFirstShelf(g);
  g.openShop();
  for (let i = 0; i < 600 && !g.frontCustomer(); i++) run(g, 1);
  assert.ok(g.frontCustomer(), 'ein Kunde wartet');
  const money = g.state.money;
  const { checkout } = g.startCheckout();
  assert.equal(g.finishCheckout(0).ok, false, 'erst scannen');
  while (g.scanItem().ok);
  const due = checkout.method === 'cash' ? Math.round((checkout.given - checkout.total) * 100) / 100 : checkout.total;
  if (checkout.method === 'card') assert.equal(g.finishCheckout(due + 1).ok, false);
  else if (due > 0) assert.equal(g.finishCheckout(due - 0.01).ok, false);
  assert.ok(g.finishCheckout(due).ok);
  assert.equal(g.state.money, Math.round((money + checkout.total) * 100) / 100);
  assert.equal(g.state.today.served, 1);
});

test('Kunden: Wucherpreise und leere Regale werden nicht gekauft', () => {
  const g = fresh(5);
  stockFirstShelf(g);
  g.setPrice('pack1', 40);
  g.openShop();
  run(g, 300);
  assert.equal(g.state.furniture[0].count, 12);
  assert.ok(g.state.today.tooExpensive > 0);
  assert.ok(g.state.reputation < 50);
});

test('Ware geht nicht verloren, wenn Kunden die Geduld verlieren', () => {
  const g = fresh(6);
  stockFirstShelf(g);
  g.openShop();
  run(g, 900);
  const s = g.state;
  assert.equal(s.phase, 'summary');
  const total = s.furniture.reduce((a, f) => a + (f.count || 0), 0) + (s.storage.pack1 || 0) + s.today.items;
  assert.equal(total, 12);
});

test('Tagesablauf: ganzer Tag mit Personal, Rechnungen, Turnier', () => {
  const g = fresh(8, { money: 2000, level: 6 });
  stockFirstShelf(g);
  g.state.storage.pack1 = 100;
  assert.ok(g.hire('cashier').ok);
  assert.ok(g.hire('stocker').ok);
  assert.ok(g.placeFurniture('table', 1, 4, 0).ok);
  assert.ok(g.planTournament().ok);
  assert.equal(g.planTournament().ok, false);
  assert.ok(g.openShop().ok);
  let ended = null;
  g.on((e) => { if (e.type === 'dayEnd') ended = e.summary; });
  run(g, 1200);
  assert.ok(ended, 'Tag endet');
  assert.ok(ended.served > 5, `bedient: ${ended.served}`);
  assert.ok(ended.revenue > 0);
  assert.equal(ended.wages, 63);
  assert.equal(g.state.customers.length, 0);
  assert.ok(g.nextDay().ok);
  assert.equal(g.state.day, 2);
  assert.equal(g.state.phase, 'prep');
  assert.equal(g.nextDay().ok, false);
});

test('Sackgasse: ohne Geld, Ware und Karten gibt es eine Starthilfe', () => {
  const g = fresh(1, { money: -20, boxes: [], phase: 'summary' });
  const { relief } = g.nextDay();
  assert.ok(relief > 0);
  assert.ok(g.order('pack1').ok);
  const rich = fresh(1, { phase: 'summary' });
  assert.equal(rich.nextDay().relief, 0);
});

test('Progression: XP hebt Level, Freischaltungen sind benannt', () => {
  const g = fresh(2);
  const events = [];
  g.on((e) => e.type === 'levelup' && events.push(e));
  g.state.storage.pack1 = 600;
  while (g.openPack('pack1').ok);
  assert.ok(g.state.level >= 4, `Level ${g.state.level}`);
  assert.equal(events.length, g.state.level - 1);
  assert.ok(events.flatMap((e) => e.unlocks).length > 3);
  for (let l = 2; l <= C.MAX_LEVEL; l++) assert.ok(C.xpForLevel(l) > C.xpForLevel(l - 1));
  assert.ok(C.PRODUCTS.every((p) => productName(p.id) && p.market > p.cost));
});

test('Speichern und Laden: Rundlauf', () => {
  const g = fresh(9);
  stockFirstShelf(g);
  g.openShop();
  run(g, 120);
  const copy = deserialize(serialize(g.state));
  assert.deepEqual(copy, JSON.parse(JSON.stringify(g.state)));
  run(createGame(copy, rng(1)), 900);
});

test('Speichern: beschädigte und manipulierte Stände, Sicherung', () => {
  for (const bad of ['', 'null', '{', '{"sum":1,"data":"{}"}', serialize({}), serialize({ ...newState(), level: 999 }),
    serialize({ ...newState(), storage: { geld: 5 } }), serialize({ ...newState(), money: null }),
    serialize({ ...newState(), customers: [{ x: 1 }] }), serialize({ ...newState(), checkout: { customerId: 99 } })])
    assert.equal(deserialize(bad), null, bad.slice(0, 40));
  const store = memory();
  assert.equal(load(store).status, 'none');
  const a = newState();
  save(store, a);
  save(store, { ...a, day: 2 });
  assert.equal(load(store).state.day, 2);
  store.setItem(SAVE_KEY, 'kaputt');
  assert.equal(load(store).status, 'restored');
  assert.equal(load(store).state.day, 1);
  store.setItem(BACKUP_KEY, 'auch kaputt');
  assert.deepEqual(load(store), { state: null, status: 'corrupt' });
  assert.equal(save({ getItem: () => null, setItem: () => { throw new Error('voll'); } }, a), false);
});

test('Sonderdrucke: Schlüssel, Werte und Häufigkeit', () => {
  const g = fresh(1);
  const id = CARDS[0].id;
  assert.equal(parseKey(id + '+').variant, 'gold');
  assert.equal(parseKey(id + '~#9').variant, 'rgb');
  assert.ok(g.cardValue(id + '~') > g.cardValue(id + '+') && g.cardValue(id + '+') > g.cardValue(id + '*'));
  const r = rng(3), n = {};
  for (let i = 0; i < 100000; i++) for (const c of rollPack(0, r)) n[c.variant] = (n[c.variant] || 0) + 1;
  assert.ok(n.holo > n.gold && n.gold > n.rgb && n.rgb > 0);
});

test('Öffnungsautomat: befüllen, öffnet über die Zeit, Ware geht nicht verloren', () => {
  const g = fresh(4, { money: 2000, level: 6 });
  const id = g.placeFurniture('opener', 0, 4, 1).id;
  assert.equal(g.loadOpener(id, 'pack1').ok, false);
  g.state.storage.pack1 = 30;
  assert.equal(g.loadOpener(id, 'sleeves').ok, false);
  assert.equal(g.loadOpener(id, 'pack1').n, C.OPENER.capacity);
  g.openShop();
  run(g, 45);
  assert.equal(g.state.totals.packsOpened, 4);
  assert.ok(deserialize(serialize(g.state)));
  assert.ok(g.sellFurniture(id).ok);
  assert.equal(g.state.storage.pack1, 30 - 4);
});

test('Vitrinenpflege legt nur Doppelte aus; alte Stände ohne Sonderdruck-Feld laden', () => {
  const g = fresh(5, { money: 2000, level: 8 });
  const caseId = g.placeFurniture('case', 0, 4, 1).id;
  g.state.collection = { [CARDS[0].id]: 1, [CARDS[1].id]: 3 };
  assert.ok(g.hire('curator').ok);
  g.state.phase = 'open';
  run(g, 30);
  assert.equal(g.state.collection[CARDS[0].id], 1);
  assert.equal(g.state.collection[CARDS[1].id], 1);
  assert.equal(g.state.totals.cased, 2); // Kundschaft darf inzwischen gekauft haben
  const old = newState();
  delete old.seenVariants;
  assert.ok(deserialize(serialize(old)));
});

test('Lagerhalle: Kapazität begrenzt Bestellung und Einlagern, Ausbau hilft', () => {
  const g = fresh(1, { money: 5000, level: 9, storage: { pack1: 150 }, boxes: [{ id: 3, product: 'pack1', qty: 12 }] });
  assert.match(g.order('pack1').error, /Lager/);
  g.takeBox(3);
  assert.equal(g.storeHeld().ok, false);
  assert.ok(g.expandWarehouse().ok);
  assert.ok(g.storeHeld().ok);
  assert.equal(g.capacity(), C.WAREHOUSE[1].capacity);
});

test('Duell: läuft bis zum Ergebnis, ungültige Eingaben abgelehnt', () => {
  const g = fresh(6, { level: 3 });
  const keys = CARDS.slice(0, 3).map((c) => c.id);
  g.state.collection = Object.fromEntries(keys.map((k) => [k, 1]));
  g.state.customers = [{ id: 50, state: 'playing', x: 1, z: 1, budget: 1, path: [], basket: [], name: 'A' }];
  assert.equal(g.startDuel(50, keys.slice(0, 2)).ok, false);
  assert.equal(g.startDuel(50, [keys[0], keys[0], keys[1]]).ok, false);
  assert.ok(g.startDuel(50, keys).ok);
  assert.ok(deserialize(serialize(g.state)));
  assert.equal(g.playDuel(9, 'attack').ok, false);
  for (let i = 0; i < 100 && !g.state.duel.result; i++) g.playDuel(g.state.duel.mine.findIndex((f) => f.hp > 0), 'attack');
  assert.ok(['win', 'loss'].includes(g.state.duel.result));
  assert.ok(g.endDuel().ok);
  assert.equal(g.startDuel(50, keys).ok, false, 'nur ein Duell je Gast');
});

test('Tausch und Duftautomat', () => {
  const g = fresh(2, { money: 1000, level: 6 });
  const a = CARDS[0].id, b = CARDS[1].id;
  g.state.collection = { [a]: 2 };
  g.state.customers = [{ id: 7, offer: { want: a, give: b } }];
  assert.ok(g.trade(7, true).ok);
  assert.deepEqual(g.state.collection, { [a]: 1, [b]: 1 });
  assert.equal(g.trade(7, true).ok, false);
  g.state.customers = [];
  const id = g.placeFurniture('freshener', 0, 4, 1).id;
  g.state.customers = [{ id: 8, smelly: true, x: 1, z: 4, path: [], basket: [], state: 'idle', timer: 9 }];
  g.state.phase = 'open';
  run(g, 1);
  assert.equal(g.state.customers.find((c) => c.id === 8)?.smelly, false);
  const f = g.state.furniture.find((x) => x.id === id);
  assert.equal(f.charges, C.FRESHENER.charges - 1);
  assert.ok(g.refillFreshener(id).ok);
});

test('Trend hebt Kartenwerte; Suchaufträge lassen sich erfüllen und verfallen', () => {
  const g = fresh(3, { level: 3 });
  const card = CARDS[0];
  const base = g.cardValue(card.id);
  g.state.trend = card.element;
  assert.ok(g.cardValue(card.id) > base * 1.5);
  g.state.phase = 'summary';
  g.nextDay();
  assert.equal(g.state.orders.length, 1);
  const o = g.state.orders[0];
  assert.equal(g.fulfillOrder(o.id).ok, false);
  g.state.collection = { [o.card]: 1 };
  const money = g.state.money;
  assert.equal(g.fulfillOrder(o.id).reward, o.reward);
  assert.equal(g.state.money, Math.round((money + o.reward) * 100) / 100);
  assert.ok(deserialize(serialize(g.state)));
  g.state.orders = [{ id: 99, name: 'x', card: card.id, reward: 1, due: 0 }];
  g.state.phase = 'summary';
  g.nextDay();
  assert.ok(!g.state.orders.some((x) => x.id === 99));
});

test('Albumseite zahlt einmal; Ladengestaltung wird geprüft; Wochenziel erst nach dem Finale', () => {
  const g = fresh(2);
  g.state.seen = CARDS.filter((c) => c.set === SETS[0].id).slice(0, 12).map((c) => c.id);
  const money = g.state.money;
  g.checkMission();
  g.checkMission();
  assert.equal(g.state.claimed.length, 1);
  assert.ok(g.state.money >= money + C.PAGES[0].money);
  assert.equal(g.state.weekly, null);
  assert.equal(g.setStyle({ wall: 'pink' }).ok, false);
  assert.equal(g.setStyle({ name: '  ' }).ok, false);
  assert.ok(g.setStyle({ name: 'Bude', wall: 'blau', poster: g.state.seen[0] }).ok);
  assert.ok(deserialize(serialize(g.state)));
  g.state.mission = 999;
  g.checkMission();
  assert.ok(C.WEEKLY[g.state.weekly.type]);
  g.state.totals[g.state.weekly.type] = g.state.weekly.start + C.WEEKLY[g.state.weekly.type].target;
  const before = g.state.money;
  g.checkMission();
  assert.ok(g.state.money > before);
});

test('God Pack selten und nur Sonderdrucke; Turnierteilnahme über drei Runden', () => {
  const r = rng(9);
  let gods = 0;
  for (let i = 0; i < 40000; i++) {
    const pack = rollPack(0, r);
    if (pack[0].god) { gods++; assert.ok(pack.every((c) => c.variant)); }
  }
  assert.ok(gods > 50 && gods < 160, String(gods));
  const g = fresh(6, { level: 5 });
  const keys = CARDS.slice(0, 3).map((c) => c.id);
  g.state.collection = Object.fromEntries(keys.map((k) => [k, 1]));
  assert.equal(g.joinTournament(keys).ok, false);
  g.state.tournament = { state: 'planned', players: 0 };
  assert.ok(g.joinTournament(keys).ok);
  for (let round = 1; round <= 3; round++) {
    for (const f of g.state.duel.foe) f.hp = 1;
    while (!g.state.duel.result) g.playDuel(g.state.duel.mine.findIndex((f) => f.hp > 0), 'attack');
    assert.equal(g.state.duel.result, 'win');
    if (round < 3) assert.ok(g.nextRound().ok);
  }
  assert.equal(g.state.trophies, 1);
  assert.equal(g.nextRound().ok, false);
});

test('Bewertung: Note 1 bis 10 hebt oder senkt den Wert streng steigend', () => {
  const g = fresh(1);
  const id = CARDS.find((c) => c.rarity === 'legendary').id;
  const values = Array.from({ length: 10 }, (_, i) => g.cardValue(`${id}#${i + 1}`));
  assert.ok(values.every((v, i) => !i || v > values[i - 1]));
  assert.ok(values[0] < g.cardValue(id) && values[9] > g.cardValue(id) * 5);
});
