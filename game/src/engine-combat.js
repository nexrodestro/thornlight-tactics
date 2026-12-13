// engine-combat.js — damage forecasts, hit/crit rolls, status effects.
// The forecast the player sees is exactly the maths the strike resolves with,
// so a miss always has a readable reason: forest dodge, rock sight, range.

import { terrainAt, terrainInfo } from "./data-maps.js";
import { canAttackFrom, isFlanked, manhattan } from "./engine-grid.js";
import { STATUS_INFO, classDef } from "./data-classes.js";

export function mulberry32(seed) {
  let s = seed >>> 0 || 1;
  return function nextRandom() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Full forecast for attacker striking defender from (fromX, fromY).
export function forecast(mission, units, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const ground = terrainInfo(mission, defender.x, defender.y);
  const hillAtk = terrainAt(mission, fromX, fromY) === "H" ? 1 : 0;
  const flank = isFlanked(units, attacker, defender);
  const flankBonus = flank ? (attacker.cls === "rogue" ? 4 : 2) : 0;
  const raw = attacker.atk + hillAtk + flankBonus - defender.def - ground.defBonus;
  const damage = Math.max(1, raw);
  const hitChance = Math.max(35, Math.min(100, 92 - ground.dodge - (defender.cls === "wraith" ? 8 : 0)));
  const critChance = 10 + (attacker.cls === "rogue" ? 15 : 0) + (classDef(attacker).critBonus || 0);
  const inRange = canAttackFrom(mission, attacker, fromX, fromY, defender);
  const counter = defender.alive && damage < defender.hp + defender.status.shield &&
    canAttackFrom(mission, defender, defender.x, defender.y, { x: fromX, y: fromY });
  const counterDamage = counter
    ? Math.max(1, Math.floor((defender.atk - attacker.def - terrainInfo(mission, fromX, fromY).defBonus) / 2))
    : 0;
  const reasons = [];
  if (ground.defBonus) reasons.push(ground.name + " +" + ground.defBonus + " DEF");
  if (ground.dodge) reasons.push(ground.name + " -" + ground.dodge + "% hit");
  if (hillAtk) reasons.push("Hill +1 ATK");
  if (flank) reasons.push("Flanking +" + flankBonus + " DMG");
  if (!inRange) reasons.push("Out of range from here — move closer");
  return { damage, hitChance, critChance, flank, inRange, counter, counterDamage, reasons,
    lethal: damage >= defender.hp + defender.status.shield };
}

export function applyDamage(target, amount) {
  let left = amount;
  if (target.status.shield > 0) {
    const absorbed = Math.min(target.status.shield, left);
    target.status.shield -= absorbed;
    left -= absorbed;
  }
  target.hp -= left;
  if (target.hp <= 0) { target.hp = 0; target.alive = false; }
  return left;
}

// Resolve one strike. Returns an event list the UI turns into log lines,
// floating numbers and sounds. rng is injected so battles are reproducible.
export function resolveStrike(mission, units, attacker, defender, rng, bonusDamage = 0) {
  const fc = forecast(mission, units, attacker, defender);
  const events = [];
  const roll = Math.floor(rng() * 100);
  if (roll >= fc.hitChance) {
    events.push({ type: "miss", unit: defender, text: "MISS",
      log: attacker.name + " misses " + defender.name + " (" + fc.hitChance + "% to hit" +
        (fc.reasons.length ? "; " + fc.reasons.join(", ") : "") + ")." });
    return events;
  }
  const crit = Math.floor(rng() * 100) < fc.critChance;
  const dmg = Math.round((fc.damage + bonusDamage) * (crit ? 1.5 : 1));
  const dealt = applyDamage(defender, dmg);
  events.push({ type: crit ? "crit" : "hit", unit: defender, amount: dealt,
    text: (crit ? "CRIT " : "") + "-" + dealt,
    log: attacker.name + (crit ? " crits " : " hits ") + defender.name + " for " + dealt +
      (fc.flank ? " (flanking!)" : "") + "." });
  const def = classDef(attacker);
  if (defender.alive && def.poisonOnHit) {
    defender.status.poison = Math.max(defender.status.poison, 2);
    events.push({ type: "status", unit: defender, text: "POISON",
      log: defender.name + " is Poisoned (2/turn)." });
  }
  if (!defender.alive) {
    events.push({ type: "death", unit: defender, text: "FALLEN",
      log: defender.name + " falls!" });
    return events;
  }
  if (fc.counter) {
    const back = applyDamage(attacker, fc.counterDamage);
    events.push({ type: "counter", unit: attacker, amount: back, text: "-" + back,
      log: defender.name + " counters for " + back + "." });
    if (!attacker.alive) events.push({ type: "death", unit: attacker, text: "FALLEN",
      log: attacker.name + " falls to the counter!" });
  }
  return events;
}

// Start-of-activation ticks: shrine healing, burn/poison damage, stun skip.
export function tickStatuses(mission, unit) {
  const events = [];
  if (terrainAt(mission, unit.x, unit.y) === "S" && unit.hp < unit.maxHp) {
    const healed = Math.min(4, unit.maxHp - unit.hp);
    unit.hp += healed;
    events.push({ type: "heal", unit, amount: healed, text: "+" + healed,
      log: unit.name + " rests at the shrine (+" + healed + " HP)." });
  }
  for (const kind of ["burn", "poison"]) {
    if (unit.status[kind] > 0 && unit.alive) {
      unit.status[kind] -= 1;
      const dealt = applyDamage(unit, STATUS_INFO[kind].tick);
      events.push({ type: kind, unit, amount: dealt, text: "-" + dealt,
        log: unit.name + " suffers " + STATUS_INFO[kind].label + " (-" + dealt + ")." });
      if (!unit.alive) events.push({ type: "death", unit, text: "FALLEN",
        log: unit.name + " succumbs to " + STATUS_INFO[kind].label + "!" });
    }
  }
  const stunned = unit.alive && unit.status.stun > 0;
  if (stunned) {
    unit.status.stun -= 1;
    events.push({ type: "stun", unit, text: "STUNNED", log: unit.name + " is Stunned and loses the turn." });
  }
  return { events, stunned };
}

export function distanceLabel(a, b) {
  return manhattan(a.x, a.y, b.x, b.y) + " tiles away";
}
