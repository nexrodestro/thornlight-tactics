// game-main.js — Thornlight Tactics state machine: campaign / skirmish /
// endless modes, initiative activations, hero commands, enemy turns, abilities,
// keyboard + mouse input, persistence, screenshot scenes and a bot demo mode.

import { HERO_CLASSES, classDef, makeUnit } from "./data-classes.js";
import { HERO_ORDER, MISSIONS, endlessMission, skirmishMission, terrainAt } from "./data-maps.js";
import { abilityTargets, abilityTiles, attackTiles, canAttackFrom, initiativeOrder, key, manhattan, reachableTiles, unitAt } from "./engine-grid.js";
import { applyDamage, forecast, mulberry32, resolveStrike, tickStatuses } from "./engine-combat.js";
import { dangerTiles, planEnemyActivation, refreshAllIntents } from "./engine-ai.js";
import { TILE, drawBoard } from "./render-board.js";
import { briefingOverlay, endOverlay, helpOverlay, hideOverlay, renderActions, renderActiveCard, renderForecast, renderLog, renderTurnOrder, showBanner, showOverlay, titleOverlay } from "./render-ui.js";
import { isMuted, setMuted, sfx, startMusic } from "./audio-synth.js";

const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");
const BOT = params.get("bot") === "1";
const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");

const save = loadSave();
function loadSave() {
  try {
    return { unlocked: 0, level: 1, bestWave: 0, muted: false,
      ...JSON.parse(localStorage.getItem("thornlight-save") || "{}") };
  } catch { return { unlocked: 0, level: 1, bestWave: 0, muted: false }; }
}
function persist() {
  try { localStorage.setItem("thornlight-save", JSON.stringify(save)); } catch { /* private mode */ }
}
setMuted(save.muted);

const state = {
  mode: "campaign", modeLabel: "Campaign", mission: MISSIONS[0], missionIndex: 0, wave: 1,
  units: [], order: [], orderIdx: 0, round: 1, phase: "title", arming: null,
  cursor: { x: 6, y: 3 }, inspect: null, moveTiles: null, attackSet: null,
  abilitySet: null, dangerSet: null, showDanger: false, showIntents: true,
  pathPreview: null, floaters: [], log: [], hint: "", undoMove: null,
  stats: { kills: 0, dealt: 0, healed: 0 }, rng: mulberry32(20261214), busy: false,
  activeUnit() { return this.units.find((u) => u.id === this.order[this.orderIdx]) || null; },
};

function log(text, cls = "") {
  state.log.push({ text, cls });
  if (state.log.length > 60) state.log.shift();
}

function floatText(unit, text, color) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, born: performance.now() });
}

function applyEvents(events) {
  for (const ev of events) {
    if (ev.log) log(ev.log, ev.type === "death" ? "gold" : ev.unit.side === "hero" && ev.amount ? "bad" : ev.amount ? "good" : "");
    if (ev.text) floatText(ev.unit, ev.text,
      ev.type === "heal" ? "#7ee081" : ev.type === "miss" ? "#cfd8dc" : ev.type === "crit" ? "#ffd28a" : "#ff9d7a");
    if (ev.type === "hit" || ev.type === "counter") sfx.hit();
    if (ev.type === "crit") sfx.crit();
    if (ev.type === "miss") sfx.miss();
    if (ev.type === "heal") sfx.heal();
    if (ev.type === "death") { sfx.death(); if (ev.unit.side === "foe") state.stats.kills++; }
    if (ev.amount && ev.unit.side === "foe") state.stats.dealt += ev.amount;
    if (ev.type === "heal") state.stats.healed += ev.amount || 0;
  }
  checkBossSummon();
}

function checkBossSummon() {
  const boss = state.units.find((u) => u.cls === "boss" && u.alive);
  if (!boss || boss.summoned || boss.hp > boss.maxHp / 2) return;
  boss.summoned = true;
  let nextId = Math.max(...state.units.map((u) => u.id)) + 1;
  let spawned = 0;
  for (const [dx, dy] of [[-1, 0], [0, -1], [0, 1], [1, 0]]) {
    if (spawned >= 2) break;
    const x = boss.x + dx, y = boss.y + dy;
    if (x < 0 || y < 0 || x > 11 || y > 6 || unitAt(state.units, x, y)) continue;
    if ("WR".includes(terrainAt(state.mission, x, y))) continue;
    const husk = makeUnit(nextId++, "foe", "husk", x, y);
    state.units.push(husk);
    state.order.push(husk.id);
    floatText(husk, "SPROUTS!", "#ff9db3");
    spawned++;
  }
  if (spawned) log("The Thornmother's roots sprout " + spawned + " Bramble Husks!", "bad");
  refreshAllIntents(state.mission, state.units);
}

function buildUnits(mission, heroLevel, foeBonus = 0) {
  const units = [];
  let id = 1;
  HERO_ORDER.forEach((cls, i) => {
    const [x, y] = mission.heroes[i];
    units.push(makeUnit(id++, "hero", cls, x, y, heroLevel));
  });
  for (const [cls, x, y] of mission.foes) {
    const foe = makeUnit(id++, "foe", cls, x, y);
    if (foeBonus) { foe.maxHp += foeBonus * 2; foe.hp = foe.maxHp; foe.atk += Math.floor(foeBonus / 2); }
    units.push(foe);
  }
  return units;
}

