// Gesamte Spiellogik ohne DOM/three.js. Der Zustand (game.state) ist reines JSON.
// Aktionen liefern { ok: true, ... } oder { ok: false, error: 'deutscher Text' }.
import { ELEMENTS, CARDS, SETS, cardById } from '../data/cards.js';
import * as C from './constants.js';
import { canPlace, findPath, spotsOf } from './grid.js';
import { MISSIONS } from './missions.js';
import { newDuel, duelTurn } from './duel.js';

export const productById = new Map(C.PRODUCTS.map((p) => [p.id, p]));
export function productName(id) {
  const p = productById.get(id);
  if (!p) return id;
  if (p.name) return p.name;
  return `${SETS[p.set].name} ${p.kind === 'box' ? 'Display (8 Booster)' : 'Booster'}`;
}

const round2 = (n) => Math.round(n * 100) / 100;
const fail = (error) => ({ ok: false, error });
const OK = (extra) => ({ ok: true, ...extra });

// Kartenwerte je Edition so skalieren, dass ein Booster im Mittel PACK_EV_SHARE seines Richtpreises wert ist
const valueScale = SETS.map((set) => {
  const packPrice = C.PRODUCTS.find((p) => p.kind === 'pack' && SETS[p.set] === set).market;
  const avg = {};
  for (const card of CARDS) if (card.set === set.id) (avg[card.rarity] ??= []).push(card.baseValue);
  let ev = 0;
  for (const slot of C.SLOT_ODDS)
    for (const [rarity, p] of Object.entries(slot)) ev += p * (avg[rarity].reduce((a, b) => a + b, 0) / avg[rarity].length);
  ev *= 1 + Object.values(C.VARIANTS).reduce((a, v) => a + v.chance * (v.mult - 1), 0);
  return [set.id, (C.PACK_EV_SHARE * packPrice) / ev];
});
const scaleOf = new Map(valueScale);

