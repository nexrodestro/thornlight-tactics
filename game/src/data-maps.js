// data-maps.js — the six campaign missions of Thornlight Tactics, plus terrain rules.
// Terrain glyphs: . plain  F forest  H hill  W water  R rock  S shrine  = bridge
// Every map is 12x7 so the whole battlefield, both armies and the turn order
// are readable in one glance — no scrolling, no hidden corners.

export const MAP_W = 12;
export const MAP_H = 7;

export const TERRAIN = {
  ".": { name: "Plain",  cost: 1, defBonus: 0, dodge: 0,  blocksMove: false, blocksSight: false },
  "F": { name: "Forest", cost: 2, defBonus: 2, dodge: 15, blocksMove: false, blocksSight: false },
  "H": { name: "Hill",   cost: 2, defBonus: 1, dodge: 5,  blocksMove: false, blocksSight: false, atkBonus: 1, rangeBonus: 1 },
  "W": { name: "Water",  cost: 99, defBonus: 0, dodge: 0, blocksMove: true,  blocksSight: false },
  "R": { name: "Rock",   cost: 99, defBonus: 0, dodge: 0, blocksMove: true,  blocksSight: true },
  "S": { name: "Shrine", cost: 1, defBonus: 1, dodge: 0,  blocksMove: false, blocksSight: false, heal: 4 },
  "=": { name: "Bridge", cost: 1, defBonus: 0, dodge: 0,  blocksMove: false, blocksSight: false },
};

export const THEMES = {
  verdant: { plainA: "#4a7c43", plainB: "#426f3b", forest: "#2e5c34", hill: "#8a7a4a", water: "#2b6ea8", rock: "#6d6a63", sky: "#bfe3ff" },
  marsh:   { plainA: "#4d7a5c", plainB: "#436b50", forest: "#2c5540", hill: "#7d7a52", water: "#256b7a", rock: "#5f6a60", sky: "#cfe8d8" },
  ash:     { plainA: "#6b5a4a", plainB: "#5f4f40", forest: "#4a4038", hill: "#9a7a52", water: "#3d5a6e", rock: "#4c4640", sky: "#ffd9b0" },
  frost:   { plainA: "#a8c4d4", plainB: "#97b5c8", forest: "#4a6e7c", hill: "#c9d6de", water: "#3d7ea8", rock: "#7c8a94", sky: "#eaf6ff" },
  ember:   { plainA: "#5c4438", plainB: "#503a30", forest: "#3d2f28", hill: "#8a5a3d", water: "#7a3d22", rock: "#3a3230", sky: "#ffc9a3" },
  throne:  { plainA: "#3d4a5c", plainB: "#344154", forest: "#2c3a4a", hill: "#6e5a7c", water: "#2b4a7a", rock: "#2a2f3a", sky: "#d8c9ff" },
};

const HERO_SPAWNS = [[1, 1], [1, 3], [0, 2], [0, 4], [2, 5], [1, 5]];
export const HERO_ORDER = ["knight", "ranger", "pyromancer", "cleric", "rogue", "warden"];

