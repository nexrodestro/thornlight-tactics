// engine-grid.js — movement ranges, paths, sight lines and attack geometry.
// Dijkstra over terrain costs for movement; Manhattan rings for weapon range.

import { MAP_W, MAP_H, terrainAt, terrainInfo } from "./data-maps.js";

export const key = (x, y) => x + "," + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Tiles a unit can end its move on, with the cheapest path to each.
// Allies may be passed through; foes block; water and rock block everyone.
export function reachableTiles(mission, units, unit) {
  const best = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
  best.set(key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] });
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const info = terrainInfo(mission, nx, ny);
      if (info.blocksMove) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + info.cost;
      if (cost > unit.move) continue;
      const prev = best.get(key(nx, ny));
      if (prev && prev.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(key(nx, ny), node);
      queue.push(node);
    }
  }
  // Cannot end on an occupied tile (except staying put).
  for (const [k, node] of [...best]) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

// Weapon range from a tile, hill bonus included. Returns a Set of "x,y".
export function attackTiles(mission, unit, fromX = unit.x, fromY = unit.y) {
  const hillBonus = terrainAt(mission, fromX, fromY) === "H" && unit.range > 1 ? 1 : 0;
  const maxR = unit.range + hillBonus;
  const tiles = new Set();
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const d = manhattan(fromX, fromY, x, y);
      if (d >= unit.minRange && d <= maxR && hasSight(mission, fromX, fromY, x, y)) {
        tiles.add(key(x, y));
      }
    }
  }
  return tiles;
}

export function canAttackFrom(mission, unit, fromX, fromY, target) {
  return attackTiles(mission, unit, fromX, fromY).has(key(target.x, target.y));
}

// Bresenham sight line; only rock blocks it.
export function hasSight(mission, ax, ay, bx, by) {
  let x = ax, y = ay;
  const dx = Math.abs(bx - ax), dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx - dy, guard = 0;
  while (!(x === bx && y === by) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === bx && y === by) break;
    if (terrainInfo(mission, x, y).blocksSight) return false;
  }
  return true;
}

// Every tile an ability of the given kind would touch, aimed at (tx, ty).
export function abilityTiles(mission, units, unit, ability, tx, ty) {
  const tiles = [];
  if (ability.kind === "aoe") {
    for (let y = ty - ability.radius; y <= ty + ability.radius; y++) {
      for (let x = tx - ability.radius; x <= tx + ability.radius; x++) {
        if (inBounds(x, y)) tiles.push({ x, y });
      }
    }
  } else if (ability.kind === "pierce") {
    const dx = Math.sign(tx - unit.x), dy = Math.sign(ty - unit.y);
    if (dx === 0 || dy === 0) {
      for (let i = 1; i <= ability.range; i++) {
        const x = unit.x + dx * i, y = unit.y + dy * i;
        if (!inBounds(x, y) || terrainInfo(mission, x, y).blocksSight) break;
        tiles.push({ x, y });
      }
    }
  } else if (ability.kind === "cleave" || ability.kind === "ward") {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (inBounds(unit.x + dx, unit.y + dy)) tiles.push({ x: unit.x + dx, y: unit.y + dy });
    }
  } else {
    tiles.push({ x: tx, y: ty });
  }
  return tiles;
}

export function abilityTargets(mission, units, unit, ability, tx, ty) {
  const tiles = new Set(abilityTiles(mission, units, unit, ability, tx, ty).map((t) => key(t.x, t.y)));
  return units.filter((u) => u.alive && tiles.has(key(u.x, u.y)) &&
    (ability.kind === "heal" ? u.side === unit.side : u.side !== unit.side));
}

// Initiative: fastest first; heroes win ties so the player opens each round.
export function initiativeOrder(units) {
  return units.filter((u) => u.alive)
    .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === "hero" ? -1 : 1))
    .map((u) => u.id);
}

export function adjacentAllies(units, unit) {
  return units.filter((u) => u.alive && u.side === unit.side && u.id !== unit.id &&
    manhattan(u.x, u.y, unit.x, unit.y) === 1);
}

// Flanking: attacker plus at least one other ally beside the defender.
export function isFlanked(units, attacker, defender) {
  return units.some((u) => u.alive && u.side === attacker.side && u.id !== attacker.id &&
    manhattan(u.x, u.y, defender.x, defender.y) === 1);
}