function startBattle(mission, mode, missionIndex = 0, wave = 1) {
  state.mission = mission;
  state.mode = mode;
  state.missionIndex = missionIndex;
  state.wave = wave;
  state.modeLabel = mode === "campaign" ? "Campaign" : mode === "skirmish" ? "Skirmish" : "Endless";
  const heroLevel = mode === "campaign"
    ? Math.max(save.level, 1 + Math.floor(missionIndex / 2)) : save.level;
  state.units = buildUnits(mission, heroLevel, mode === "endless" ? wave - 1 : 0);
  state.order = initiativeOrder(state.units);
  state.orderIdx = 0;
  state.round = 1;
  state.phase = "hero";
  state.arming = null;
  state.inspect = null;
  state.floaters = [];
  state.log = [];
  state.stats = { kills: 0, dealt: 0, healed: 0 };
  state.undoMove = null;
  state.rng = mulberry32(1000 + missionIndex * 77 + wave * 131 + (Number(params.get("seed")) || 0));
  refreshAllIntents(state.mission, state.units);
  hideOverlay();
  log(mission.name + " — " + mission.objective + ".", "gold");
  log("Turn order by SPD. Blue = move, red = attack range. Foes telegraph intent.");
  showBanner(mission.name.toUpperCase(), 1500);
  sfx.turn();
  beginActivation();
}

function refreshRanges() {
  const active = state.activeUnit();
  state.moveTiles = null;
  state.attackSet = null;
  state.dangerSet = state.showDanger ? dangerTiles(state.mission, state.units) : null;
  if (state.phase === "hero" && active && active.side === "hero") {
    if (!active.hasMoved) state.moveTiles = reachableTiles(state.mission, state.units, active);
    if (!active.hasActed) state.attackSet = attackTiles(state.mission, active);
  }
}

function renderAll() {
  refreshRanges();
  renderTurnOrder(state);
  renderActiveCard(state);
  renderLog(state);
  renderActions(state);
  updateForecast();
}

function updateForecast() {
  const active = state.activeUnit();
  const target = unitAt(state.units, state.cursor.x, state.cursor.y);
  if (state.phase === "hero" && active && active.side === "hero" && target && target.side === "foe" && !active.hasActed) {
    const spot = bestAttackSpot(active, target);
    const fc = forecast(state.mission, state.units, active, target,
      spot ? spot.x : active.x, spot ? spot.y : active.y);
    if (spot && (spot.x !== active.x || spot.y !== active.y)) {
      fc.reasons.unshift("Move to (" + (spot.x + 1) + "," + (spot.y + 1) + ") then strike");
      fc.inRange = true;
    }
    renderForecast(state, fc, active, target);
  } else if (state.forecastOverride) {
    renderForecast(state, state.forecastOverride.fc, state.forecastOverride.a, state.forecastOverride.d);
  } else {
    renderForecast(state, null);
  }
}

// Cheapest reachable tile the unit could strike the target from (or its own tile).
function bestAttackSpot(unit, target) {
  if (canAttackFrom(state.mission, unit, unit.x, unit.y, target)) return { x: unit.x, y: unit.y, cost: 0 };
  if (unit.hasMoved) return null;
  let best = null;
  for (const spot of reachableTiles(state.mission, state.units, unit).values()) {
    if (!canAttackFrom(state.mission, unit, spot.x, spot.y, target)) continue;
    const fc = forecast(state.mission, state.units, unit, target, spot.x, spot.y);
    const score = fc.damage - spot.cost * 0.4 + (fc.flank ? 2 : 0);
    if (!best || score > best.score) best = { ...spot, score };
  }
  return best;
}

function battleOver() {
  const heroes = state.units.some((u) => u.alive && u.side === "hero");
  const foes = state.units.some((u) => u.alive && u.side === "foe");
  if (heroes && foes) return false;
  state.phase = "over";
  state.moveTiles = null;
  state.attackSet = null;
  const won = heroes && !foes;
  let detail;
  if (won && state.mode === "campaign") {
    if (state.missionIndex >= save.unlocked) {
      save.unlocked = Math.min(5, state.missionIndex + 1);
      save.level = Math.min(6, save.level + 1);
    }
    detail = state.missionIndex === 5
      ? "The Thornmother withers. Dawn breaks over the Verdant Rift, and the banner flies free."
      : state.mission.name + " is yours. The party grows stronger (level " + save.level + ").";
  } else if (won && state.mode === "endless") {
    save.bestWave = Math.max(save.bestWave, state.wave);
    detail = "Wave " + state.wave + " broken. The thorns are already regrowing…";
  } else if (won) {
    detail = "Skirmish won. Same seed, same map — can you win it in fewer rounds?";
  } else {
    detail = "The heroes fall beneath the thorns. Reposition, flank, and read the intent labels — then retry.";
  }
  persist();
  if (won) sfx.victory(); else sfx.defeat();
  showBanner(won ? "VICTORY" : "DEFEAT", 2200);
  renderAll();
  setTimeout(() => { if (!SHOT) showOverlay(endOverlay(won, state, detail)); bindOverlay(); }, SHOT ? 0 : 900);
  if (BOT) document.title = won ? "BOT-VICTORY round " + state.round : "BOT-DEFEAT round " + state.round;
  return true;
}

