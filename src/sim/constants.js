// Balancing-Zahlen. Begründung: docs/design.md
export const START_MONEY = 250;
export const OPEN_MINUTE = 9 * 60;
export const CLOSE_MINUTE = 19 * 60;
export const MINUTES_PER_SECOND = 1.5; // Spielminuten je echte Sekunde
export const DELIVERY_FEE = 3;
export const DELIVERY_MINUTES = 20;
export const MAX_PRICE = 9999;
export const MAX_FLOOR_BOXES = 12;
export const RELIEF_MONEY = 40;
export const TREND_MULT = 1.6;
export const ORDERS = { level: 2, max: 2, days: 3, factor: 2.5, bonus: 10 };
export const REGULARS = ['Frau Wendt', 'Onkel Bodo', 'Mira', 'Herr Aydin', 'Tante Ruth', 'Jonas'];
// Albumseiten: so viele entdeckte Karten einer Edition, Belohnung einmalig, dazu dauerhaft Anziehung
export const PAGES = [{ cards: 12, money: 60 }, { cards: 24, money: 150 }, { cards: 36, money: 500 }];
export const PAGE_APPEAL = 5;
export const GOD_PACK_CHANCE = 1 / 400;
export const CHAMPION = { rounds: 3, money: 100, xp: 80 };
export const WALLS = { weiss: ['Altweiß', '#e9e7e2'], salbei: ['Salbei', '#9aaa97'], blau: ['Taubenblau', '#6d8299'], anthrazit: ['Anthrazit', '#4a4d52'], terracotta: ['Terrakotta', '#a8705a'] };
export const WEEKLY = {
  served: { name: 'Kundschaft bedienen', target: 60, money: 250 },
  revenue: { name: 'Umsatz machen (€)', target: 1500, money: 300 },
  packsOpened: { name: 'Booster öffnen', target: 30, money: 200 },
  duelsWon: { name: 'Duelle gewinnen', target: 5, money: 250 },
};
// Lager: Plätze (Ware belegt ihre Größe) je Ausbaustufe
export const WAREHOUSE = [
  { capacity: 150, cost: 0, level: 1 },
  { capacity: 400, cost: 400, level: 4 },
  { capacity: 900, cost: 1500, level: 9 },
];
export const WAREHOUSE_DOOR = { x: 0, z: 2 };
export const FRESHENER = { charges: 20, refill: 12, radius: 6 };
export const DUEL = { level: 3, win: 8, xp: 25, lossXp: 5 };
export const TRADE_CHANCE = 0.3;

// cost = Einkauf je Stück, market = Richtpreis, carton = Stück je Bestellung, size = Platzbedarf im Regal
export const PRODUCTS = [
  { id: 'pack1', kind: 'pack', set: 0, cost: 2.5, market: 4, carton: 12, size: 1, level: 1, license: 0, popularity: 10 },
  { id: 'sleeves', name: 'Kartenhüllen', kind: 'goods', cost: 1.2, market: 2.5, carton: 10, size: 1, level: 1, license: 0, popularity: 4 },
  { id: 'box1', kind: 'box', set: 0, packs: 8, cost: 18, market: 29, carton: 4, size: 3, level: 3, license: 60, popularity: 3 },
  { id: 'deckbox', name: 'Deckbox', kind: 'goods', cost: 3, market: 6, carton: 8, size: 2, level: 2, license: 50, popularity: 3 },
  { id: 'pack2', kind: 'pack', set: 1, cost: 3.8, market: 6, carton: 12, size: 1, level: 4, license: 150, popularity: 9 },
  { id: 'binder', name: 'Sammelordner', kind: 'goods', cost: 6, market: 12, carton: 6, size: 2, level: 5, license: 120, popularity: 3 },
  { id: 'box2', kind: 'box', set: 1, packs: 8, cost: 27, market: 43, carton: 4, size: 3, level: 6, license: 250, popularity: 3 },
  { id: 'plush', name: 'Plüschfigur', kind: 'goods', cost: 9, market: 19, carton: 6, size: 4, level: 7, license: 250, popularity: 3 },
  { id: 'playmat', name: 'Spielmatte', kind: 'goods', cost: 8, market: 16, carton: 6, size: 3, level: 7, license: 200, popularity: 2 },
  { id: 'pack3', kind: 'pack', set: 2, cost: 5.6, market: 9, carton: 12, size: 1, level: 8, license: 600, popularity: 8 },
  { id: 'box3', kind: 'box', set: 2, packs: 8, cost: 40, market: 65, carton: 4, size: 3, level: 10, license: 800, popularity: 3 },
];

