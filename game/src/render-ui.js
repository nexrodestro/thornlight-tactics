// render-ui.js — DOM panels around the canvas: initiative strip, active-unit
// card, damage forecast card, battle log and overlay screens.

import { classDef } from "./data-classes.js";
import { terrainInfo } from "./data-maps.js";

const el = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function renderTurnOrder(state) {
  const list = el("turn-order");
  list.innerHTML = state.order.map((id, i) => {
    const u = state.units.find((x) => x.id === id);
    if (!u) return "";
    const def = classDef(u);
    const cls = [u.side, i === state.orderIdx && state.phase !== "over" ? "active" : "",
      i < state.orderIdx ? "done" : "", u.alive ? "" : "dead"].join(" ");
    return `<li class="${cls}" title="${esc(u.name)} — SPD ${u.spd}, HP ${u.hp}/${u.maxHp}">` +
      `<span class="dot" style="background:${def.color}">${def.glyph}</span>${esc(def.short.slice(0, 4))}</li>`;
  }).join("");
  el("round-chip").textContent = "ROUND " + state.round;
  el("objective-chip").textContent = state.mission.objective;
  el("mission-line").textContent = state.mission.name + " · " + state.modeLabel;
}

function statusChips(unit) {
  const chips = [];
  if (unit.status.burn > 0) chips.push(`<span class="chip-burn">Burning ${unit.status.burn} (3/turn)</span>`);
  if (unit.status.poison > 0) chips.push(`<span class="chip-poison">Poisoned ${unit.status.poison} (2/turn)</span>`);
  if (unit.status.stun > 0) chips.push(`<span class="chip-stun">Stunned</span>`);
  if (unit.status.shield > 0) chips.push(`<span class="chip-shield">Shield ${unit.status.shield}</span>`);
  if (unit.side === "foe" && unit.intent) chips.push(`<span class="chip-intent">Intent: ${esc(unit.intent)}</span>`);
  return chips.length ? `<div class="status-chips">${chips.join("")}</div>` : "";
}

export function renderActiveCard(state) {
  const card = el("active-card");
  const u = state.inspect || state.activeUnit();
  if (!u) { card.innerHTML = `<div class="panel-title">ACTIVE UNIT</div><p>—</p>`; return; }
  const def = classDef(u);
  const ground = terrainInfo(state.mission, u.x, u.y);
  const ability = def.ability
    ? `<div class="stat-row"><span><b>${esc(def.ability.name)}</b> ${u.cd > 0 ? "(ready in " + u.cd + ")" : "(ready — Q)"}: ${esc(def.ability.desc)}</span></div>`
    : `<div class="stat-row"><span>${esc(def.blurb)}</span></div>`;
  card.innerHTML =
    `<div class="panel-title">${state.inspect && state.activeUnit() && state.inspect.id !== state.activeUnit().id ? "INSPECTING" : "ACTIVE UNIT"} · ${u.side === "hero" ? "HERO" : "FOE"}</div>` +
    `<div class="unit-head"><div class="unit-badge" style="background:${def.color}">${def.glyph}</div>` +
    `<div><h2>${esc(u.name)}</h2><div class="sub">${esc(def.name)}${u.level > 1 ? " · Lv " + u.level : ""} · on ${ground.name}</div></div></div>` +
    `<div class="hpbar ${u.side === "foe" ? "foe" : ""}"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></div>` +
    `<div class="stat-row"><span>HP <b>${u.hp}/${u.maxHp}</b></span><span>ATK <b>${u.atk}</b></span>` +
    `<span>DEF <b>${u.def}</b></span><span>MOVE <b>${u.move}</b></span>` +
    `<span>RANGE <b>${u.minRange > 1 ? u.minRange + "–" : ""}${u.range}</b></span><span>SPD <b>${u.spd}</b></span></div>` +
    statusChips(u) + ability;
}

export function renderForecast(state, fc, attacker, defender) {
  const card = el("forecast-card");
  if (!fc || !attacker || !defender) {
    card.innerHTML = `<div class="panel-title">DAMAGE FORECAST</div>` +
      `<p class="fc-note">Hover or cursor a foe to preview damage, hit chance, crit and counter before you commit.</p>`;
    return;
  }
  card.innerHTML =
    `<div class="panel-title">DAMAGE FORECAST</div>` +
    `<div class="fc-title"><b>${esc(attacker.name)}</b> → <b>${esc(defender.name)}</b> (HP ${defender.hp}/${defender.maxHp})</div>` +
    `<div class="fc-grid">` +
    `<span>Damage <span class="big">${fc.damage}</span>${fc.lethal ? " · LETHAL" : ""}</span>` +
    `<span>Hit <b>${fc.hitChance}%</b> · Crit <b>${fc.critChance}%</b></span>` +
    `<span>Counter <b>${fc.counter ? fc.counterDamage : "none"}</b></span>` +
    `<span>${fc.inRange ? "In range now" : "Move into range first"}</span></div>` +
    (fc.reasons.length ? `<p class="fc-note">${esc(fc.reasons.join(" · "))}</p>` : "");
}

export function renderLog(state) {
  el("battle-log").innerHTML = state.log.slice(-4)
    .map((entry) => `<li class="${entry.cls || ""}">${esc(entry.text)}</li>`).join("");
}

