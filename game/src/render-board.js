// render-board.js — paints the battlefield on canvas: themed terrain, range
// overlays that never hide the board, distinct unit silhouettes per class,
// HP bars, status pips, telegraphed intent labels and floating combat text.

import { MAP_W, MAP_H, THEMES, terrainAt } from "./data-maps.js";
import { classDef } from "./data-classes.js";
import { key } from "./engine-grid.js";

export const TILE = 60;

function seeded(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634) >>> 0;
  h = Math.imul(h ^ (h >> 13), 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawTerrainTile(ctx, mission, x, y, time) {
  const theme = THEMES[mission.theme];
  const kind = terrainAt(mission, x, y);
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = (x + y) % 2 === 0 ? theme.plainA : theme.plainB;
  ctx.fillRect(px, py, TILE, TILE);
  // grass / ground speckle, deterministic per tile
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  for (let i = 0; i < 5; i++) {
    const sx = px + 6 + seeded(x, y, i) * 48, sy = py + 6 + seeded(y, x, i + 9) * 48;
    ctx.fillRect(sx, sy, 3, 2);
  }
  if (kind === "F") {
    ctx.fillStyle = theme.forest;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.globalAlpha = 1;
    for (const [ox, oy, s] of [[18, 22, 15], [40, 16, 12], [30, 40, 14]]) {
      ctx.fillStyle = "#4a3421";
      ctx.fillRect(px + ox - 2, py + oy + s - 4, 4, 9);
      ctx.fillStyle = "#1f4d2a";
      ctx.beginPath(); ctx.moveTo(px + ox, py + oy - s); ctx.lineTo(px + ox - s * 0.75, py + oy + s); ctx.lineTo(px + ox + s * 0.75, py + oy + s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(126,224,129,0.5)";
      ctx.beginPath(); ctx.moveTo(px + ox, py + oy - s); ctx.lineTo(px + ox - s * 0.4, py + oy + s * 0.3); ctx.lineTo(px + ox + s * 0.15, py + oy + s * 0.3); ctx.closePath(); ctx.fill();
    }
  } else if (kind === "H") {
    ctx.fillStyle = theme.hill;
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 52); ctx.lineTo(px + 30, py + 10); ctx.lineTo(px + 56, py + 52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.moveTo(px + 30, py + 10); ctx.lineTo(px + 21, py + 25); ctx.lineTo(px + 27, py + 22); ctx.lineTo(px + 33, py + 27); ctx.lineTo(px + 39, py + 25); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px + 14, py + 40); ctx.lineTo(px + 46, py + 40); ctx.stroke();
  } else if (kind === "W") {
    const grad = ctx.createLinearGradient(px, py, px, py + TILE);
    grad.addColorStop(0, theme.water); grad.addColorStop(1, "#173d5c");
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = "rgba(220,245,255,0.65)"; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 16 + Math.sin(time / 700 + x + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + 20, wy - 5, px + 32, wy);
      ctx.quadraticCurveTo(px + 44, wy + 5, px + 53, wy);
      ctx.stroke();
    }
  } else if (kind === "=") {
    ctx.fillStyle = "#2b6ea8"; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = "#8a613c"; ctx.fillRect(px, py + 8, TILE, 44);
    ctx.fillStyle = "#a87a4c";
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 3 + i * 12, py + 10, 9, 40);
    ctx.fillStyle = "#5e4026"; ctx.fillRect(px, py + 6, TILE, 5); ctx.fillRect(px, py + 49, TILE, 5);
  } else if (kind === "R") {
    ctx.fillStyle = theme.rock;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 52); ctx.lineTo(px + 14, py + 22); ctx.lineTo(px + 30, py + 8);
    ctx.lineTo(px + 47, py + 18); ctx.lineTo(px + 53, py + 52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.beginPath();
    ctx.moveTo(px + 30, py + 8); ctx.lineTo(px + 20, py + 34); ctx.lineTo(px + 36, py + 34); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px + 24, py + 30); ctx.lineTo(px + 34, py + 44); ctx.stroke();
  } else if (kind === "S") {
    ctx.fillStyle = "rgba(255,233,163,0.35)"; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = "#f2c14e"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(px + 30, py + 30, 19, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(px + 30, py + 30, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffe9a3";
    ctx.save(); ctx.translate(px + 30, py + 30); ctx.rotate(Math.PI / 4); ctx.fillRect(-6, -6, 12, 12); ctx.restore();
    ctx.font = "bold 10px Georgia"; ctx.textAlign = "center"; ctx.fillStyle = "#5e4a10";
    ctx.fillText("+4", px + 30, py + 55);
  }
  ctx.strokeStyle = "rgba(8,20,12,0.4)"; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawOverlays(ctx, state) {
  const { moveTiles, attackSet, abilitySet, dangerSet, cursor, pathPreview } = state;
  if (dangerSet) {
    ctx.fillStyle = "rgba(255,60,60,0.20)";
    for (const k of dangerSet) {
      const [x, y] = k.split(",").map(Number);
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  if (moveTiles) {
    for (const node of moveTiles.values()) {
      const px = node.x * TILE, py = node.y * TILE;
      ctx.fillStyle = "rgba(87,199,255,0.20)";
      roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8); ctx.fill();
      ctx.strokeStyle = "rgba(180,235,255,0.9)"; ctx.lineWidth = 1.6;
      roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (attackSet) {
    for (const k of attackSet) {
      const [x, y] = k.split(",").map(Number);
      const px = x * TILE, py = y * TILE;
      ctx.fillStyle = "rgba(255,70,60,0.09)";
      roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8); ctx.fill();
      ctx.strokeStyle = "rgba(255,110,90,0.95)"; ctx.lineWidth = 2;
      const c = 11;
      for (const [cx, cy, dx, dy] of [[px + 4, py + 4, 1, 1], [px + TILE - 4, py + 4, -1, 1], [px + 4, py + TILE - 4, 1, -1], [px + TILE - 4, py + TILE - 4, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c); ctx.stroke();
      }
    }
  }
  if (abilitySet) {
    for (const t of abilitySet) {
      const px = t.x * TILE, py = t.y * TILE;
      ctx.fillStyle = "rgba(255,150,50,0.42)";
      roundRect(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 8); ctx.fill();
      ctx.strokeStyle = "#ffd28a"; ctx.lineWidth = 2.2;
      roundRect(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 8); ctx.stroke();
    }
  }
  if (pathPreview && pathPreview.length) {
    ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 3; ctx.setLineDash([2, 7]);
    ctx.beginPath();
    pathPreview.forEach((p, i) => {
      const cx = p.x * TILE + TILE / 2, cy = p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (cursor) {
    const px = cursor.x * TILE, py = cursor.y * TILE;
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.6;
    roundRect(ctx, px + 1.5, py + 1.5, TILE - 3, TILE - 3, 7); ctx.stroke();
    ctx.strokeStyle = "rgba(242,193,78,0.95)"; ctx.lineWidth = 1.2;
    roundRect(ctx, px + 5, py + 5, TILE - 10, TILE - 10, 5); ctx.stroke();
  }
}

// Distinct silhouettes: shield+sword, bow, flame staff, sun mace, twin daggers,
// antler ward; foes get thorns, spines, horns, hoods and the Thornmother's crown.
function drawUnitFigure(ctx, unit, cx, cy, scale, time) {
  const def = classDef(unit);
  const bob = Math.sin(time / 480 + unit.phase * 6.28) * 1.6;
  const y = cy + bob;
  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(scale, scale);
  // shadow + team ring
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(0, 20 - bob, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === "hero" ? "#57c7ff" : "#ff5d5d";
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(0, 19 - bob, 18, 6, 0, 0, Math.PI * 2); ctx.stroke();
  // body cloak
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.moveTo(-13, 18); ctx.quadraticCurveTo(-15, -4, -7, -12);
  ctx.lineTo(7, -12); ctx.quadraticCurveTo(15, -4, 13, 18);
  ctx.quadraticCurveTo(0, 22, -13, 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(7, -12); ctx.quadraticCurveTo(15, -4, 13, 18);
  ctx.quadraticCurveTo(6, 20, 0, 19); ctx.closePath(); ctx.fill();
  // head
  ctx.fillStyle = unit.side === "hero" ? "#f2cfa8" : def.accent;
  ctx.beginPath(); ctx.arc(0, -17, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#1c2418";
  ctx.beginPath(); ctx.arc(-3, -18, 1.5, 0, Math.PI * 2); ctx.arc(3, -18, 1.5, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = def.accent; ctx.fillStyle = def.accent; ctx.lineWidth = 2.6; ctx.lineCap = "round";
  const cls = unit.cls;
  if (cls === "knight") {
    ctx.fillStyle = "#dfe9f2"; // helm plume + shield
    ctx.beginPath(); ctx.moveTo(-8, -22); ctx.quadraticCurveTo(0, -34, 9, -23); ctx.lineTo(4, -20); ctx.lineTo(-4, -20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2b6ea8";
    ctx.beginPath(); ctx.moveTo(-19, -8); ctx.lineTo(-9, -8); ctx.lineTo(-9, 6); ctx.quadraticCurveTo(-14, 14, -19, 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#ffe9a3"; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = "#eef4fa"; ctx.lineWidth = 3.4; // sword
    ctx.beginPath(); ctx.moveTo(13, 4); ctx.lineTo(23, -14); ctx.stroke();
  } else if (cls === "ranger") {
    ctx.strokeStyle = "#7a4a26"; ctx.lineWidth = 3; // bow
    ctx.beginPath(); ctx.arc(14, -2, 15, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(19.5, -15.5); ctx.lineTo(19.5, 11.5); ctx.stroke();
    ctx.fillStyle = "#2e6b3e"; // hood
    ctx.beginPath(); ctx.arc(0, -19, 10, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(6, -14); ctx.lineTo(-6, -14); ctx.closePath(); ctx.fill();
  } else if (cls === "pyromancer") {
    ctx.strokeStyle = "#6e4526"; ctx.lineWidth = 3.2; // staff
    ctx.beginPath(); ctx.moveTo(15, 16); ctx.lineTo(15, -18); ctx.stroke();
    const flick = 1 + Math.sin(time / 130 + unit.phase * 9) * 0.16;
    ctx.fillStyle = "#ff9a3d";
    ctx.beginPath(); ctx.ellipse(15, -24, 6 * flick, 9 * flick, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffe9a3";
    ctx.beginPath(); ctx.ellipse(15, -22, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#8a3d22"; // pointed hat
    ctx.beginPath(); ctx.moveTo(-10, -22); ctx.lineTo(3, -38); ctx.lineTo(10, -22); ctx.closePath(); ctx.fill();
  } else if (cls === "cleric") {
    ctx.strokeStyle = "#f2c14e"; ctx.lineWidth = 3; // sun mace
    ctx.beginPath(); ctx.moveTo(14, 14); ctx.lineTo(18, -12); ctx.stroke();
    ctx.fillStyle = "#ffe9a3";
    ctx.beginPath(); ctx.arc(18, -17, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#f2c14e"; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(18 + Math.cos(a) * 7.5, -17 + Math.sin(a) * 7.5);
      ctx.lineTo(18 + Math.cos(a) * 11, -17 + Math.sin(a) * 11); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,233,163,0.9)"; ctx.lineWidth = 2.2; // halo
    ctx.beginPath(); ctx.ellipse(0, -28, 9, 3, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (cls === "rogue") {
    ctx.fillStyle = "#3d2b52"; // deep hood
    ctx.beginPath(); ctx.arc(0, -18, 11, Math.PI * 0.9, Math.PI * 2.1); ctx.lineTo(7, -12); ctx.lineTo(-7, -12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#e8dcff"; ctx.lineWidth = 3; // twin daggers
    ctx.beginPath(); ctx.moveTo(-13, 2); ctx.lineTo(-22, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, 2); ctx.lineTo(22, -8); ctx.stroke();
  } else if (cls === "warden") {
    ctx.strokeStyle = "#d8c9a3"; ctx.lineWidth = 2.6; // antlers
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 6, -24); ctx.quadraticCurveTo(s * 15, -32, s * 17, -24);
      ctx.moveTo(s * 11, -29); ctx.lineTo(s * 16, -33); ctx.stroke();
    }
    ctx.strokeStyle = "#4a3421"; ctx.lineWidth = 3.4; // root staff
    ctx.beginPath(); ctx.moveTo(15, 17); ctx.quadraticCurveTo(11, 0, 15, -16); ctx.stroke();
    ctx.fillStyle = "#7ee081";
    ctx.beginPath(); ctx.arc(15, -19, 5, 0, Math.PI * 2); ctx.fill();
  } else if (cls === "boss") {
    ctx.strokeStyle = "#2c4a2a"; ctx.lineWidth = 3.4; // thorn crown
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 6, -24); ctx.lineTo(i * 8, -38 - (2 - Math.abs(i)) * 3); ctx.stroke();
    }
    ctx.fillStyle = "#ff4d7a";
    ctx.beginPath(); ctx.arc(0, -27, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#2c4a2a"; ctx.lineWidth = 3;
    for (const s of [-1, 1]) { // vine arms
      ctx.beginPath(); ctx.moveTo(s * 12, -2); ctx.quadraticCurveTo(s * 24, 2, s * 21, 14); ctx.stroke();
    }
  } else {
    // generic foe: thorn spines + claws, colour-coded per kind
    ctx.strokeStyle = def.accent; ctx.lineWidth = 2.8;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(i * 7, -23); ctx.lineTo(i * 9, -33); ctx.stroke();
    }
    ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 13, 0); ctx.lineTo(s * 21, 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 21, 8); ctx.lineTo(s * 24, 3); ctx.stroke();
    }
    if (cls === "spitter") {
      ctx.fillStyle = "#b7e26b";
      ctx.beginPath(); ctx.arc(0, -11, 4, 0, Math.PI * 2); ctx.fill();
    }
    if (cls === "lancer") {
      ctx.strokeStyle = "#d8c9a3"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(24, -20); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawUnitOverhead(ctx, unit, state) {
  const px = unit.x * TILE, py = unit.y * TILE;
  const isActive = state.activeId === unit.id;
  if (isActive) {
    const pulse = 0.65 + Math.sin(state.time / 220) * 0.35;
    ctx.strokeStyle = "rgba(242,193,78," + pulse + ")"; ctx.lineWidth = 3.2;
    roundRect(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 9); ctx.stroke();
    ctx.fillStyle = "#f2c14e";
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 - 7, py - 1); ctx.lineTo(px + TILE / 2 + 7, py - 1); ctx.lineTo(px + TILE / 2, py + 8);
    ctx.closePath(); ctx.fill();
  }
  if (unit.side === "foe" && state.attackSet && state.attackSet.has(key(unit.x, unit.y))) {
    ctx.strokeStyle = "#ff3b30"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 24, 0, Math.PI * 2); ctx.stroke();
  }
  // HP bar + numbers
  const w = 46, hx = px + (TILE - w) / 2, hy = py + TILE - 11;
  ctx.fillStyle = "rgba(0,0,0,0.72)";
  roundRect(ctx, hx - 1, hy - 1, w + 2, 9, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.side === "hero" ? (frac > 0.35 ? "#57c95e" : "#f2c14e") : "#e04a3a";
  if (frac > 0) { roundRect(ctx, hx, hy, w * frac, 7, 3.5); ctx.fill(); }
  if (unit.status.shield > 0) {
    ctx.fillStyle = "rgba(120,205,255,0.85)";
    roundRect(ctx, hx, hy - 4, w * Math.min(1, unit.status.shield / unit.maxHp), 3.4, 2); ctx.fill();
  }
  ctx.font = "bold 10.5px Georgia"; ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "rgba(0,0,0,0.85)"; ctx.lineWidth = 3;
  const hpText = unit.hp + "/" + unit.maxHp;
  ctx.strokeText(hpText, px + TILE / 2, hy + 7.5);
  ctx.fillText(hpText, px + TILE / 2, hy + 7.5);
  // class glyph chip
  const def = classDef(unit);
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.arc(px + 11, py + 11, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "#14210f"; ctx.font = "bold 11px Georgia";
  ctx.fillText(def.glyph, px + 11, py + 15);
  // status pips
  const pips = [];
  if (unit.status.burn > 0) pips.push(["BURN", "#ff7a45"]);
  if (unit.status.poison > 0) pips.push(["PSN", "#7ee081"]);
  if (unit.status.stun > 0) pips.push(["STUN", "#f2c14e"]);
  pips.forEach(([label, color], i) => {
    ctx.font = "bold 8.5px Georgia";
    const tw = ctx.measureText(label).width + 7;
    ctx.fillStyle = "rgba(0,0,0,0.75)";
    roundRect(ctx, px + TILE - tw - 2, py + 2 + i * 13, tw, 11, 5); ctx.fill();
    ctx.fillStyle = color; ctx.textAlign = "center";
    ctx.fillText(label, px + TILE - tw / 2 - 2, py + 10.5 + i * 13);
  });
  // telegraphed intent under foes (small, readable, never covering the sprite)
  if (unit.side === "foe" && unit.intent && state.showIntents) {
    ctx.font = "italic bold 10px Georgia";
    const label = "▸ " + unit.intent.replace("strike ", "⚔ ").replace("shoot ", "➶ ").replace("mend ", "+ ");
    const tw = Math.min(96, ctx.measureText(label).width + 9);
    ctx.fillStyle = "rgba(40,8,8,0.82)";
    roundRect(ctx, px + TILE / 2 - tw / 2, py + TILE - 24, tw, 12.5, 6); ctx.fill();
    ctx.fillStyle = "#ffb3b3"; ctx.textAlign = "center";
    ctx.fillText(label, px + TILE / 2, py + TILE - 14.5, tw - 4);
  }
}

export function drawBoard(ctx, state) {
  const { mission, units, floaters, time } = state;
  ctx.clearRect(0, 0, MAP_W * TILE, MAP_H * TILE);
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) drawTerrainTile(ctx, mission, x, y, time);
  }
  drawOverlays(ctx, state);
  const sorted = [...units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const scale = classDef(unit).boss ? 1.28 : 1;
    drawUnitFigure(ctx, unit, unit.x * TILE + TILE / 2, unit.y * TILE + TILE / 2 + 2, scale, time);
  }
  for (const unit of sorted) drawUnitOverhead(ctx, unit, state);
  for (const f of floaters || []) {
    const age = (time - f.born) / 1300;
    if (age < 0 || age > 1) continue;
    ctx.globalAlpha = 1 - age * age;
    ctx.font = "bold 17px Georgia"; ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(0,0,0,0.9)"; ctx.lineWidth = 4;
    const fx = f.x * TILE + TILE / 2, fy = f.y * TILE + 16 - age * 26;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
    ctx.globalAlpha = 1;
  }
  // vignette frame
  const grad = ctx.createRadialGradient(360, 210, 240, 360, 210, 520);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,0.34)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, MAP_W * TILE, MAP_H * TILE);
}