// w/d = Grundfläche in Feldern bei Drehung 0 (Front zeigt nach +z)
export const FURNITURE = {
  shelf: { name: 'Warenregal', cost: 60, w: 2, d: 1, level: 1, capacity: 24 },
  case: { name: 'Kartenvitrine', cost: 90, w: 2, d: 1, level: 2, slots: 8 },
  table: { name: 'Spieltisch', cost: 120, w: 2, d: 2, level: 3 },
  plant: { name: 'Zimmerpflanze', cost: 30, w: 1, d: 1, level: 1, appeal: 2 },
  poster: { name: 'Monster-Aufsteller', cost: 70, w: 1, d: 1, level: 2, appeal: 4 },
  arcade: { name: 'Spielautomat', cost: 350, w: 1, d: 1, level: 6, appeal: 10 },
  opener: { name: 'Öffnungsautomat', cost: 450, w: 1, d: 1, level: 6 },
  freshener: { name: 'Duftautomat', cost: 180, w: 1, d: 1, level: 5 },
  statue: { name: 'Monster-Statue', cost: 900, w: 1, d: 1, level: 9, appeal: 20 },
};

export const EXPANSIONS = [
  { w: 10, d: 9, cost: 0, level: 1, rent: 8 },
  { w: 13, d: 9, cost: 500, level: 4, rent: 18 },
  { w: 13, d: 13, cost: 1400, level: 7, rent: 32 },
  { w: 17, d: 13, cost: 3500, level: 10, rent: 55 },
];

export const DOOR = { x: 3, z: 0 };
export const COUNTER = [{ x: 7, z: 1 }, { x: 7, z: 2 }, { x: 7, z: 3 }];
export const CASHIER_SPOT = { x: 8, z: 2 };
export const QUEUE = [{ x: 6, z: 2 }, { x: 6, z: 3 }, { x: 6, z: 4 }, { x: 6, z: 5 }, { x: 5, z: 5 }];
export const DELIVERY_SPOT = { x: 1, z: 1 };

export const STAFF = {
  cashier: { name: 'Kassenkraft', hire: 150, wage: 35, level: 5 },
  curator: { name: 'Vitrinenpflege', hire: 200, wage: 30, level: 8 },
  stocker: { name: 'Einräumhilfe', hire: 120, wage: 28, level: 4 },
};

export const TOURNAMENT = { level: 5, fee: 8, minTables: 1, prizePacks: 4, startMinute: 16 * 60 };
export const GRADING = { level: 3, fee: 8 };

export const SLOT_ODDS = [
  { common: 1 }, { common: 1 }, { common: 1 },
  { common: 0.75, uncommon: 0.25 },
  { uncommon: 1 },
  { rare: 0.9, epic: 0.08, legendary: 0.018, secret: 0.002 },
];
// Sonderdrucke: Kennzeichen im Kartenschlüssel, Chance je Karte, Wertfaktor
export const VARIANTS = {
  holo: { name: 'Holo', mark: '*', chance: 0.05, mult: 3 },
  gold: { name: 'Gold', mark: '+', chance: 0.01, mult: 8 },
  rgb: { name: 'RGB-Prisma', mark: '~', chance: 0.002, mult: 25 },
};
export const OPENER = { capacity: 24, minutes: 10, power: 3 };
export const PACK_EV_SHARE = 0.8; // mittlerer Kartenwert eines Boosters relativ zum Richtpreis
export const DEALER_SHARE = 0.4;

export const xpForLevel = (level) => Math.round(150 * Math.pow(level - 1, 2)); // Gesamt-XP ab Level 1
export const MAX_LEVEL = 20;
