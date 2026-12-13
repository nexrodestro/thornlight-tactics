// data-classes.js — every hero class, enemy kind and ability in Thornlight Tactics.
// One clear job: the roster. Stats are tuned so positioning (flanking, hills,
// forests) swings fights more than raw numbers do.

export const HERO_CLASSES = {
  knight: {
    name: "Thorn Knight", short: "Knight", glyph: "K", color: "#57c7ff", accent: "#dff3ff",
    hp: 34, atk: 11, def: 5, move: 4, range: 1, minRange: 1, spd: 6,
    blurb: "Armoured anchor. Holds a choke point and punishes crowds.",
    ability: { id: "cleave", name: "Bramble Cleave", cd: 3, kind: "cleave", range: 1,
      desc: "Hit every adjacent foe for 80% damage." },
  },
  ranger: {
    name: "Gale Ranger", short: "Ranger", glyph: "R", color: "#7ee081", accent: "#eaffea",
    hp: 24, atk: 10, def: 2, move: 5, range: 3, minRange: 2, spd: 9,
    blurb: "Longbow skirmisher. Deadly from a hill, fragile up close.",
    ability: { id: "pierce", name: "Piercing Gale", cd: 3, kind: "pierce", range: 4,
      desc: "Shoot through a line: every foe in the row or column takes full damage." },
  },
  pyromancer: {
    name: "Ember Pyromancer", short: "Pyro", glyph: "P", color: "#ff7a45", accent: "#ffe3d3",
    hp: 22, atk: 12, def: 1, move: 4, range: 3, minRange: 1, spd: 7,
    blurb: "Fire artillery. Burns clustered foes out of cover.",
    ability: { id: "fireball", name: "Cinderfall", cd: 4, kind: "aoe", range: 3, radius: 1,
      desc: "Blast a 3x3 area for 9 damage and set foes Burning (3/turn)." },
  },
  cleric: {
    name: "Dawn Cleric", short: "Cleric", glyph: "C", color: "#f2c14e", accent: "#fff6da",
    hp: 26, atk: 8, def: 3, move: 4, range: 2, minRange: 1, spd: 5,
    blurb: "Healer and cleanser. Keeps the banner standing.",
    ability: { id: "mend", name: "Dawn Mend", cd: 3, kind: "heal", range: 3,
      desc: "Heal an ally for 14 and cleanse Burn, Poison and Stun." },
  },
  rogue: {
    name: "Shade Rogue", short: "Rogue", glyph: "S", color: "#c792ff", accent: "#f3e8ff",
    hp: 25, atk: 11, def: 2, move: 6, range: 1, minRange: 1, spd: 11,
    blurb: "Fastest blade on the field. Flanks for +4 and crits often.",
    ability: { id: "shadowstep", name: "Shadowstep", cd: 3, kind: "shadowstep", range: 4,
      desc: "Teleport beside a foe within 4 and strike it with +5 damage." },
  },
  warden: {
    name: "Root Warden", short: "Warden", glyph: "W", color: "#4fd8c8", accent: "#dcfffa",
    hp: 30, atk: 9, def: 4, move: 4, range: 2, minRange: 1, spd: 4,
    blurb: "Living bulwark. Roots foes and shields the whole party.",
    ability: { id: "ward", name: "Verdant Ward", cd: 4, kind: "ward", range: 0,
      desc: "Every ally gains a 8-point shield; adjacent foes are Stunned." },
  },
};

export const ENEMY_KINDS = {
  husk: {
    name: "Bramble Husk", short: "Husk", glyph: "h", color: "#9db380", accent: "#2c3a22",
    hp: 20, atk: 8, def: 2, move: 4, range: 1, minRange: 1, spd: 5,
    blurb: "Shambling thorn-shell. Slow, numerous, relentless.",
  },
  spitter: {
    name: "Venom Spitter", short: "Spitter", glyph: "v", color: "#b7e26b", accent: "#33401c",
    hp: 16, atk: 8, def: 1, move: 4, range: 3, minRange: 2, spd: 7, poisonOnHit: true,
    blurb: "Lobs venom from range. Its hits Poison (2/turn).",
  },
  brute: {
    name: "Cinder Brute", short: "Brute", glyph: "B", color: "#e05d44", accent: "#3d1a12",
    hp: 40, atk: 13, def: 4, move: 3, range: 1, minRange: 1, spd: 3,
    blurb: "A walking bonfire. Huge hits, easy to kite.",
  },
  shaman: {
    name: "Mire Shaman", short: "Shaman", glyph: "m", color: "#5d8fe0", accent: "#16263f",
    hp: 18, atk: 9, def: 1, move: 4, range: 3, minRange: 1, spd: 6, healsAllies: true,
    blurb: "Mends wounded kin and hexes heroes from afar.",
  },
  wraith: {
    name: "Gloom Wraith", short: "Wraith", glyph: "g", color: "#8f7fd8", accent: "#241b3d",
    hp: 18, atk: 11, def: 0, move: 6, range: 1, minRange: 1, spd: 10, critBonus: 15,
    blurb: "Fast and glassy. Crits often; focus it down first.",
  },
  lancer: {
    name: "Thorn Lancer", short: "Lancer", glyph: "l", color: "#d8b25d", accent: "#3d2f12",
    hp: 26, atk: 10, def: 3, move: 5, range: 2, minRange: 1, spd: 8,
    blurb: "Reaches over the front line with a two-tile lance.",
  },
  boss: {
    name: "The Thornmother", short: "Thornmother", glyph: "T", color: "#ff4d7a", accent: "#3d0f1e",
    hp: 78, atk: 14, def: 5, move: 3, range: 2, minRange: 1, spd: 6, boss: true,
    blurb: "Root of the rift. Burns the ground and summons husks at half health.",
  },
};

export const HERO_NAMES = {
  knight: "Ser Branna", ranger: "Ysolde", pyromancer: "Kael",
  cleric: "Mother Senn", rogue: "Vex", warden: "Old Tam",
};

export const STATUS_INFO = {
  burn:   { label: "Burning",  tick: 3, desc: "Takes 3 damage at turn start." },
  poison: { label: "Poisoned", tick: 2, desc: "Takes 2 damage at turn start." },
  stun:   { label: "Stunned",  tick: 0, desc: "Loses its next activation." },
  shield: { label: "Shielded", tick: 0, desc: "Absorbs damage before HP." },
};

export function classDef(unit) {
  return unit.side === "hero" ? HERO_CLASSES[unit.cls] : ENEMY_KINDS[unit.cls];
}

export function makeUnit(id, side, cls, x, y, level = 1) {
  const d = side === "hero" ? HERO_CLASSES[cls] : ENEMY_KINDS[cls];
  const bonus = side === "hero" ? (level - 1) : 0;
  return {
    id, side, cls, x, y, level,
    name: side === "hero" ? HERO_NAMES[cls] : d.name,
    maxHp: d.hp + bonus * 2, hp: d.hp + bonus * 2,
    atk: d.atk + Math.floor(bonus / 2), def: d.def, move: d.move,
    range: d.range, minRange: d.minRange, spd: d.spd,
    cd: 0, hasMoved: false, hasActed: false, alive: true,
    status: { burn: 0, poison: 0, stun: 0, shield: 0 },
    intent: "", summoned: false, phase: (id * 37) % 10 / 10,
  };
}