function beginActivation() {
  if (battleOver()) return;
  while (state.orderIdx < state.order.length) {
    const unit = state.activeUnit();
    if (!unit || !unit.alive) { state.orderIdx++; continue; }
    break;
  }
  if (state.orderIdx >= state.order.length) {
    state.round++;
    for (const u of state.units) { u.hasMoved = false; u.hasActed = false; }
    state.order = initiativeOrder(state.units);
    state.orderIdx = 0;
    log("— Round " + state.round + " —", "gold");
    showBanner("ROUND " + state.round, 900);
    refreshAllIntents(state.mission, state.units);
    beginActivation();
    return;
  }
  const unit = state.activeUnit();
  unit.hasMoved = false;
  unit.hasActed = false;
  if (unit.cd > 0) unit.cd--;
  state.arming = null;
  state.abilitySet = null;
  state.undoMove = null;
  state.inspect = null;
  state.cursor = { x: unit.x, y: unit.y };
  const { events, stunned } = tickStatuses(state.mission, unit);
  applyEvents(events);
  if (battleOver()) return;
  if (stunned || !unit.alive) { renderAll(); setTimeout(advance, BOT ? 30 : 650); return; }
  if (unit.side === "hero") {
    state.phase = "hero";
    state.hint = unit.name + " to act: click a blue tile to move, a foe to strike (auto-moves into range), Q for " +
      (classDef(unit).ability ? classDef(unit).ability.name : "ability") + ", Space to wait.";
    sfx.turn();
    renderAll();
    if (BOT) setTimeout(botHeroStep, 40);
  } else {
    state.phase = "enemy";
    state.hint = unit.name + " is acting — intent: " + (unit.intent || "advance") + ".";
    renderAll();
    setTimeout(() => enemyActivation(unit), BOT || SHOT ? 60 : 720);
  }
}

function advance() {
  state.orderIdx++;
  refreshAllIntents(state.mission, state.units);
  beginActivation();
}

function endActivation() {
  const unit = state.activeUnit();
  if (unit) { unit.hasMoved = true; unit.hasActed = true; }
  state.arming = null;
  state.abilitySet = null;
  advance();
}

function maybeEndActivation() {
  const unit = state.activeUnit();
  if (unit && unit.hasMoved && unit.hasActed) { endActivation(); return true; }
  renderAll();
  return false;
}

function moveUnit(unit, spot) {
  state.undoMove = { unitId: unit.id, x: unit.x, y: unit.y };
  unit.x = spot.x;
  unit.y = spot.y;
  unit.hasMoved = true;
  sfx.move();
  log(unit.name + " moves to (" + (spot.x + 1) + "," + (spot.y + 1) + ").");
}

function heroStrike(attacker, defender) {
  attacker.hasActed = true;
  applyEvents(resolveStrike(state.mission, state.units, attacker, defender, state.rng));
  refreshAllIntents(state.mission, state.units);
  if (!battleOver()) maybeEndActivation();
}

function enemyActivation(foe) {
  if (state.phase === "over" || !foe.alive) { if (state.phase !== "over") advance(); return; }
  const plan = planEnemyActivation(state.mission, state.units, foe);
  if (plan.moveTo && (plan.moveTo.x !== foe.x || plan.moveTo.y !== foe.y)) {
    foe.x = plan.moveTo.x;
    foe.y = plan.moveTo.y;
    sfx.move();
    log(foe.name + " advances to (" + (foe.x + 1) + "," + (foe.y + 1) + ").");
    renderAll();
  }
  setTimeout(() => {
    if (state.phase === "over") return;
    if (plan.action.kind === "attack" && plan.action.target.alive &&
        canAttackFrom(state.mission, foe, foe.x, foe.y, plan.action.target)) {
      applyEvents(resolveStrike(state.mission, state.units, foe, plan.action.target, state.rng));
    } else if (plan.action.kind === "mend" && plan.action.target.alive) {
      const healed = Math.min(10, plan.action.target.maxHp - plan.action.target.hp);
      plan.action.target.hp += healed;
      applyEvents([{ type: "heal", unit: plan.action.target, amount: healed, text: "+" + healed,
        log: foe.name + " mends " + plan.action.target.name + " (+" + healed + " HP)." }]);
    } else {
      log(foe.name + " waits, watching the banner.");
    }
    refreshAllIntents(state.mission, state.units);
    if (!battleOver()) { renderAll(); setTimeout(advance, BOT ? 30 : 520); }
  }, BOT ? 40 : 480);
}

// ---- abilities -------------------------------------------------------------
function armAbility() {
  const unit = state.activeUnit();
  if (!unit || state.phase !== "hero" || unit.hasActed) return;
  const ability = classDef(unit).ability;
  if (!ability || unit.cd > 0) return;
  if (ability.kind === "cleave" || ability.kind === "ward") { castAbility(unit, ability, unit.x, unit.y); return; }
  state.arming = state.arming === "ability" ? null : "ability";
  state.hint = state.arming
    ? ability.name + ": " + ability.desc + " Click a highlighted target. Esc cancels."
    : unit.name + " to act.";
  sfx.select();
  renderAll();
}

