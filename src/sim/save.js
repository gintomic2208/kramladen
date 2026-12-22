// Speichern/Laden. Beschädigte Stände werden erkannt; die vorherige Fassung dient als Sicherung.
import { newState, productById, parseKey } from './game.js';
import { FURNITURE, EXPANSIONS, MAX_LEVEL, WALLS, WEEKLY } from './constants.js';
import { cardById } from '../data/cards.js';

export const SAVE_KEY = 'kartenladen.save';
export const BACKUP_KEY = 'kartenladen.backup';
export const SETTINGS_KEY = 'kartenladen.settings';

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const num = (v, min = -Infinity, max = Infinity) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);

export function serialize(state) {
  const data = JSON.stringify(state);
  return JSON.stringify({ sum: hash(data), data });
}

function validate(s) {
  const base = newState();
  if (!obj(s) || s.version !== 1) return false;
  for (const [k, v] of Object.entries(base)) {
    if (!(k in s)) return false;
    if (Array.isArray(v) !== Array.isArray(s[k])) return false;
    if (typeof v === 'number' && !num(s[k])) return false;
    if (obj(v) && !obj(s[k])) return false;
  }
  if (!num(s.day, 1) || !num(s.level, 1, MAX_LEVEL) || !num(s.expansion, 0, EXPANSIONS.length - 1)) return false;
  if (!['prep', 'open', 'closing', 'summary'].includes(s.phase)) return false;
  const goods = (g) => productById.has(g?.product) && num(g.qty, 1);
  if (!s.boxes.every(goods) || !s.pending.every(goods) || (s.holding && !goods(s.holding))) return false;
  if (!Object.entries(s.storage).every(([k, v]) => productById.has(k) && num(v, 0))) return false;
  if (!Object.entries(s.collection).every(([k, v]) => parseKey(k) && num(v, 1))) return false;
  if (!s.seen.every((id) => cardById.has(id))) return false;
  if (!Object.values(s.prices).every((v) => num(v, 0.01))) return false;
  const item = (i) => obj(i) && num(i.price, 0) && (i.card ? !!parseKey(i.card) : productById.has(i.product));
  if (!s.customers.every((c) => obj(c) && num(c.x) && num(c.z) && num(c.budget, 0) && Array.isArray(c.path) &&
    Array.isArray(c.basket) && c.basket.every(item))) return false;
  if (s.checkout && !s.customers.some((c) => c.id === s.checkout.customerId)) return false;
  if (!num(s.warehouse, 0, 2) || !num(s.mission, 0)) return false;
  if (s.duel && !(Array.isArray(s.duel.mine) && Array.isArray(s.duel.foe) && [...s.duel.mine, ...s.duel.foe].every((f) => cardById.has(f?.id) && num(f.hp, 0)))) return false;
  if (!Array.isArray(s.claimed) || !num(s.trophies, 0) || !num(s.nextOrderId, 1)) return false;
  if (!Array.isArray(s.orders) || !s.orders.every((o) => cardById.has(o?.card) && num(o.reward, 0) && num(o.due, 0) && typeof o.name === 'string')) return false;
  if (typeof s.style?.name !== 'string' || !WALLS[s.style.wall] || (s.style.poster !== null && !cardById.has(s.style.poster))) return false;
  if (s.weekly !== null && !(WEEKLY[s.weekly?.type] && num(s.weekly.start, 0) && num(s.weekly.until, 0))) return false;
  if (!s.seenVariants.every((k) => parseKey(k)?.variant)) return false;
  return s.furniture.every((f) => obj(f) && FURNITURE[f.type] && num(f.x, 0) && num(f.z, 0) && num(f.rot, 0, 3) &&
    (f.type !== 'shelf' || (num(f.count, 0) && (f.product === null || productById.has(f.product)))) &&
    (f.type !== 'opener' || (num(f.timer, 0) && Array.isArray(f.packs) && f.packs.every((id) => productById.has(id)))) &&
    (f.type !== 'freshener' || num(f.charges, 0)) &&
    (f.type !== 'case' || (Array.isArray(f.cards) && f.cards.every((c) => parseKey(c.key) && num(c.price, 0.01)))));
}

export function deserialize(text) {
  try {
    const { sum, data } = JSON.parse(text);
    if (typeof data !== 'string' || hash(data) !== sum) return null;
    const stored = JSON.parse(data);
    // ältere Stände: später hinzugekommene Felder ergänzen
    const state = stored?.version === 1 && 'day' in stored ? { seenVariants: [], warehouse: 0, mission: 0, duel: null, trend: null, orders: [], nextOrderId: 1, claimed: [], trophies: 0, weekly: null, style: { name: 'Kramladen', wall: 'weiss', poster: null }, ...stored } : stored;
    return validate(state) ? state : null;
  } catch {
    return null;
  }
}

// Kunden und offene Kasse werden mitgespeichert, damit keine Ware verschwindet
export function save(storage, state) {
  try {
    const old = storage.getItem(SAVE_KEY);
    if (old && deserialize(old)) storage.setItem(BACKUP_KEY, old);
    storage.setItem(SAVE_KEY, serialize(state));
    return true;
  } catch {
    return false;
  }
}

// -> { state|null, status: 'ok'|'none'|'restored'|'corrupt' }
export function load(storage) {
  let main, backup;
  try {
    main = storage.getItem(SAVE_KEY);
    backup = storage.getItem(BACKUP_KEY);
  } catch {
    return { state: null, status: 'none' };
  }
  const fromMain = main && deserialize(main);
  if (fromMain) return { state: fromMain, status: 'ok' };
  const fromBackup = backup && deserialize(backup);
  if (fromBackup) return { state: fromBackup, status: 'restored' };
  return { state: null, status: main || backup ? 'corrupt' : 'none' };
}