// Kartenschlüssel: "id", "id*" (Holo), "id+" (Gold), "id~" (RGB), jeweils optional "#8" (bewertet)
const variantByMark = Object.fromEntries(Object.entries(C.VARIANTS).map(([id, v]) => [v.mark, id]));
export const variantMark = (variant) => C.VARIANTS[variant]?.mark ?? '';
export function parseKey(k) {
  const m = /^([^*+~#]+)([*+~])?(?:#(\d+))?$/.exec(k) || [];
  const card = cardById.get(m[1]);
  const variant = variantByMark[m[2]] ?? null;
  return card ? { card, variant, foil: !!variant, grade: m[3] ? Number(m[3]) : 0 } : null;
}
// Note 1 (zerkratzt) bis 10 (makellos): Faktor auf den Rohwert
const GRADE_MULT = [0, 0.2, 0.35, 0.5, 0.6, 0.75, 0.9, 1.2, 1.7, 2.6, 6];

export function rollPack(setIndex, rng) {
  const setId = SETS[setIndex].id;
  const god = rng() < C.GOD_PACK_CHANCE; // jede Karte selten und ein Sonderdruck
  return C.SLOT_ODDS.map((odds) => {
    const slot = god ? C.SLOT_ODDS.at(-1) : odds;
    let r = rng();
    let rarity = Object.keys(slot).at(-1);
    for (const [name, p] of Object.entries(slot)) {
      r -= p;
      if (r < 0) { rarity = name; break; }
    }
    const pool = CARDS.filter((c) => c.set === setId && c.rarity === rarity);
    const card = pool[Math.floor(rng() * pool.length)];
    let v = rng();
    let variant = null;
    for (const [id, def] of Object.entries(C.VARIANTS).reverse()) { // seltenster zuerst
      v -= def.chance;
      if (v < 0) { variant = id; break; }
    }
    if (god) variant = v < 0.05 ? 'rgb' : variant === 'rgb' ? 'rgb' : rng() < 0.2 ? 'gold' : 'holo';
    return { id: card.id, variant, foil: !!variant, ...(god && { god }) };
  });
}

export function newState() {
  return {
    version: 1,
    day: 1,
    minute: C.OPEN_MINUTE,
    phase: 'prep', // prep | open | closing | summary
    money: C.START_MONEY,
    xp: 0,
    level: 1,
    reputation: 50,
    expansion: 0,
    nextId: 10,
    furniture: [
      { id: 1, type: 'shelf', x: 0, z: 8, rot: 2, product: null, count: 0 },
      { id: 2, type: 'shelf', x: 3, z: 8, rot: 2, product: null, count: 0 },
    ],
    storage: {}, // productId -> Stück im Lager
    boxes: [{ id: 3, product: 'pack1', qty: 12 }], // Lieferkartons am Eingang
    pending: [], // unterwegs: {product, qty, eta}
    holding: null, // {product, qty}
    prices: Object.fromEntries(C.PRODUCTS.map((p) => [p.id, p.market])),
    licenses: C.PRODUCTS.filter((p) => !p.license).map((p) => p.id),
    collection: {}, // Kartenschlüssel -> Anzahl
    seen: [], // je entdeckte Karten-ID
    seenVariants: [], // je entdeckte Sonderdrucke, z. B. "id+"
    grading: [], // {key, readyDay}
    market: {}, // id -> Faktor
    customers: [],
    spawnIn: 2,
    staff: [],
    staffTimer: 0,
    tournament: null, // {state:'planned'|'running'|'done', players}
    checkout: null, // {customerId, scanned, payment}
    today: emptyDay(),
    history: [],
    tutorial: 0,
    totals: { revenue: 0, packsOpened: 0, served: 0 },
    warehouse: 0,
    mission: 0,
    duel: null,
    trend: null, // Element, das heute gefragt ist
    orders: [], // Suchaufträge der Stammkundschaft
    nextOrderId: 1,
    claimed: [], // belohnte Albumseiten, z. B. "sofa:12"
    trophies: 0,
    weekly: null,
    style: { name: 'Kramladen', wall: 'weiss', poster: null },
  };
}

function emptyDay() {
  return { revenue: 0, goods: 0, served: 0, lost: 0, tooExpensive: 0, emptyShelf: 0, xp: 0, items: 0 };
}

const NAMES = ['Mira', 'Jonas', 'Elif', 'Theo', 'Nadja', 'Bruno', 'Lea', 'Kemal', 'Rosa', 'Finn', 'Ada', 'Oskar', 'Yuna', 'Paul'];

export function createGame(state = newState(), rng = Math.random) {
  const listeners = new Set();
  const emit = (type, data = {}) => listeners.forEach((fn) => fn({ type, ...data }));
  const s = state;
  s.duel = null; // ein angefangenes Duell wird nicht über das Laden hinaus fortgesetzt

  const marketPrice = (id) => round2(productById.get(id).market * (s.market[id] ?? 1));
  function cardValue(k) {
    const p = parseKey(k);
    if (!p) return 0;
    const v = p.card.baseValue * scaleOf.get(p.card.set) * (p.variant ? C.VARIANTS[p.variant].mult : 1) *
      (p.grade ? GRADE_MULT[p.grade] : 1) * (s.market[p.card.id] ?? 1) * (p.card.element === s.trend ? C.TREND_MULT : 1);
    return Math.max(0.01, round2(v));
  }

  function addXp(n) {
    s.xp += n;
    s.today.xp += n;
    while (s.level < C.MAX_LEVEL && s.xp >= C.xpForLevel(s.level + 1)) {
      s.level++;
      emit('levelup', { level: s.level, unlocks: unlocksAt(s.level) });
    }
  }

  function unlocksAt(level) {
    const out = [];
    for (const p of C.PRODUCTS) if (p.level === level) out.push(productName(p.id));
    for (const f of Object.values(C.FURNITURE)) if (f.level === level) out.push(f.name);
    C.EXPANSIONS.forEach((e, i) => { if (i && e.level === level) out.push(`Ladenerweiterung ${i}`); });
    for (const st of Object.values(C.STAFF)) if (st.level === level) out.push(st.name);
    if (C.TOURNAMENT.level === level) out.push('Turniere');
    if (C.GRADING.level === level) out.push('Kartenbewertung');
    return out;
  }

  function spend(amount) {
    if (s.money + 1e-9 < amount) return false;
    s.money = round2(s.money - amount);
    return true;
  }
  const earn = (amount) => { s.money = round2(s.money + amount); };
  const addCard = (k, n = 1) => {
    s.collection[k] = (s.collection[k] || 0) + n;
    if (s.collection[k] <= 0) delete s.collection[k];
  };
  const furn = (id) => s.furniture.find((f) => f.id === id);
  const addStorage = (id, n) => {
    s.storage[id] = (s.storage[id] || 0) + n;
    if (s.storage[id] <= 0) delete s.storage[id];
  };
  const used = (goods) => goods.reduce((a, [id, n]) => a + productById.get(id).size * n, 0);
  const storageUsed = () => used(Object.entries(s.storage));
  const capacity = () => C.WAREHOUSE[s.warehouse].capacity;
  const storageFree = () => capacity() - storageUsed();
  const shelfSpace = (f, productId) => Math.floor(C.FURNITURE.shelf.capacity / productById.get(productId).size);

  // ---------- Waren ----------
  function orderCost(productId, cartons = 1) {
    const p = productById.get(productId);
    return round2(p.cost * p.carton * cartons + C.DELIVERY_FEE);
  }
  function order(productId, cartons = 1) {
    const p = productById.get(productId);
    if (!p || !Number.isInteger(cartons) || cartons < 1 || cartons > 10) return fail('Ungültige Bestellung.');
    if (s.level < p.level) return fail(`Erst ab Level ${p.level}.`);
    if (!s.licenses.includes(productId)) return fail('Dafür fehlt dir noch die Lizenz.');
    if (s.boxes.length + s.pending.length + cartons > C.MAX_FLOOR_BOXES) return fail('Der Eingang ist voll. Räum erst Kartons weg.');
    const incoming = used([...s.boxes, ...s.pending].map((d) => [d.product, d.qty]));
    if (storageUsed() + incoming + p.size * p.carton * cartons > capacity()) return fail('Das Lager ist zu voll. Verkauf erst etwas oder bau die Lagerhalle aus.');
    const cost = orderCost(productId, cartons);
    if (!spend(cost)) return fail('Nicht genug Geld.');
    s.today.goods = round2(s.today.goods + cost);
    count('ordered');
    for (let i = 0; i < cartons; i++) s.pending.push({ product: productId, qty: p.carton, eta: s.phase === 'open' ? C.DELIVERY_MINUTES : 2 });
    return OK({ cost });
  }
  function expandWarehouse() {
    const next = C.WAREHOUSE[s.warehouse + 1];
    if (!next) return fail('Die Lagerhalle ist schon maximal ausgebaut.');
    if (s.level < next.level) return fail(`Erst ab Level ${next.level}.`);
    if (!spend(next.cost)) return fail('Nicht genug Geld.');
    s.warehouse++;
    return OK();
  }
  const count = (key, n = 1) => { s.totals[key] = (s.totals[key] || 0) + n; };
  function buyLicense(productId) {
    const p = productById.get(productId);
    if (!p || s.licenses.includes(productId)) return fail('Lizenz nicht verfügbar.');
    if (s.level < p.level) return fail(`Erst ab Level ${p.level}.`);
    if (!spend(p.license)) return fail('Nicht genug Geld.');
    s.licenses.push(productId);
    return OK();
  }
  function takeBox(boxId) {
    if (s.holding) return fail('Du trägst schon etwas.');
    const i = s.boxes.findIndex((b) => b.id === boxId);
    if (i < 0) return fail('Karton nicht gefunden.');
    const [b] = s.boxes.splice(i, 1);
    s.holding = { product: b.product, qty: b.qty };
    return OK();
  }
  function storeHeld() {
    if (!s.holding) return fail('Du trägst nichts.');
    if (productById.get(s.holding.product).size * s.holding.qty > storageFree()) return fail('Kein Platz mehr im Lager.');
    addStorage(s.holding.product, s.holding.qty);
    s.holding = null;
    return OK();
  }
  function takeFromStorage(productId) {
    if (s.holding) return fail('Du trägst schon etwas.');
    const have = s.storage[productId] || 0;
    if (!have) return fail('Davon ist nichts im Lager.');
    const qty = Math.min(have, productById.get(productId).carton);
    addStorage(productId, -qty);
    s.holding = { product: productId, qty };
    return OK();
  }
  function stockShelf(furnId, n = 1) {
    const f = furn(furnId);
    if (!f || f.type !== 'shelf') return fail('Das ist kein Warenregal.');
    if (!s.holding) return fail('Du hast keine Ware in der Hand.');
    const id = s.holding.product;
    if (f.count > 0 && f.product !== id) return fail(`Im Regal liegt schon ${productName(f.product)}.`);
    const moved = Math.min(n, s.holding.qty, shelfSpace(f, id) - (f.product === id ? f.count : 0));
    if (moved <= 0) return fail('Das Regal ist voll.');
    f.count = (f.product === id ? f.count : 0) + moved;
    f.product = id;
    s.holding.qty -= moved;
    if (!s.holding.qty) s.holding = null;
    return OK({ moved });
  }
  function unstockShelf(furnId) {
    const f = furn(furnId);
    if (!f || f.type !== 'shelf' || !f.count) return fail('Das Regal ist leer.');
    addStorage(f.product, f.count);
    f.count = 0;
    f.product = null;
    return OK();
  }
  function setPrice(productId, price) {
    if (!productById.has(productId)) return fail('Unbekannte Ware.');
    if (typeof price !== 'number' || !Number.isFinite(price) || price < 0.01 || price > C.MAX_PRICE)
      return fail(`Bitte einen Preis zwischen 0,01 € und ${C.MAX_PRICE} € eingeben.`);
    s.prices[productId] = round2(price);
    return OK();
  }

  // ---------- Karten ----------
  function openPack(productId) {
    const p = productById.get(productId);
    if (!p || p.kind === 'goods') return fail('Das kann man nicht öffnen.');
    let fromHand = false;
    if (s.holding?.product === productId) fromHand = true;
    else if (!s.storage[productId]) return fail('Nichts davon im Lager.');
    if (fromHand) { s.holding.qty--; if (!s.holding.qty) s.holding = null; } else addStorage(productId, -1);
    if (p.kind === 'box') {
      const packId = 'pack' + (p.set + 1);
      addStorage(packId, p.packs);
      return OK({ packsAdded: p.packs, productId: packId });
    }
    const cards = drawPack(p.set);
    addXp(3 + cards.filter((c) => c.isNew).length);
    emit('packOpened', { cards });
    return OK({ cards });
  }
  function drawPack(setIndex) {
    s.totals.packsOpened++;
    return rollPack(setIndex, rng).map((c) => {
      const k = c.id + variantMark(c.variant);
      const isNew = !s.seen.includes(c.id);
      if (isNew) s.seen.push(c.id);
      if (c.variant && !s.seenVariants.includes(k)) s.seenVariants.push(k);
      addCard(k);
      return { ...c, key: k, isNew, value: cardValue(k), card: cardById.get(c.id) };
    });
  }
  function loadOpener(furnId, productId) {
    const f = furn(furnId);
    if (!f || f.type !== 'opener') return fail('Das ist kein Öffnungsautomat.');
    if (productById.get(productId)?.kind !== 'pack') return fail('Der Automat nimmt nur Booster.');
    const n = Math.min(C.OPENER.capacity - f.packs.length, s.storage[productId] || 0);
    if (n <= 0) return fail(f.packs.length >= C.OPENER.capacity ? 'Der Automat ist voll.' : 'Davon ist nichts im Lager.');
    addStorage(productId, -n);
    f.packs.push(...Array(n).fill(productId));
    return OK({ n });
  }
  function unloadOpener(furnId) {
    const f = furn(furnId);
    if (!f?.packs?.length) return fail('Der Automat ist leer.');
    f.packs.forEach((id) => addStorage(id, 1));
    f.packs = [];
    return OK();
  }
  function runOpeners(dt) {
    for (const f of s.furniture) {
      if (f.type !== 'opener' || !f.packs.length) continue;
      f.timer += dt;
      if (f.timer < C.OPENER.minutes) continue;
      f.timer = 0;
      const cards = drawPack(productById.get(f.packs.shift()).set);
      addXp(2);
      count('autoPacks');
      emit('autoPack', { cards });
    }
  }
  function sellToDealer(k, n = 1) {
    if (!Number.isInteger(n) || n < 1 || (s.collection[k] || 0) < n) return fail('Nicht genug Karten.');
    const sum = round2(cardValue(k) * C.DEALER_SHARE * n);
    addCard(k, -n);
    earn(sum);
    s.today.revenue = round2(s.today.revenue + sum);
    return OK({ sum });
  }
  function sellDuplicates() {
    let sum = 0, count = 0;
    for (const [k, n] of Object.entries(s.collection)) {
      const p = parseKey(k);
      if (n > 1 && !p.foil && !p.grade) {
        sum += sellToDealer(k, n - 1).sum;
        count += n - 1;
      }
    }
    return count ? OK({ sum: round2(sum), count }) : fail('Keine Duplikate vorhanden.');
  }
  function addToCase(furnId, k, price) {
    const f = furn(furnId);
    if (!f || f.type !== 'case') return fail('Das ist keine Vitrine.');
    if (f.cards.length >= C.FURNITURE.case.slots) return fail('Die Vitrine ist voll.');
    if (!s.collection[k]) return fail('Diese Karte hast du nicht.');
    if (price === undefined) price = cardValue(k);
    if (!Number.isFinite(price) || price < 0.01 || price > C.MAX_PRICE) return fail('Ungültiger Preis.');
    addCard(k, -1);
    f.cards.push({ key: k, price: round2(price) });
    count('cased');
    return OK();
  }
  function setCasePrice(furnId, index, price) {
    const item = furn(furnId)?.cards?.[index];
    if (!item || typeof price !== 'number' || !Number.isFinite(price) || price < 0.01 || price > C.MAX_PRICE) return fail('Ungültiger Preis.');
    item.price = round2(price);
    return OK();
  }
  function removeFromCase(furnId, index) {
    const f = furn(furnId);
    const item = f?.cards?.[index];
    if (!item) return fail('Kein Fach belegt.');
    f.cards.splice(index, 1);
    addCard(item.key);
    return OK();
  }
  function gradeCard(k) {
    const p = parseKey(k);
    if (s.level < C.GRADING.level) return fail(`Bewertung erst ab Level ${C.GRADING.level}.`);
    if (!p || p.grade || !s.collection[k]) return fail('Diese Karte kann nicht eingeschickt werden.');
    if (!spend(C.GRADING.fee)) return fail('Nicht genug Geld.');
    addCard(k, -1);
    s.grading.push({ key: k, readyDay: s.day + 1 });
    count('graded');
    return OK();
  }

  // ---------- Einrichtung ----------
  function placeFurniture(type, x, z, rot) {
    const def = C.FURNITURE[type];
    if (!def) return fail('Unbekanntes Möbel.');
    if (s.level < def.level) return fail(`Erst ab Level ${def.level}.`);
    const piece = { id: s.nextId, type, x, z, rot };
    if (!canPlace(s, piece)) return fail('Hier ist kein Platz (Laufwege müssen frei bleiben).');
    if (!spend(def.cost)) return fail('Nicht genug Geld.');
    s.nextId++;
    if (type === 'shelf') Object.assign(piece, { product: null, count: 0 });
    if (type === 'case') piece.cards = [];
    if (type === 'freshener') piece.charges = C.FRESHENER.charges;
    if (type === 'opener') Object.assign(piece, { packs: [], timer: 0 });
    s.furniture.push(piece);
    repath();
    return OK({ id: piece.id });
  }
  function moveFurniture(id, x, z, rot) {
    const f = furn(id);
    if (!f) return fail('Nicht gefunden.');
    if (!canPlace(s, { ...f, x, z, rot }, id)) return fail('Hier ist kein Platz.');
    Object.assign(f, { x, z, rot });
    repath();
    return OK();
  }
  function sellFurniture(id) {
    const f = furn(id);
    if (!f) return fail('Nicht gefunden.');
    if (f.type === 'shelf' && f.count) addStorage(f.product, f.count);
    if (f.type === 'case') f.cards.forEach((c) => addCard(c.key));
    if (f.type === 'opener') f.packs.forEach((id) => addStorage(id, 1));
    s.furniture = s.furniture.filter((x) => x !== f);
    earn(round2(C.FURNITURE[f.type].cost * 0.5));
    repath();
    return OK();
  }
  function expand() {
    const next = C.EXPANSIONS[s.expansion + 1];
    if (!next) return fail('Der Laden ist schon maximal groß.');
    if (s.level < next.level) return fail(`Erst ab Level ${next.level}.`);
    if (!spend(next.cost)) return fail('Nicht genug Geld.');
    s.expansion++;
    return OK();
  }
  function hire(role) {
    const def = C.STAFF[role];
    if (!def) return fail('Unbekannte Stelle.');
    if (s.staff.includes(role)) return fail('Schon eingestellt.');
    if (s.level < def.level) return fail(`Erst ab Level ${def.level}.`);
    if (!spend(def.hire)) return fail('Nicht genug Geld.');
    s.staff.push(role);
    return OK();
  }
  function fire(role) {
    if (!s.staff.includes(role)) return fail('Nicht eingestellt.');
    s.staff = s.staff.filter((r) => r !== role);
    return OK();
  }
  function planTournament() {
    if (s.level < C.TOURNAMENT.level) return fail(`Turniere ab Level ${C.TOURNAMENT.level}.`);
    if (s.tournament) return fail('Heute ist schon ein Turnier geplant.');
    if (s.phase !== 'prep' && s.minute >= C.TOURNAMENT.startMinute - 60) return fail('Dafür ist es heute zu spät.');
    if (!s.furniture.some((f) => f.type === 'table')) return fail('Du brauchst mindestens einen Spieltisch.');
    const prize = prizeProduct();
    if (!prize) return fail(`Du brauchst ${C.TOURNAMENT.prizePacks} Booster als Preise im Lager.`);
    addStorage(prize, -C.TOURNAMENT.prizePacks);
    s.tournament = { state: 'planned', players: 0 };
    return OK();
  }
  const prizeProduct = () => ['pack1', 'pack2', 'pack3'].find((id) => (s.storage[id] || 0) >= C.TOURNAMENT.prizePacks);

  // ---------- Kunden ----------
  const appeal = () => s.furniture.reduce((a, f) => a + (C.FURNITURE[f.type].appeal || 0), 0) + (s.claimed.length + s.trophies) * C.PAGE_APPEAL;
  function spawnInterval() {
    const base = 24 / (0.6 + s.reputation / 80 + Math.min(appeal(), 60) / 60 + s.level * 0.07);
    const eventBoost = s.tournament ? 0.75 : 1;
    return Math.max(4, base * eventBoost * (0.7 + rng() * 0.6));
  }
  const busyTables = () => new Set(s.customers.filter((c) => c.tableSeat).map((c) => c.tableSeat));
  function freeSeat() {
    const busy = busyTables();
    for (const f of s.furniture.filter((x) => x.type === 'table'))
      for (const [i, spot] of spotsOf(f).entries())
        if (!busy.has(`${f.id}:${i}`)) return { seat: `${f.id}:${i}`, spot };
    return null;
  }
  function spawnCustomer(forcedPlayer = false) {
    const roll = rng();
    const kind = forcedPlayer ? 'player' : roll < 0.6 ? 'shopper' : roll < 0.85 ? 'collector' : 'player';
    const budget = round2((kind === 'collector' ? 25 : 10) + rng() * (15 + s.level * 8));
    const c = {
      id: s.nextId++, kind, name: NAMES[Math.floor(rng() * NAMES.length)], look: Math.floor(rng() * 1000),
      x: C.DOOR.x, z: C.DOOR.z, path: [], state: 'idle', timer: 0, budget, basket: [],
      offer: null, dueled: false,
      visits: 1 + Math.floor(rng() * 3), patience: 90 + rng() * 60, thought: '', smelly: rng() < 0.06, tableSeat: null,
    };
    if (kind === 'collector' && rng() < C.TRADE_CHANCE / 0.25) c.offer = makeOffer();
    s.customers.push(c);
    emit('door');
    decide(c);
    return c;
  }
  function walk(c, to, state) {
    c.path = findPath(s, c, to) || [];
    c.dest = { x: to.x, z: to.z };
    c.state = state;
  }
  function repath() {
    for (const c of s.customers) if (c.path.length) c.path = findPath(s, c, c.dest) || [];
  }
  function leave(c, thought) {
    if (thought) c.thought = thought;
    c.tableSeat = null;
    walk(c, C.DOOR, 'leaving');
  }
  function decide(c) {
    if (c.kind === 'player' && !c.played) {
      const seat = freeSeat();
      if (seat) {
        c.tableSeat = seat.seat;
        return walk(c, seat.spot, 'toTable');
      }
    }
    if (c.visits > 0 && s.phase === 'open') {
      c.visits--;
      const shelves = s.furniture.filter((f) => f.type === 'shelf');
      const cases = s.furniture.filter((f) => f.type === 'case');
      const pool = c.kind === 'collector' && cases.length && rng() < 0.7 ? cases : [...shelves, ...cases];
      if (pool.length) {
        // bevorzugt belegte Möbel, beliebte Ware öfter
        const weight = (f) => (f.type === 'case' ? (f.cards.length ? 5 : 0.3) : f.count ? productById.get(f.product).popularity : 0.6);
        let r = rng() * pool.reduce((a, f) => a + weight(f), 0);
        const f = pool.find((x) => (r -= weight(x)) <= 0) || pool[0];
        const spots = spotsOf(f);
        c.target = f.id;
        return walk(c, spots[Math.floor(rng() * spots.length)], 'toShelf');
      }
    }
    if (c.basket.length) return joinQueue(c);
    leave(c, c.thought || 'Heute nichts für mich.');
  }
  // Kaufwahrscheinlichkeit abhängig vom Verhältnis Preis / Richtpreis
  function buyChance(price, market) {
    const r = price / market;
    if (r <= 1) return 0.95;
    return Math.max(0, 0.95 - (r - 1) * 1.6);
  }
  const basketSum = (c) => round2(c.basket.reduce((a, i) => a + i.price, 0));
  function shop(c) {
    const f = furn(c.target);
    if (!f) return decide(c);
    if (f.type === 'shelf') {
      if (!f.count) {
        s.today.emptyShelf++;
        c.thought = 'Das Regal ist leer …';
        s.reputation = Math.max(0, s.reputation - 0.4);
      } else {
        const id = f.product;
        const price = s.prices[id];
        const want = 1 + (productById.get(id).kind === 'pack' ? Math.floor(rng() * 4) : 0);
        let got = 0;
        if (rng() < buyChance(price, marketPrice(id))) {
          while (got < want && f.count > 0 && basketSum(c) + price <= c.budget) {
            f.count--;
            c.basket.push({ product: id, price });
            got++;
          }
          if (!got) c.thought = 'Das kann ich mir nicht leisten.';
        } else {
          s.today.tooExpensive++;
          c.thought = `${productName(id)} ist mir zu teuer!`;
          s.reputation = Math.max(0, s.reputation - 0.5);
        }
        if (got) c.thought = 'Die nehme ich mit!';
      }
    } else if (f.cards.length) {
      const i = Math.floor(rng() * f.cards.length);
      const item = f.cards[i];
      const budget = c.kind === 'collector' ? c.budget * 3 : c.budget;
      if (rng() < buyChance(item.price, cardValue(item.key)) * (c.kind === 'collector' ? 0.85 : 0.35) && basketSum(c) + item.price <= budget) {
        f.cards.splice(i, 1);
        c.basket.push({ card: item.key, price: item.price });
        c.thought = `${parseKey(item.key).card.name}! Die muss ich haben.`;
      } else if (item.price > cardValue(item.key) * 1.3) c.thought = 'Die Karte ist überteuert.';
    }
    if (c.smelly && rng() < 0.5) s.reputation = Math.max(0, s.reputation - 0.3);
    decide(c);
  }
  function joinQueue(c) {
    const taken = s.customers.filter((o) => o.queue !== undefined && o !== c).length;
    if (taken >= C.QUEUE.length) {
      returnBasket(c);
      s.today.lost++;
      return leave(c, 'Die Schlange ist mir zu lang.');
    }
    c.queue = taken;
    walk(c, C.QUEUE[taken], 'queue');
    c.timer = 0;
  }
  function returnBasket(c) {
    for (const item of c.basket) {
      if (item.card) {
        const f = s.furniture.find((x) => x.type === 'case' && x.cards.length < C.FURNITURE.case.slots);
        if (f) f.cards.push({ key: item.card, price: item.price });
        else addCard(item.card);
      } else addStorage(item.product, 1);
    }
    c.basket = [];
  }
  function advanceQueue() {
    s.customers.filter((c) => c.queue !== undefined).sort((a, b) => a.queue - b.queue).forEach((c, i) => {
      if (c.queue !== i) {
        c.queue = i;
        walk(c, C.QUEUE[i], 'queue');
      }
    });
  }

  function refillFreshener(furnId) {
    const f = furn(furnId);
    if (!f || f.type !== 'freshener') return fail('Das ist kein Duftautomat.');
    if (f.charges >= C.FRESHENER.charges) return fail('Die Kartusche ist noch voll.');
    if (!spend(C.FRESHENER.refill)) return fail('Nicht genug Geld.');
    f.charges = C.FRESHENER.charges;
    return OK();
  }
  function runFresheners() {
    for (const f of s.furniture) {
      if (f.type !== 'freshener' || !f.charges) continue;
      const c = s.customers.find((x) => x.smelly && Math.hypot(x.x - f.x, x.z - f.z) <= C.FRESHENER.radius);
      if (c) { c.smelly = false; f.charges--; }
    }
  }

  // Tauschangebot: Kundschaft will ein Doppel und bietet eine Karte ähnlichen Werts
  function makeOffer() {
    const dupes = Object.keys(s.collection).filter((k) => s.collection[k] > 1);
    if (!dupes.length) return null;
    const want = dupes[Math.floor(rng() * dupes.length)];
    const value = cardValue(want);
    const pool = CARDS.filter((c) => s.level >= SETS.find((x) => x.id === c.set).level);
    const target = value * (0.8 + rng() * 0.8);
    const close = [...pool].sort((a, b) => Math.abs(cardValue(a.id) - target) - Math.abs(cardValue(b.id) - target)).slice(0, 8);
    const unseen = close.filter((c) => !s.seen.includes(c.id));
    const pick = unseen.length && rng() < 0.6 ? unseen : close;
    return { want, give: pick[Math.floor(rng() * pick.length)].id };
  }
  function trade(customerId, accept) {
    const c = s.customers.find((x) => x.id === customerId);
    if (!c?.offer) return fail('Hier gibt es kein Tauschangebot.');
    const { want, give } = c.offer;
    if (!accept) { c.offer = null; c.thought = 'Schade, vielleicht ein andermal.'; return OK(); }
    if (!s.collection[want]) return fail('Du hast die gesuchte Karte nicht mehr.');
    addCard(want, -1);
    addCard(give);
    const id = parseKey(give).card.id;
    if (!s.seen.includes(id)) s.seen.push(id);
    c.offer = null;
    c.thought = 'Super Tausch!';
    count('trades');
    addXp(8);
    return OK({ give });
  }

  const duelPartner = (c) => c && c.state === 'playing' && !c.dueled;
  function startDuel(customerId, keys) {
    if (s.level < C.DUEL.level) return fail(`Duelle ab Level ${C.DUEL.level}.`);
    if (s.duel) return fail('Es läuft schon ein Duell.');
    const c = s.customers.find((x) => x.id === customerId);
    if (!duelPartner(c)) return fail('Fordere jemanden heraus, der am Spieltisch sitzt.');
    const ids = (keys || []).map((k) => (s.collection[k] ? parseKey(k).card.id : null));
    if (ids.length !== 3 || ids.includes(null) || new Set(ids).size !== 3) return fail('Wähl drei verschiedene Karten aus deiner Sammlung.');
    c.dueled = true;
    s.duel = newDuel(customerId, ids, rng);
    return OK({ duel: s.duel });
  }
  function playDuel(index, action) {
    const d = s.duel;
    if (!d || d.result) return fail('Kein laufendes Duell.');
    if (!d.mine[index] || d.mine[index].hp <= 0) return fail('Diese Karte kann nicht kämpfen.');
    if (action !== 'attack' && action !== 'guard') return fail('Unbekannte Aktion.');
    duelTurn(d, index, action, rng);
    if (d.result === 'win') {
      earn(C.DUEL.win);
      s.today.revenue = round2(s.today.revenue + C.DUEL.win);
      s.totals.revenue = round2(s.totals.revenue + C.DUEL.win);
      s.reputation = Math.min(100, s.reputation + 1.5);
      count('duelsWon');
      addXp(C.DUEL.xp);
      if (d.round === C.CHAMPION.rounds) {
        s.trophies++;
        earn(C.CHAMPION.money);
        addXp(C.CHAMPION.xp);
      }
    } else if (d.result === 'loss') addXp(C.DUEL.lossXp);
    return OK({ duel: d });
  }
  function endDuel() {
    s.duel = null;
    return OK();
  }

  // ---------- Stammkundschaft ----------
  function addOrder() {
    const pool = CARDS.filter((c) => s.level >= SETS.find((x) => x.id === c.set).level && (c.rarity === 'common' || c.rarity === 'uncommon' || c.rarity === 'rare') && !s.orders.some((o) => o.card === c.id));
    const names = C.REGULARS.filter((n) => !s.orders.some((o) => o.name === n));
    if (!pool.length || !names.length) return;
    const card = pool[Math.floor(rng() * pool.length)];
    s.orders.push({ id: s.nextOrderId++, name: names[Math.floor(rng() * names.length)], card: card.id,
      reward: Math.round(cardValue(card.id) * C.ORDERS.factor) + C.ORDERS.bonus, due: s.day + C.ORDERS.days });
  }
  // liefert das billigste eigene Exemplar der gesuchten Karte
  const orderStock = (cardId) => Object.keys(s.collection).filter((k) => parseKey(k).card.id === cardId).sort((a, b) => cardValue(a) - cardValue(b))[0];
  function fulfillOrder(orderId) {
    const o = s.orders.find((x) => x.id === orderId);
    if (!o) return fail('Diesen Auftrag gibt es nicht mehr.');
    const k = orderStock(o.card);
    if (!k) return fail('Die gesuchte Karte hast du nicht.');
    addCard(k, -1);
    s.orders = s.orders.filter((x) => x !== o);
    earn(o.reward);
    s.today.revenue = round2(s.today.revenue + o.reward);
    s.totals.revenue = round2(s.totals.revenue + o.reward);
    s.reputation = Math.min(100, s.reputation + 2);
    count('orders');
    addXp(15);
    return OK({ reward: o.reward });
  }

  // ---------- Albumseiten und Wochenziele ----------
  function checkPages() {
    for (const set of SETS) {
      const n = CARDS.filter((c) => c.set === set.id && s.seen.includes(c.id)).length;
      for (const page of C.PAGES) {
        const id = `${set.id}:${page.cards}`;
        if (n < page.cards || s.claimed.includes(id)) continue;
        s.claimed.push(id);
        earn(page.money);
        emit('page', { set, cards: page.cards, money: page.money });
      }
    }
  }
  function newWeekly() {
    const types = Object.keys(C.WEEKLY);
    const type = types[Math.floor(rng() * types.length)];
    s.weekly = { type, start: s.totals[type] || 0, until: s.day + 6 };
  }
  const weeklyProgress = () => (s.weekly ? Math.floor((s.totals[s.weekly.type] || 0) - s.weekly.start) : 0);
  function checkWeekly() {
    if (s.mission < MISSIONS.length) return; // erst nach dem Finale
    if (!s.weekly || s.day > s.weekly.until) return newWeekly();
    const def = C.WEEKLY[s.weekly.type];
    if (weeklyProgress() < def.target) return;
    earn(def.money);
    emit('weekly', { def });
    newWeekly();
  }

  // ---------- Selbst beim Turnier mitspielen ----------
  function championRound(ids, round) {
    s.duel = newDuel(0, ids, rng);
    s.duel.round = round;
    for (const f of s.duel.foe) f.hp = f.max = Math.round(f.max * (1 + 0.1 * (round - 1)));
  }
  function joinTournament(keys) {
    if (!s.tournament) return fail('Heute gibt es kein Turnier.');
    if (s.tournament.joined) return fail('Du hast heute schon mitgespielt.');
    if (s.duel) return fail('Es läuft schon ein Duell.');
    const ids = (keys || []).map((k) => (s.collection[k] ? parseKey(k).card.id : null));
    if (ids.length !== 3 || ids.includes(null) || new Set(ids).size !== 3) return fail('Wähl drei verschiedene Karten aus deiner Sammlung.');
    s.tournament.joined = true;
    championRound(ids, 1);
    return OK({ duel: s.duel });
  }
  function nextRound() {
    const d = s.duel;
    if (!d?.round || d.result !== 'win' || d.round >= C.CHAMPION.rounds) return fail('Keine weitere Runde.');
    championRound(d.mine.map((f) => f.id), d.round + 1);
    return OK({ duel: s.duel });
  }

  function setStyle(patch) {
    const next = { ...s.style, ...patch };
    next.name = String(next.name).trim().slice(0, 18);
    if (!next.name) return fail('Der Laden braucht einen Namen.');
    if (!C.WALLS[next.wall]) return fail('Diese Farbe gibt es nicht.');
    if (next.poster !== null && !s.seen.includes(next.poster)) return fail('Diese Karte kennst du noch nicht.');
    s.style = next;
    return OK();
  }

  // ---------- Missionen ----------
  function checkMission() {
    checkPages();
    checkWeekly();
    const mission = MISSIONS[s.mission];
    if (!mission || mission.value(s) < mission.target) return;
    s.mission++;
    earn(mission.money);
    emit('mission', { mission, done: s.mission === MISSIONS.length });
    addXp(mission.xp);
  }

  // ---------- Kasse ----------
  const frontCustomer = () => s.customers.find((c) => c.queue === 0 && c.state === 'queue' && !c.path.length);
  function startCheckout() {
    if (s.checkout) return OK({ checkout: s.checkout });
    const c = frontCustomer();
    if (!c) return fail('Niemand wartet an der Kasse.');
    const total = basketSum(c);
    const cash = rng() < 0.55;
    // Bargeld: nächster plausibler Schein-/Münzbetrag
    const notes = [1, 2, 5, 10, 20, 50, 100, 200, 500].filter((n) => n >= total);
    const given = cash ? (notes.length && rng() < 0.7 ? notes[0] : Math.ceil(total / 5) * 5 + 5) : total;
    s.checkout = { customerId: c.id, scanned: 0, total, items: c.basket.map((i) => ({ ...i })), method: cash ? 'cash' : 'card', given };
    return OK({ checkout: s.checkout });
  }
  function scanItem() {
    const co = s.checkout;
    if (!co || co.scanned >= co.items.length) return fail('Nichts zu scannen.');
    co.scanned++;
    return OK({ item: co.items[co.scanned - 1] });
  }
  // amount: Wechselgeld (bar) bzw. eingetippter Betrag (Karte)
  function finishCheckout(amount) {
    const co = s.checkout;
    if (!co) return fail('Keine Kasse offen.');
    if (co.scanned < co.items.length) return fail('Erst alle Artikel scannen.');
    const expected = co.method === 'cash' ? round2(co.given - co.total) : co.total;
    if (!Number.isFinite(amount) || amount < 0) return fail('Ungültiger Betrag.');
    const diff = round2(amount - expected);
    if (co.method === 'card' && Math.abs(diff) > 0.001) return fail('Der Betrag am Terminal stimmt nicht.');
    if (co.method === 'cash' && diff < -0.001) return fail('Zu wenig Wechselgeld! Der Kunde beschwert sich.');
    const c = s.customers.find((x) => x.id === co.customerId);
    completeSale(c, co.total, Math.max(0, diff), true);
    return OK({ total: co.total, over: Math.max(0, diff) });
  }
  function completeSale(c, total, overpaid = 0, byPlayer = false) {
    earn(total - overpaid);
    s.today.revenue = round2(s.today.revenue + total - overpaid);
    s.totals.revenue = round2(s.totals.revenue + total - overpaid);
    s.today.served++;
    s.totals.served++;
    s.today.items += c.basket.length;
    // abnehmender Zuwachs: die letzten Ruf-Punkte sind die schwersten
    s.reputation = Math.min(100, s.reputation + (byPlayer && !overpaid ? 0.6 : 0.45) * (1 - s.reputation / 100));
    c.basket = [];
    delete c.queue;
    s.checkout = null;
    addXp(Math.max(2, Math.round(total * 0.8)));
    c.thought = 'Danke, bis bald!';
    leave(c);
    advanceQueue();
    emit('sale', { total });
  }
  function spray(customerId) {
    const c = s.customers.find((x) => x.id === customerId);
    if (!c?.smelly) return fail('Hier riecht alles gut.');
    c.smelly = false;
    c.thought = 'Oh, Lavendel!';
    addXp(2);
    return OK();
  }

  // ---------- Zeit ----------
  function openShop() {
    if (s.phase !== 'prep') return fail('Der Laden ist schon offen.');
    s.phase = 'open';
    s.spawnIn = 3;
    emit('opened');
    return OK();
  }
  function closeShop() {
    if (s.phase !== 'open') return fail('Der Laden ist nicht offen.');
    s.phase = 'closing';
    for (const c of s.customers) if (c.state !== 'queue' && c.state !== 'leaving') {
      c.visits = 0;
      c.tableSeat = null;
      decide(c);
    }
    return OK();
  }

  function staffWork(dt) {
    s.staffTimer -= dt;
    if (s.staffTimer > 0) return;
    s.staffTimer = 6;
    if (s.staff.includes('cashier')) {
      const c = frontCustomer();
      if (c && !s.checkout) completeSale(c, basketSum(c));
    }
    if (s.staff.includes('curator')) {
      // legt das wertvollste Doppel in die Vitrine; ein Exemplar bleibt immer im Album
      const f = s.furniture.find((x) => x.type === 'case' && x.cards.length < C.FURNITURE.case.slots);
      const best = f && Object.keys(s.collection).filter((k) => s.collection[k] > 1).sort((a, b) => cardValue(b) - cardValue(a))[0];
      if (best) addToCase(f.id, best);
    }
    if (s.staff.includes('stocker')) {
      for (const f of s.furniture.filter((x) => x.type === 'shelf' && x.product)) {
        const room = shelfSpace(f, f.product) - f.count;
        if (room <= 0) continue;
        // erst Kartons am Eingang ins Lager räumen, dann nachfüllen
        if (!s.storage[f.product]) {
          const i = s.boxes.findIndex((b) => b.product === f.product);
          if (i >= 0) addStorage(f.product, s.boxes.splice(i, 1)[0].qty);
        }
        const n = Math.min(room, 4, s.storage[f.product] || 0);
        if (n) {
          f.count += n;
          addStorage(f.product, -n);
          break;
        }
      }
    }
  }

  function tickTournament() {
    const t = s.tournament;
    if (!t) return;
    if (t.state === 'planned' && s.minute >= C.TOURNAMENT.startMinute) {
      const seats = s.furniture.filter((f) => f.type === 'table').length * 2;
      const n = Math.min(seats * 3, 4 + Math.floor(s.reputation / 12));
      t.state = 'done';
      count('tournaments');
      t.players = n;
      const fees = n * C.TOURNAMENT.fee;
      earn(fees);
      s.today.revenue = round2(s.today.revenue + fees);
      s.totals.revenue = round2(s.totals.revenue + fees);
      s.reputation = Math.min(100, s.reputation + 6);
      addXp(n * 6);
      for (let i = 0; i < seats; i++) spawnCustomer(true);
      emit('tournament', { players: n, fees });
    }
  }

  // dt in Spielminuten
  function step(dt) {
    for (const d of [...s.pending]) {
      d.eta -= dt;
      if (d.eta <= 0) {
        s.pending.splice(s.pending.indexOf(d), 1);
        s.boxes.push({ id: s.nextId++, product: d.product, qty: d.qty });
        emit('delivery', { product: d.product });
      }
    }
    if (s.phase !== 'open' && s.phase !== 'closing') return;
    s.minute += dt;
    if (s.phase === 'open') {
      s.spawnIn -= dt;
      if (s.spawnIn <= 0) {
        if (s.customers.length < 8 + s.expansion * 4) spawnCustomer();
        s.spawnIn = spawnInterval();
      }
      tickTournament();
      if (s.minute >= C.CLOSE_MINUTE) closeShop();
    }
    staffWork(dt);
    runOpeners(dt);
    runFresheners();
    const speed = 0.9 * dt; // Felder
    for (const c of [...s.customers]) {
      if (c.path.length) {
        let left = speed;
        while (left > 0 && c.path.length) {
          const n = c.path[0];
          const dx = n.x - c.x, dz = n.z - c.z, dist = Math.hypot(dx, dz);
          if (dist <= left) { c.x = n.x; c.z = n.z; c.path.shift(); left -= dist; }
          else { c.x += (dx / dist) * left; c.z += (dz / dist) * left; left = 0; }
        }
        continue;
      }
      if (c.state === 'leaving') s.customers.splice(s.customers.indexOf(c), 1);
      else if (c.state === 'toShelf') { c.state = 'browsing'; c.timer = 4 + rng() * 6; }
      else if (c.state === 'browsing') { c.timer -= dt; if (c.timer <= 0) shop(c); }
      else if (c.state === 'toTable') {
        c.state = 'playing';
        c.timer = 40 + rng() * 40;
      } else if (c.state === 'playing') {
        if (s.duel && !s.duel.result && s.duel.customerId === c.id) continue;
        c.timer -= dt;
        if (c.timer <= 0) {
          const fee = 3;
          earn(fee);
          s.today.revenue = round2(s.today.revenue + fee);
          s.totals.revenue = round2(s.totals.revenue + fee);
          addXp(3);
          c.tableSeat = null;
          c.played = true;
          c.thought = 'Tolle Partie!';
          decide(c);
        }
      } else if (c.state === 'queue') {
        if (s.checkout?.customerId === c.id) continue;
        c.timer += dt;
        if (c.timer > c.patience) {
          returnBasket(c);
          delete c.queue;
          s.today.lost++;
          s.reputation = Math.max(0, s.reputation - 3);
          leave(c, 'Das dauert mir zu lange!');
          advanceQueue();
        }
      }
    }
    if (s.phase === 'closing' && !s.customers.length) endDay();
  }
  function tick(seconds) {
    checkMission();
    if (s.phase === 'summary') return;
    let dt = Math.min(Math.max(seconds, 0), 1) * C.MINUTES_PER_SECOND;
    while (dt > 0) {
      step(Math.min(dt, 0.25));
      dt -= 0.25;
    }
  }

  function endDay() {
    const rent = C.EXPANSIONS[s.expansion].rent;
    const wages = s.staff.reduce((a, r) => a + C.STAFF[r].wage, 0);
    const power = s.furniture.length + s.furniture.filter((f) => f.type === 'opener').length * C.OPENER.power;
    const bills = rent + wages + power;
    s.money = round2(s.money - bills); // Rechnungen dürfen ins Minus führen
    s.phase = 'summary';
    s.checkout = null;
    s.duel = null;
    const summary = { day: s.day, ...s.today, rent, wages, power, bills, profit: round2(s.today.revenue - s.today.goods - bills) };
    s.history = [...s.history.slice(-29), summary];
    emit('dayEnd', { summary });
  }

  function nextDay() {
    if (s.phase !== 'summary') return fail('Der Tag läuft noch.');
    s.day++;
    s.minute = C.OPEN_MINUTE;
    s.phase = 'prep';
    s.today = emptyDay();
    s.tournament = null;
    for (const id of [...C.PRODUCTS.map((p) => p.id), ...CARDS.map((c) => c.id)]) {
      const prev = s.market[id] ?? 1;
      const swing = cardById.has(id) ? 0.14 : 0.05;
      const next = prev + (rng() - 0.5) * swing + (1 - prev) * 0.15;
      s.market[id] = Math.round(Math.min(1.5, Math.max(0.65, next)) * 1000) / 1000;
    }
    s.trend = ELEMENTS[Math.floor(rng() * ELEMENTS.length)].id;
    s.orders = s.orders.filter((o) => o.due >= s.day);
    if (s.level >= C.ORDERS.level && s.orders.length < C.ORDERS.max) addOrder();
    const ready = s.grading.filter((g) => g.readyDay <= s.day);
    s.grading = s.grading.filter((g) => g.readyDay > s.day);
    const graded = ready.map((g) => {
      const r = rng();
      const grade = r < 0.04 ? 10 : r < 0.18 ? 9 : r < 0.45 ? 8 : r < 0.68 ? 7 : 1 + Math.floor(rng() * 6);
      const k = `${g.key}#${grade}`;
      addCard(k);
      return { key: k, grade };
    });
    // Rettungsanker gegen Sackgassen: kein Geld, keine Ware, keine verkäuflichen Karten
    let relief = 0;
    const hasGoods = s.holding || s.boxes.length || s.pending.length || Object.keys(s.storage).length ||
      s.furniture.some((f) => f.count > 0 || f.cards?.length || f.packs?.length);
    if (!hasGoods && !Object.keys(s.collection).length && s.money < orderCost('pack1')) {
      relief = round2(Math.max(C.RELIEF_MONEY, orderCost('pack1')) - Math.min(0, s.money));
      earn(relief);
    }
    emit('dayStart', { graded, relief });
    return OK({ graded, relief });
  }

  return {
    state: s,
    on: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    tick, openShop, closeShop, nextDay,
    marketPrice, cardValue, buyChance, orderCost, unlocksAt,
    shelfSpace: (id) => Math.floor(C.FURNITURE.shelf.capacity / productById.get(id).size),
    order, buyLicense, takeBox, storeHeld, takeFromStorage, stockShelf, unstockShelf, setPrice,
    openPack, expandWarehouse, storageUsed, capacity, refillFreshener, trade, fulfillOrder, orderStock, weeklyProgress, joinTournament, nextRound, setStyle, startDuel, playDuel, endDuel, duelPartner, checkMission, loadOpener, unloadOpener, sellToDealer, sellDuplicates, addToCase, setCasePrice, removeFromCase, gradeCard,
    canPlace: (piece, ignoreId) => canPlace(s, piece, ignoreId),
    placeFurniture, moveFurniture, sellFurniture, expand, hire, fire, planTournament,
    frontCustomer, startCheckout, scanItem, finishCheckout, spray,
  };
}