function castAbility(unit, ability, tx, ty) {
  const targets = abilityTargets(state.mission, state.units, unit, ability, tx, ty);
  unit.hasActed = true;
  unit.cd = ability.cd;
  state.arming = null;
  state.abilitySet = null;
  log(unit.name + " uses " + ability.name + "!", "gold");
  if (ability.kind === "cleave") {
    for (const foe of targets) {
      const dmg = Math.max(1, Math.round(forecast(state.mission, state.units, unit, foe).damage * 0.8));
      applyEvents([{ type: "hit", unit: foe, amount: applyDamage(foe, dmg), text: "-" + dmg,
        log: "Bramble Cleave tears " + foe.name + " for " + dmg + "." }]);
      if (!foe.alive) applyEvents([{ type: "death", unit: foe, text: "FALLEN", log: foe.name + " falls!" }]);
    }
    if (!targets.length) log("Bramble Cleave finds no adjacent foe.");
    sfx.hit();
  } else if (ability.kind === "ward") {
    for (const ally of state.units.filter((u) => u.alive && u.side === "hero")) {
      ally.status.shield = Math.max(ally.status.shield, 8);
      floatText(ally, "SHIELD 8", "#a8dcff");
    }
    for (const foe of targets) {
      foe.status.stun = Math.max(foe.status.stun, 1);
      floatText(foe, "STUNNED", "#ffe9a3");
      log(foe.name + " is rooted and Stunned by Verdant Ward.");
    }
    log("Verdant Ward shields every hero (+8).", "good");
    sfx.heal();
  } else if (ability.kind === "aoe") {
    sfx.fire();
    for (const foe of targets) {
      const dmg = applyDamage(foe, 9);
      foe.status.burn = Math.max(foe.status.burn, 2);
      applyEvents([{ type: "hit", unit: foe, amount: dmg, text: "-" + dmg + " BURN",
        log: "Cinderfall blasts " + foe.name + " for " + dmg + " and sets it Burning." }]);
      if (!foe.alive) applyEvents([{ type: "death", unit: foe, text: "FALLEN", log: foe.name + " falls!" }]);
    }
    if (!targets.length) log("Cinderfall scorches empty ground.");
  } else if (ability.kind === "pierce") {
    for (const foe of targets) {
      const dmg = Math.max(1, unit.atk - foe.def);
      applyEvents([{ type: "hit", unit: foe, amount: applyDamage(foe, dmg), text: "-" + dmg,
        log: "Piercing Gale skewers " + foe.name + " for " + dmg + "." }]);
      if (!foe.alive) applyEvents([{ type: "death", unit: foe, text: "FALLEN", log: foe.name + " falls!" }]);
    }
    if (!targets.length) log("Piercing Gale whistles down an empty line.");
    sfx.hit();
  } else if (ability.kind === "heal") {
    const ally = targets[0];
    if (ally) {
      const healed = Math.min(14, ally.maxHp - ally.hp);
      ally.hp += healed;
      ally.status.burn = 0; ally.status.poison = 0; ally.status.stun = 0;
      applyEvents([{ type: "heal", unit: ally, amount: healed, text: "+" + healed,
        log: "Dawn Mend restores " + ally.name + " (+" + healed + " HP, cleansed)." }]);
    }
  } else if (ability.kind === "shadowstep") {
    const foe = targets[0];
    if (foe) {
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => ({ x: foe.x + dx, y: foe.y + dy }))
        .filter((s) => s.x >= 0 && s.y >= 0 && s.x < 12 && s.y < 7 &&
          !unitAt(state.units, s.x, s.y) && !"WR".includes(terrainAt(state.mission, s.x, s.y)));
      if (spots.length) {
        unit.x = spots[0].x; unit.y = spots[0].y; unit.hasMoved = true;
        floatText(unit, "SHADOWSTEP", "#e8dcff");
        log(unit.name + " shadowsteps beside " + foe.name + "!");
        applyEvents(resolveStrike(state.mission, state.units, unit, foe, state.rng, 5));
      }
    }
  }
  refreshAllIntents(state.mission, state.units);
  if (!battleOver()) maybeEndActivation();
}

function abilityClick(unit, ability, x, y) {
  const target = unitAt(state.units, x, y);
  const dist = manhattan(unit.x, unit.y, x, y);
  if (ability.kind === "aoe" && dist <= ability.range) { castAbility(unit, ability, x, y); return true; }
  if (ability.kind === "pierce" && (x === unit.x || y === unit.y) && dist >= 1 && dist <= ability.range) {
    castAbility(unit, ability, x, y); return true;
  }
  if (ability.kind === "heal" && target && target.side === "hero" && dist <= ability.range) {
    castAbility(unit, ability, x, y); return true;
  }
  if (ability.kind === "shadowstep" && target && target.side === "foe" && dist <= ability.range) {
    castAbility(unit, ability, x, y); return true;
  }
  state.hint = ability.name + " cannot target there. " + ability.desc;
  renderAll();
  return false;
}

// ---- input -----------------------------------------------------------------
function clickTile(x, y) {
  startMusic();
  state.cursor = { x, y };
  const clicked = unitAt(state.units, x, y);
  state.inspect = clicked;
  const active = state.activeUnit();
  if (state.phase !== "hero" || !active || active.side !== "hero") { renderAll(); return; }
  if (state.arming === "ability") {
    abilityClick(active, classDef(active).ability, x, y);
    return;
  }
  if (clicked && clicked.side === "foe" && !active.hasActed) {
    const spot = bestAttackSpot(active, clicked);
    if (spot) {
      if (spot.x !== active.x || spot.y !== active.y) moveUnit(active, spot);
      heroStrike(active, clicked);
      return;
    }
    state.hint = clicked.name + " is out of reach this activation. Move closer or Wait.";
    renderAll();
    return;
  }
  if (!active.hasMoved && state.moveTiles && state.moveTiles.has(key(x, y)) &&
      !(x === active.x && y === active.y)) {
    moveUnit(active, state.moveTiles.get(key(x, y)));
    if (!maybeEndActivation()) {
      state.hint = active.name + " moved. Strike a red-ringed foe, use Q, or Space to wait.";
      renderAll();
    }
    return;
  }
  renderAll();
}

