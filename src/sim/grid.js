// Raster-Geometrie: Stellflächen, Platzierungsregeln, Wegfindung (BFS).
import { FURNITURE, EXPANSIONS, DOOR, COUNTER, CASHIER_SPOT, QUEUE, DELIVERY_SPOT, WAREHOUSE_DOOR } from './constants.js';

const key = (x, z) => x + ',' + z;
// rot: 0 Front +z, 1 Front +x, 2 Front -z, 3 Front -x
export const DIRS = [{ x: 0, z: 1 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }];

export function cellsOf(f) {
  const def = FURNITURE[f.type];
  const [w, d] = f.rot % 2 ? [def.d, def.w] : [def.w, def.d];
  const cells = [];
  for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < d; dz++) cells.push({ x: f.x + dx, z: f.z + dz });
  return cells;
}

// Felder, auf denen Kunden vor (Tisch: beidseits neben) dem Möbel stehen
export function spotsOf(f) {
  const cells = cellsOf(f);
  const dirs = f.type === 'table' ? [DIRS[(f.rot + 1) % 4], DIRS[(f.rot + 3) % 4]] : [DIRS[f.rot]];
  const own = new Set(cells.map((c) => key(c.x, c.z)));
  return dirs.flatMap((d) => {
    const side = cells.map((c) => ({ x: c.x + d.x, z: c.z + d.z })).filter((c) => !own.has(key(c.x, c.z)));
    return f.type === 'table' ? side.slice(0, 1) : side;
  });
}

export function blockedSet(furniture) {
  const s = new Set(COUNTER.map((c) => key(c.x, c.z)));
  for (const f of furniture) if (FURNITURE[f.type]) for (const c of cellsOf(f)) s.add(key(c.x, c.z));
  return s;
}

const inside = (c, size) => c.x >= 0 && c.z >= 0 && c.x < size.w && c.z < size.d;

export function findPath(state, from, to) {
  const size = EXPANSIONS[state.expansion];
  const blocked = blockedSet(state.furniture);
  const start = { x: Math.round(from.x), z: Math.round(from.z) };
  const prev = new Map([[key(start.x, start.z), null]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    if (c.x === to.x && c.z === to.z) {
      const path = [];
      for (let n = c; n; n = prev.get(key(n.x, n.z))) path.unshift(n);
      return path.slice(1);
    }
    for (const d of DIRS) {
      const n = { x: c.x + d.x, z: c.z + d.z };
      const k = key(n.x, n.z);
      if (prev.has(k) || !inside(n, size) || blocked.has(k)) continue;
      prev.set(k, c);
      queue.push(n);
    }
  }
  return null;
}

export function canPlace(state, piece, ignoreId = null) {
  const def = FURNITURE[piece.type];
  if (!def || ![0, 1, 2, 3].includes(piece.rot) || !Number.isInteger(piece.x) || !Number.isInteger(piece.z)) return false;
  const size = EXPANSIONS[state.expansion];
  const others = state.furniture.filter((f) => f.id !== ignoreId);
  const blocked = blockedSet(others);
  const reserved = new Set([DOOR, CASHIER_SPOT, DELIVERY_SPOT, WAREHOUSE_DOOR, { x: DOOR.x, z: 1 }, ...QUEUE].map((c) => key(c.x, c.z)));
  for (const c of cellsOf(piece)) {
    if (!inside(c, size) || blocked.has(key(c.x, c.z)) || reserved.has(key(c.x, c.z))) return false;
  }
  const next = { ...state, furniture: [...others, piece] };
  const nowBlocked = blockedSet(next.furniture);
  // Jede Front und die Kasse müssen von der Tür aus erreichbar bleiben
  const targets = [QUEUE[0], CASHIER_SPOT, DELIVERY_SPOT];
  for (const f of next.furniture) {
    if (FURNITURE[f.type].appeal) continue;
    const spots = spotsOf(f);
    if (spots.some((s) => !inside(s, size) || nowBlocked.has(key(s.x, s.z)))) return false;
    targets.push(...spots);
  }
  return targets.every((t) => findPath(next, DOOR, t) !== null);
}
