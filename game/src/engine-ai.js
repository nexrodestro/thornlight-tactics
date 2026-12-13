// engine-ai.js — enemy brains and telegraphed intent.
// Every foe announces what it means to do (target + verb) before it acts,
// so the player plans against readable threats, never ambush maths.

import { attackTiles, canAttackFrom, key, manhattan, reachableTiles } from "./engine-grid.js";
import { forecast } from "./engine-combat.js";
import { classDef } from "./data-classes.js";

function livingHeroes(units) { return units.filter((u) => u.alive && u.side === "hero"); }
function livingFoes(units) { return units.filter((u) => u.alive && u.side === "foe"); }

// Who a foe wants: the hero it can hurt most, preferring the wounded.
export function preferredTarget(mission, units, foe) {
  let best = null, bestScore = -Infinity;
  for (const hero of livingHeroes(units)) {
    const fc = forecast(mission, units, foe, hero);
    const reach = manhattan(foe.x, foe.y, hero.x, hero.y) <= foe.move + foe.range ? 6 : 0;
    const score = fc.damage * (fc.hitChance / 100) + reach
      + (hero.hp <= fc.damage ? 14 : 0) + (1 - hero.hp / hero.maxHp) * 5
      - manhattan(foe.x, foe.y, hero.x, hero.y) * 0.4;
    if (score > bestScore) { bestScore = score; best = hero; }
  }
  return best;
}

export function telegraphIntent(mission, units, foe) {
  if (!foe.alive) { foe.intent = ""; return ""; }
  const def = classDef(foe);
  if (def.healsAllies) {
    const wounded = livingFoes(units).filter((u) => u.id !== foe.id && u.hp < u.maxHp * 0.65)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) { foe.intent = "mend " + wounded.name.replace("Bramble ", "").replace("Cinder ", ""); return foe.intent; }
  }
  const target = preferredTarget(mission, units, foe);
  if (!target) { foe.intent = ""; return ""; }
  const verb = foe.range > 1 ? "shoot" : "strike";
  foe.intent = verb + " " + target.name;
  return foe.intent;
}

export function refreshAllIntents(mission, units) {
  for (const foe of livingFoes(units)) telegraphIntent(mission, units, foe);
}

// Plan one foe activation: optional move, then attack / mend / wait.
// Shamans mend the most wounded ally in reach before they hex heroes.
// Ranged foes keep their distance; melee foes take flanking tiles when offered.
export function planEnemyActivation(mission, units, foe) {
  const def = classDef(foe);
  const reach = reachableTiles(mission, units, foe);
  const spots = [...reach.values()];

  if (def.healsAllies) {
    const wounded = livingFoes(units)
      .filter((u) => u.id !== foe.id && u.hp < u.maxHp * 0.7)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) {
      const spot = spots.find((s) => manhattan(s.x, s.y, wounded.x, wounded.y) <= 3);
      if (spot) return { moveTo: spot, action: { kind: "mend", target: wounded } };
    }
  }

  let best = null;
  for (const hero of livingHeroes(units)) {
    for (const spot of spots) {
      if (!canAttackFrom(mission, foe, spot.x, spot.y, hero)) continue;
      const fc = forecast(mission, units, foe, hero, spot.x, spot.y);
      let score = fc.damage * (fc.hitChance / 100);
      if (fc.lethal) score += 16;
      if (fc.flank) score += 3;
      if (fc.counter) score -= fc.counterDamage * 0.7;
      if (foe.range > 1) score += Math.min(4, manhattan(spot.x, spot.y, hero.x, hero.y));
      score -= spot.cost * 0.15;
      if (!best || score > best.score) best = { score, moveTo: spot, target: hero };
    }
  }
  if (best) return { moveTo: best.moveTo, action: { kind: "attack", target: best.target } };

  // Nobody in reach: advance toward the preferred target, ending as close as possible.
  const target = preferredTarget(mission, units, foe);
  if (!target) return { moveTo: null, action: { kind: "wait" } };
  const spot = spots.sort((a, b) =>
    manhattan(a.x, a.y, target.x, target.y) - manhattan(b.x, b.y, target.x, target.y))[0];
  return { moveTo: spot && (spot.x !== foe.x || spot.y !== foe.y) ? spot : null,
    action: { kind: "advance", target } };
}

// Danger zone: every tile any foe could strike next activation.
// Shown while the player holds the danger toggle (D) or hovers a foe.
export function dangerTiles(mission, units) {
  const danger = new Set();
  for (const foe of livingFoes(units)) {
    for (const spot of reachableTiles(mission, units, foe).values()) {
      for (const tile of attackTiles(mission, foe, spot.x, spot.y)) danger.add(tile);
    }
  }
  return danger;
}

export { key };