function hoverTile(x, y) {
  state.cursor = { x, y };
  const hovered = unitAt(state.units, x, y);
  if (hovered) state.inspect = hovered;
  const active = state.activeUnit();
  state.pathPreview = null;
  state.abilitySet = null;
  if (state.phase === "hero" && active && active.side === "hero") {
    if (state.arming === "ability") {
      const ability = classDef(active).ability;
      state.abilitySet = abilityTiles(state.mission, state.units, active, ability, x, y);
    } else if (!active.hasMoved && state.moveTiles && state.moveTiles.has(key(x, y))) {
      state.pathPreview = [{ x: active.x, y: active.y }, ...state.moveTiles.get(key(x, y)).path];
    }
  }
  renderTurnOrder(state);
  renderActiveCard(state);
  updateForecast();
}

canvas.addEventListener("mousemove", (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - rect.left) / rect.width * 12);
  const y = Math.floor((ev.clientY - rect.top) / rect.height * 7);
  if (x >= 0 && x < 12 && y >= 0 && y < 7) hoverTile(x, y);
});
canvas.addEventListener("click", (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - rect.left) / rect.width * 12);
  const y = Math.floor((ev.clientY - rect.top) / rect.height * 7);
  if (x >= 0 && x < 12 && y >= 0 && y < 7) clickTile(x, y);
});

document.addEventListener("keydown", (ev) => {
  const k = ev.key.toLowerCase();
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: null, arrowright: [1, 0], d: null };
  if (k === "a" && !ev.metaKey) { /* A is attack-mode hint below */ }
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) ev.preventDefault();
  if (k === "arrowup" || k === "w") hoverTile(state.cursor.x, Math.max(0, state.cursor.y - 1));
  else if (k === "arrowdown" || k === "s") hoverTile(state.cursor.x, Math.min(6, state.cursor.y + 1));
  else if (k === "arrowleft") hoverTile(Math.max(0, state.cursor.x - 1), state.cursor.y);
  else if (k === "arrowright") hoverTile(Math.min(11, state.cursor.x + 1), state.cursor.y);
  else if (k === "enter") clickTile(state.cursor.x, state.cursor.y);
  else if (k === "q") armAbility();
  else if (k === " ") { if (state.phase === "hero") { log(state.activeUnit().name + " waits."); endActivation(); } }
  else if (k === "u") undoMove();
  else if (k === "d") { state.showDanger = !state.showDanger; state.hint = state.showDanger ? "Danger zone: every tile foes can strike next activation." : "Danger zone hidden."; renderAll(); }
  else if (k === "m") toggleSound();
  else if (k === "h") { showOverlay(helpOverlay()); bindOverlay(); }
  else if (k === "escape") { state.arming = null; state.abilitySet = null; hideOverlay(); renderAll(); }
  else if (k === "tab") {
    ev.preventDefault();
    const heroes = state.units.filter((u) => u.alive && u.side === "hero");
    const idx = heroes.findIndex((u) => u.x === state.cursor.x && u.y === state.cursor.y);
    const next = heroes[(idx + 1) % heroes.length];
    if (next) hoverTile(next.x, next.y);
  } else if (/^[1-6]$/.test(k)) {
    const hero = state.units.filter((u) => u.side === "hero")[Number(k) - 1];
    if (hero && hero.alive) hoverTile(hero.x, hero.y);
  }
  void moves;
});

function undoMove() {
  const active = state.activeUnit();
  if (!active || !state.undoMove || active.hasActed) return;
  active.x = state.undoMove.x;
  active.y = state.undoMove.y;
  active.hasMoved = false;
  state.undoMove = null;
  log(active.name + " retraces the move.");
  renderAll();
}

function toggleSound() {
  save.muted = setMuted(!isMuted());
  persist();
  document.getElementById("btn-sound").textContent = save.muted ? "SOUND OFF" : "SOUND ON";
  if (!save.muted) startMusic();
}

document.getElementById("btn-attack").addEventListener("click", () => {
  state.hint = "Attack: click a foe — you auto-move into range if a blue tile allows the strike. Forecast shows exact maths.";
  sfx.select(); renderAll();
});
document.getElementById("btn-ability").addEventListener("click", armAbility);
document.getElementById("btn-wait").addEventListener("click", () => {
  if (state.phase === "hero") { log(state.activeUnit().name + " waits."); endActivation(); }
});
document.getElementById("btn-undo").addEventListener("click", undoMove);
document.getElementById("btn-sound").addEventListener("click", toggleSound);
document.getElementById("btn-help").addEventListener("click", () => { showOverlay(helpOverlay()); bindOverlay(); });
document.getElementById("btn-sound").textContent = save.muted ? "SOUND OFF" : "SOUND ON";