export const MISSIONS = [
  {
    id: "m1", name: "1 · The Broken Ford", theme: "verdant",
    objective: "Defeat every foe", reward: "Unlocks Gale Ranger drill (+1 level party)",
    intro: "Bramble husks hold the ford. Cross the bridge, use the forest cover, and flank them — a foe with your allies on two sides takes +4 damage.",
    terrain: [
      "..F...W..F..",
      ".F....W.....",
      "....F.=.F...",
      ".H....=.H.F.",
      "....F.=.F...",
      ".F....W...F.",
      "..F.S.W..F..",
    ],
    heroes: HERO_SPAWNS,
    foes: [["husk", 8, 2], ["husk", 9, 4], ["spitter", 10, 3], ["husk", 8, 5], ["lancer", 10, 1]],
  },
  {
    id: "m2", name: "2 · Mire of Bells", theme: "marsh",
    objective: "Kill the Shaman first", reward: "Party +1 level",
    intro: "A mire shaman mends its kin every turn. Dive it with Vex's Shadowstep or burn the cluster with Cinderfall before it out-heals you.",
    terrain: [
      ".F..W...F...",
      "...FW.F..H..",
      ".H..W...F.S.",
      "..F.==..F...",
      ".F..W.R..F..",
      "...FW...H...",
      ".S..W..F....",
    ],
    heroes: HERO_SPAWNS,
    foes: [["husk", 7, 3], ["shaman", 10, 3], ["spitter", 9, 1], ["spitter", 9, 5], ["husk", 8, 5], ["wraith", 10, 0]],
  },
  {
    id: "m3", name: "3 · Ashen Causeway", theme: "ash",
    objective: "Kite the Cinder Brute", reward: "Party +1 level",
    intro: "A cinder brute blocks the causeway. Kite it: it moves only 3, so strike from range, root it with Verdant Ward, and never end a turn beside it twice.",
    terrain: [
      "..R...H..R..",
      ".F..R....F..",
      "....==..H...",
      ".H..==.R....",
      "....==..F.H.",
      ".F..R....F..",
      "..R..S.H.R..",
    ],
    heroes: HERO_SPAWNS,
    foes: [["brute", 8, 3], ["lancer", 9, 2], ["lancer", 9, 4], ["spitter", 10, 3], ["husk", 7, 1], ["husk", 7, 5]],
  },
  {
    id: "m4", name: "4 · Frostmere Watch", theme: "frost",
    objective: "Hold the hills", reward: "Party +1 level",
    intro: "Wraiths race across the ice. Hills grant +1 range: park Ysolde and Kael up high and delete them before their crits land.",
    terrain: [
      ".H..F...H...",
      "...F..R..F..",
      ".F...WW...H.",
      "..H..==..F..",
      ".F...WW...F.",
      "...F..R..H..",
      ".S..H...F...",
    ],
    heroes: HERO_SPAWNS,
    foes: [["wraith", 9, 1], ["wraith", 9, 5], ["lancer", 8, 3], ["shaman", 10, 3], ["spitter", 10, 0], ["husk", 8, 2], ["husk", 8, 4]],
  },
  {
    id: "m5", name: "5 · Ember Hollow", theme: "ember",
    objective: "Survive the burning hollow", reward: "Party +1 level",
    intro: "Two brutes and a shaman in a burning hollow. Spread out so Cinderfall is yours alone, shield with the Warden, and focus one brute at a time.",
    terrain: [
      "..F.R...F...",
      ".H....H..R..",
      "...F.WW.F...",
      ".F...==...H.",
      "...F.WW.F...",
      ".H....H..F..",
      "..S.R...S...",
    ],
    heroes: HERO_SPAWNS,
    foes: [["brute", 8, 2], ["brute", 8, 4], ["shaman", 10, 3], ["wraith", 9, 0], ["spitter", 10, 6], ["lancer", 9, 3]],
  },
  {
    id: "m6", name: "6 · Throne of Thorns", theme: "throne",
    objective: "Slay the Thornmother", reward: "Campaign complete — the rift closes",
    intro: "The Thornmother herself: 78 HP, a two-tile reach, and husks sprout from her roots at half health. Save every ability for the final push.",
    terrain: [
      ".F..R..R..F.",
      "...H....H...",
      ".F..F..F..F.",
      "..S...S...S.",
      ".F..F..F..F.",
      "...H....H...",
      ".F..R..R..F.",
    ],
    heroes: HERO_SPAWNS,
    foes: [["boss", 9, 3], ["lancer", 8, 2], ["lancer", 8, 4], ["shaman", 10, 1], ["spitter", 10, 5], ["wraith", 8, 0], ["wraith", 8, 6]],
  },
];

export function terrainAt(mission, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return "R";
  return mission.terrain[y][x] || ".";
}

export function terrainInfo(mission, x, y) {
  return TERRAIN[terrainAt(mission, x, y)] || TERRAIN["."];
}

// Deterministic skirmish map from a seed: same seed, same battlefield.
export function skirmishMission(seed) {
  let s = seed >>> 0 || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const themes = Object.keys(THEMES);
  const rows = [];
  for (let y = 0; y < MAP_H; y++) {
    let row = "";
    for (let x = 0; x < MAP_W; x++) {
      const r = rnd();
      if (x < 3 || x > 8) row += r < 0.14 ? "F" : r < 0.2 ? "H" : ".";
      else row += r < 0.16 ? "F" : r < 0.24 ? "H" : r < 0.3 ? "R" : r < 0.35 ? "W" : ".";
    }
    rows.push(row);
  }
  rows[3] = rows[3].substring(0, 5) + "S" + rows[3].substring(6);
  const kinds = ["husk", "spitter", "lancer", "wraith", "shaman", "brute"];
  const foes = [];
  const used = new Set();
  for (let i = 0; i < 7; i++) {
    let x = 8 + Math.floor(rnd() * 4), y = Math.floor(rnd() * MAP_H), guard = 0;
    while ((used.has(x + "," + y) || "WR".includes(rows[y][x])) && guard++ < 40) {
      x = 8 + Math.floor(rnd() * 4); y = Math.floor(rnd() * MAP_H);
    }
    used.add(x + "," + y);
    foes.push([kinds[Math.floor(rnd() * kinds.length)], x, y]);
  }
  return {
    id: "skirmish", name: "Skirmish · seed " + seed, theme: themes[seed % themes.length],
    objective: "Defeat every foe", reward: "Skirmish victory",
    intro: "A seeded battlefield. Same seed, same map — share it and race a friend.",
    terrain: rows, heroes: HERO_SPAWNS, foes,
  };
}

export function endlessMission(wave) {
  const base = MISSIONS[(wave - 1) % MISSIONS.length];
  const kinds = ["husk", "spitter", "lancer", "wraith", "shaman", "brute"];
  const foes = [];
  const count = Math.min(6 + wave, 10);
  for (let i = 0; i < count; i++) {
    foes.push([wave % 5 === 0 && i === 0 ? "boss" : kinds[(i + wave) % kinds.length],
      8 + (i % 4), (i * 2 + wave) % MAP_H]);
  }
  return { ...base, id: "endless", name: "Endless · Wave " + wave,
    objective: "Survive wave " + wave, reward: "Wave " + (wave + 1) + " approaches", foes };
}