export function renderActions(state) {
  const active = state.activeUnit();
  const heroTurn = state.phase === "hero" && active && active.side === "hero";
  const ability = active ? classDef(active).ability : null;
  el("btn-attack").disabled = !heroTurn || active.hasActed;
  const ab = el("btn-ability");
  ab.disabled = !heroTurn || active.hasActed || !ability || active.cd > 0;
  ab.textContent = ability
    ? `${ability.name}${active.cd > 0 ? " (" + active.cd + ")" : ""} `
    : "Ability ";
  ab.insertAdjacentHTML("beforeend", "<kbd>Q</kbd>");
  ab.classList.toggle("armed", state.arming === "ability");
  el("btn-wait").disabled = !heroTurn;
  el("btn-undo").disabled = !heroTurn || !state.undoMove;
  el("hint-line").textContent = state.hint;
  document.querySelectorAll("#mode-buttons button").forEach((b) =>
    b.classList.toggle("on", b.dataset.mode === state.mode));
  document.querySelectorAll("#mission-buttons button").forEach((b) =>
    b.classList.toggle("on", Number(b.dataset.mission) === state.missionIndex && state.mode === "campaign"));
}

export function showBanner(text, ms = 1400) {
  const banner = el("banner");
  banner.textContent = text;
  banner.hidden = false;
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => { banner.hidden = true; }, ms);
}

export function showOverlay(html) {
  const overlay = el("overlay");
  overlay.innerHTML = html;
  overlay.hidden = false;
}

export function hideOverlay() { el("overlay").hidden = true; }

export function titleOverlay(unlocked, bestWave) {
  return `<div class="overlay-card"><h3>BANNER OF THE VERDANT RIFT</h3><h2>THORNLIGHT TACTICS</h2>
  <p>Six heroes. Six missions. One Thornmother. Out-position bramble horrors on a readable grid:
  flank for bonus damage, hold hills for range, hide in forests, and read every foe's telegraphed intent before it strikes.</p>
  <div class="class-grid">
    <div><b>K · Thorn Knight</b> — Bramble Cleave hits all adjacent foes.</div>
    <div><b>R · Gale Ranger</b> — range 2–3, Piercing Gale shoots a whole line.</div>
    <div><b>P · Ember Pyromancer</b> — Cinderfall blasts 3×3 and Burns.</div>
    <div><b>C · Dawn Cleric</b> — Dawn Mend heals 14 and cleanses.</div>
    <div><b>S · Shade Rogue</b> — move 6, Shadowstep teleports to strike.</div>
    <div><b>W · Root Warden</b> — Verdant Ward shields all, stuns adjacent.</div>
  </div>
  <p class="small">Campaign progress: mission ${Math.min(unlocked + 1, 6)} of 6 unlocked · Best endless wave: ${bestWave}<br>
  Mouse or keyboard: click / arrows + Enter · Tab next hero · Q ability · Space wait · D danger zone</p>
  <div class="row"><button class="primary" data-act="start">▶ BEGIN MISSION 1</button>
  <button data-act="skirmish">SKIRMISH</button><button data-act="endless">ENDLESS WAVES</button></div></div>`;
}

export function briefingOverlay(mission) {
  return `<div class="overlay-card"><h3>MISSION BRIEFING</h3><h2>${esc(mission.name)}</h2>
  <p>${esc(mission.intro)}</p>
  <p><b>Objective:</b> ${esc(mission.objective)}<br><span class="small">Reward: ${esc(mission.reward)}</span></p>
  <p class="small">Blue tiles = move range · Red brackets = attack range · Foes announce intent under their sprite.
  Hover any foe for an exact damage forecast.</p>
  <div class="row"><button class="primary" data-act="deploy">▶ DEPLOY</button></div></div>`;
}

export function endOverlay(won, state, detail) {
  return `<div class="overlay-card"><h3>${won ? "THE BANNER STANDS" : "THE BANNER FALLS"}</h3>
  <h2>${won ? "VICTORY" : "DEFEAT"}</h2>
  <p>${esc(detail)}</p>
  <p class="reward-line">${won ? esc(state.mission.reward) : "Regroup and try another formation."}</p>
  <p class="small">Rounds: ${state.round} · Heroes standing: ${state.units.filter((u) => u.alive && u.side === "hero").length}/6 ·
  Foes felled: ${state.stats.kills} · Damage dealt: ${state.stats.dealt} · Healing: ${state.stats.healed}</p>
  <div class="row">${won && state.mode === "campaign" && state.missionIndex < 5
    ? `<button class="primary" data-act="next">▶ NEXT MISSION</button>` : ""}
  ${won && state.mode === "endless" ? `<button class="primary" data-act="next-wave">▶ NEXT WAVE</button>` : ""}
  <button data-act="retry">↻ RETRY</button><button data-act="title">TITLE</button></div></div>`;
}

export function helpOverlay() {
  return `<div class="overlay-card"><h3>HOW TO PLAY</h3><h2>FIELD MANUAL</h2>
  <p><b>Turn order</b> runs by SPD, fastest first — the gold chip acts now. On a hero's activation you may
  <b>move once and act once</b>, in either order. Blue tiles are move range, red brackets attack range.</p>
  <p><b>Forecast:</b> hover a foe to see exact damage, hit %, crit and counter. Forests give +2 DEF and −15% to be hit;
  hills give +1 ATK and +1 range; flanking (an ally beside the target) adds damage; shrines heal 4.</p>
  <p><b>Intent:</b> every foe announces its target under its sprite. Press <b>D</b> to paint the whole danger zone.
  Abilities have cooldowns — Cinderfall, Shadowstep and Verdant Ward turn whole fights.</p>
  <p class="small">Keys: Arrows/WASD cursor · Enter confirm · Tab next hero · A attack mode · Q ability · Space wait ·
  U undo move · D danger · M mute · H help · Esc cancel</p>
  <div class="row"><button class="primary" data-act="close">▶ BACK TO BATTLE</button></div></div>`;
}