const missionButtons = document.getElementById("mission-buttons");
MISSIONS.forEach((mission, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.mission = i;
  b.textContent = (i + 1) + " " + mission.name.split("·")[1].trim().split(" ").slice(-1)[0];
  b.title = mission.name + (i > save.unlocked ? " (locked — clear earlier missions)" : "");
  b.disabled = i > save.unlocked && !SHOT;
  b.addEventListener("click", () => showBriefing(i));
  missionButtons.appendChild(b);
});
document.querySelectorAll("#mode-buttons button").forEach((b) => {
  b.addEventListener("click", () => {
    if (b.dataset.mode === "campaign") showBriefing(Math.min(save.unlocked, 5));
    else if (b.dataset.mode === "skirmish") startBattle(skirmishMission(Math.floor(Math.random() * 90000) + 1000), "skirmish");
    else startBattle(endlessMission(1), "endless", 0, 1);
  });
});

function showBriefing(index) {
  state.mode = "campaign";
  state.missionIndex = index;
  state.mission = MISSIONS[index];
  state.units = buildUnits(state.mission, Math.max(save.level, 1 + Math.floor(index / 2)));
  state.order = initiativeOrder(state.units);
  state.orderIdx = 0;
  state.round = 1;
  state.phase = "briefing";
  state.log = [{ text: state.mission.intro, cls: "gold" }];
  refreshAllIntents(state.mission, state.units);
  renderAll();
  showOverlay(briefingOverlay(state.mission));
  bindOverlay();
}

function bindOverlay() {
  document.querySelectorAll("#overlay [data-act]").forEach((b) => {
    b.addEventListener("click", () => {
      const act = b.dataset.act;
      if (act === "start") showBriefing(0);
      else if (act === "deploy") startBattle(MISSIONS[state.missionIndex], "campaign", state.missionIndex);
      else if (act === "skirmish") startBattle(skirmishMission(4242), "skirmish");
      else if (act === "endless") startBattle(endlessMission(1), "endless", 0, 1);
      else if (act === "next") showBriefing(state.missionIndex + 1);
      else if (act === "next-wave") startBattle(endlessMission(state.wave + 1), "endless", 0, state.wave + 1);
      else if (act === "retry") {
        if (state.mode === "campaign") startBattle(MISSIONS[state.missionIndex], "campaign", state.missionIndex);
        else if (state.mode === "endless") startBattle(endlessMission(state.wave), "endless", 0, state.wave);
        else startBattle(state.mission, "skirmish");
      } else if (act === "title") showTitle();
      else if (act === "close") hideOverlay();
    });
  });
}

function showTitle() {
  state.mode = "campaign";
  state.missionIndex = 0;
  state.mission = MISSIONS[0];
  state.units = buildUnits(state.mission, save.level);
  state.order = initiativeOrder(state.units);
  state.orderIdx = 0;
  state.round = 1;
  state.phase = "title";
  state.log = [{ text: "Six heroes await your orders, Banneret.", cls: "gold" }];
  state.hint = "Begin the campaign, or jump into a seeded skirmish or endless waves.";
  refreshAllIntents(state.mission, state.units);
  renderAll();
  showOverlay(titleOverlay(save.unlocked, save.bestWave));
  bindOverlay();
}

// ---- bot demo / headless playtest ------------------------------------------
function botContinue(unit) {
  setTimeout(() => {
    if (state.phase === "hero" && state.activeUnit() === unit) {
      if (unit.hasActed && !unit.hasMoved) endActivation();
      else botHeroStep();
    }
  }, 40);
}

function botHeroStep() {
  const unit = state.activeUnit();
  if (!unit || state.phase !== "hero") return;
  const ability = classDef(unit).ability;
  if (ability && unit.cd === 0 && !unit.hasActed) {
    if (ability.kind === "heal") {
      const wounded = state.units.filter((u) => u.alive && u.side === "hero" && u.hp < u.maxHp * 0.55 &&
        manhattan(unit.x, unit.y, u.x, u.y) <= ability.range)[0];
      if (wounded) { castAbility(unit, ability, wounded.x, wounded.y); botContinue(unit); return; }
    } else if (ability.kind === "aoe") {
      let bestTile = null, bestCount = 1;
      for (let y = 0; y < 7; y++) for (let x = 0; x < 12; x++) {
        if (manhattan(unit.x, unit.y, x, y) > ability.range) continue;
        const n = abilityTargets(state.mission, state.units, unit, ability, x, y).length;
        if (n > bestCount) { bestCount = n; bestTile = { x, y }; }
      }
      if (bestTile) { castAbility(unit, ability, bestTile.x, bestTile.y); botContinue(unit); return; }
    } else if (ability.kind === "cleave" || ability.kind === "ward") {
      const near = state.units.filter((u) => u.alive && u.side === "foe" && manhattan(unit.x, unit.y, u.x, u.y) === 1).length;
      if (near >= 2 || (ability.kind === "ward" && state.round >= 2 && near >= 1)) {
        castAbility(unit, ability, unit.x, unit.y); botContinue(unit); return;
      }
    } else if (ability.kind === "shadowstep") {
      const foe = state.units.filter((u) => u.alive && u.side === "foe" &&
        manhattan(unit.x, unit.y, u.x, u.y) <= ability.range)
        .sort((a, b) => a.hp - b.hp)[0];
      if (foe && foe.hp <= 16) { castAbility(unit, ability, foe.x, foe.y); botContinue(unit); return; }
    }
  }
  let best = null;
  for (const foe of state.units.filter((u) => u.alive && u.side === "foe")) {
    const spot = bestAttackSpot(unit, foe);
    if (!spot) continue;
    const fc = forecast(state.mission, state.units, unit, foe, spot.x, spot.y);
    const score = fc.damage * fc.hitChance / 100 + (fc.lethal ? 15 : 0) - (fc.counter ? fc.counterDamage * 0.6 : 0);
    if (!best || score > best.score) best = { score, spot, foe };
  }
  if (best) {
    if (best.spot.x !== unit.x || best.spot.y !== unit.y) moveUnit(unit, best.spot);
    heroStrike(unit, best.foe);
    if (state.phase === "hero" && state.activeUnit() === unit && !unit.hasMoved) {
      setTimeout(() => { if (state.activeUnit() === unit && state.phase === "hero") endActivation(); }, 30);
    }
    return;
  }
  const foes = state.units.filter((u) => u.alive && u.side === "foe");
  if (foes.length && !unit.hasMoved) {
    const target = foes.sort((a, b) => manhattan(unit.x, unit.y, a.x, a.y) - manhattan(unit.x, unit.y, b.x, b.y))[0];
    const spots = [...reachableTiles(state.mission, state.units, unit).values()]
      .sort((a, b) => manhattan(a.x, a.y, target.x, target.y) - manhattan(b.x, b.y, target.x, target.y));
    if (spots[0] && (spots[0].x !== unit.x || spots[0].y !== unit.y)) moveUnit(unit, spots[0]);
  }
  setTimeout(() => { if (state.activeUnit() === unit && state.phase === "hero") endActivation(); }, 30);
}

// ---- screenshot scenes (real renders of this same code, deterministic) -----
function place(unit, x, y, hp) { unit.x = x; unit.y = y; if (hp) unit.hp = hp; }
function byCls(cls, side = "hero") { return state.units.find((u) => u.cls === cls && u.side === side); }
function foesByCls(cls) { return state.units.filter((u) => u.cls === cls && u.side === "foe"); }

function setupShot(n) {
  hideOverlay();
  if (n === 1) {
    startBattle(MISSIONS[1], "campaign", 1);
    state.round = 3;
    place(byCls("knight"), 6, 3, 27); place(byCls("ranger"), 6, 2, 24);
    place(byCls("pyromancer"), 3, 1, 19); place(byCls("cleric"), 3, 4, 26);
    place(byCls("rogue"), 6, 5, 21); place(byCls("warden"), 5, 4, 30);
    place(foesByCls("husk")[0], 7, 3, 13); place(foesByCls("shaman")[0], 9, 2, 15);
    place(foesByCls("spitter")[0], 9, 5, 16); place(foesByCls("spitter")[1], 10, 1, 11);
    place(foesByCls("husk")[1], 8, 5, 20); place(foesByCls("wraith")[0], 8, 0, 18);
    byCls("knight").status.shield = 8;
    foesByCls("husk")[0].status.burn = 2;
    state.order = [byCls("rogue").id, byCls("ranger").id, foesByCls("wraith")[0].id,
      byCls("pyromancer").id, foesByCls("spitter")[0].id, byCls("knight").id,
      foesByCls("shaman")[0].id, byCls("cleric").id, foesByCls("husk")[0].id,
      byCls("warden").id, foesByCls("husk")[1].id, foesByCls("spitter")[1].id];
    state.orderIdx = 1;
    state.phase = "hero";
    const ranger = byCls("ranger");
    ranger.hasMoved = false; ranger.hasActed = false; ranger.cd = 0;
    state.hint = "Ysolde to act: blue = move range (5), red brackets = bow range 2–3. Click the Shaman to strike — forecast is exact.";
    state.log = [
      { text: "— Round 3 —", cls: "gold" },
      { text: "Vex shadowsteps beside the Husk and crits for 14 (flanking!).", cls: "good" },
      { text: "Kael's Cinderfall sets the Husk Burning (3/turn)." },
      { text: "Mire Shaman intent: mend Husk — kill it before it heals.", cls: "bad" },
      { text: "Ysolde draws on the Shaman: 8 damage, 92% to hit." },
    ];
    refreshAllIntents(state.mission, state.units);
    renderAll();
    hoverTile(9, 2);
  } else if (n === 2) {
    startBattle(MISSIONS[5], "campaign", 5);
    state.round = 5;
    place(byCls("knight"), 7, 3, 22); place(byCls("ranger"), 5, 1, 18);
    place(byCls("pyromancer"), 6, 3, 20); place(byCls("cleric"), 4, 4, 24);
    place(byCls("rogue"), 7, 5, 17); place(byCls("warden"), 6, 4, 26);
    place(byCls("boss", "foe"), 9, 3, 41);
    place(foesByCls("lancer")[0], 8, 2, 19); place(foesByCls("lancer")[1], 8, 4, 26);
    place(foesByCls("shaman")[0], 10, 1, 12); place(foesByCls("spitter")[0], 10, 5, 16);
    place(foesByCls("wraith")[0], 8, 0, 9); place(foesByCls("wraith")[1], 8, 6, 18);
    byCls("knight").status.shield = 8;
    byCls("rogue").status.poison = 2;
    foesByCls("lancer")[0].status.burn = 1;
    state.order = [byCls("rogue").id, foesByCls("wraith")[0].id, byCls("ranger").id,
      byCls("pyromancer").id, byCls("boss", "foe").id, foesByCls("lancer")[0].id,
      byCls("knight").id, byCls("cleric").id, byCls("warden").id,
      foesByCls("shaman")[0].id, foesByCls("spitter")[0].id, foesByCls("lancer")[1].id, foesByCls("wraith")[1].id];
    state.orderIdx = 3;
    state.phase = "hero";
    const pyro = byCls("pyromancer");
    pyro.hasMoved = false; pyro.hasActed = false; pyro.cd = 0;
    state.arming = "ability";
    state.hint = "Cinderfall armed: the orange 3×3 blasts the Thornmother and both Lancers for 9 and sets them Burning.";
    state.log = [
      { text: "— Round 5 · Throne of Thorns —", cls: "gold" },
      { text: "The Thornmother's roots sprout 2 Bramble Husks!", cls: "bad" },
      { text: "Verdant Ward shields every hero (+8).", cls: "good" },
      { text: "Kael raises Cinderfall over the throne…" },
    ];
    refreshAllIntents(state.mission, state.units);
    renderAll();
    hoverTile(9, 3);
  } else if (n === 3) {
    startBattle(MISSIONS[3], "campaign", 3);
    state.round = 2;
    place(byCls("knight"), 4, 3, 31); place(byCls("ranger"), 3, 1, 24);
    place(byCls("pyromancer"), 3, 5, 22); place(byCls("cleric"), 2, 4, 26);
    place(byCls("rogue"), 5, 3, 25); place(byCls("warden"), 4, 5, 30);
    place(foesByCls("wraith")[0], 8, 2, 18); place(foesByCls("wraith")[1], 8, 4, 14);
    place(foesByCls("lancer")[0], 7, 3, 26); place(foesByCls("shaman")[0], 10, 3, 18);
    place(foesByCls("spitter")[0], 9, 0, 16); place(foesByCls("husk")[0], 7, 1, 20);
    place(foesByCls("husk")[1], 7, 5, 17);
    state.order = [byCls("rogue").id, foesByCls("wraith")[0].id, byCls("ranger").id,
      foesByCls("lancer")[0].id, byCls("pyromancer").id, byCls("knight").id,
      foesByCls("shaman")[0].id, byCls("cleric").id, byCls("warden").id,
      foesByCls("spitter")[0].id, foesByCls("husk")[0].id, foesByCls("husk")[1].id, foesByCls("wraith")[1].id];
    state.orderIdx = 0;
    state.phase = "hero";
    state.showDanger = true;
    const rogue = byCls("rogue");
    rogue.hasMoved = false; rogue.hasActed = false;
    state.hint = "Danger zone (D) painted: pale red = every tile foes can strike next. Vex (move 6) can Shadowstep the Wraith.";
    state.log = [
      { text: "— Round 2 · Frostmere Watch —", cls: "gold" },
      { text: "Ysolde on the hill: +1 ATK, +1 range. Wraith hit for 9.", cls: "good" },
      { text: "Gloom Wraith intent: strike Vex. Danger zone shows its reach.", cls: "bad" },
    ];
    refreshAllIntents(state.mission, state.units);
    renderAll();
    hoverTile(8, 2);
  } else {
    startBattle(MISSIONS[5], "campaign", 5);
    state.round = 6;
    place(byCls("knight"), 7, 3, 19); place(byCls("ranger"), 6, 1, 15);
    place(byCls("pyromancer"), 6, 5, 12); place(byCls("cleric"), 5, 4, 21);
    place(byCls("rogue"), 8, 4, 14); place(byCls("warden"), 7, 5, 23);
    for (const foe of state.units.filter((u) => u.side === "foe")) { foe.alive = false; foe.hp = 0; }
    state.order = initiativeOrder(state.units);
    state.orderIdx = 0;
    state.phase = "over";
    state.stats = { kills: 9, dealt: 212, healed: 38 };
    state.log = [
      { text: "Kael's Cinderfall blasts the Thornmother for 9 and sets it Burning." },
      { text: "Vex crits the Thornmother for 17 (flanking!).", cls: "good" },
      { text: "The Thornmother falls!", cls: "gold" },
      { text: "Dawn breaks over the Verdant Rift.", cls: "gold" },
    ];
    state.hint = "Campaign complete — retry any mission, chase a skirmish seed, or survive endless waves.";
    renderAll();
    showOverlay(endOverlay(true, state,
      "The Thornmother withers. Dawn breaks over the Verdant Rift, and the banner flies free."));
    bindOverlay();
  }
  document.getElementById("banner").hidden = true;
}

// ---- boot + render loop ------------------------------------------------------
if (SHOT) {
  setupShot(Number(SHOT));
} else if (BOT) {
  const missionIdx = Math.min(5, Math.max(0, Number(params.get("mission")) || 0));
  startBattle(MISSIONS[missionIdx], "campaign", missionIdx);
} else {
  showTitle();
}

function frame(now) {
  state.floaters = state.floaters.filter((f) => now - f.born < 1400);
  drawBoard(ctx, { ...state, time: SHOT ? 1200 : now, activeId: state.activeUnit()?.id });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__thornlight = { state, startBattle, clickTile, MISSIONS, HERO_CLASSES };
export { state, startBattle, clickTile };
void TILE;
