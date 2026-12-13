# Thornlight Tactics — Banner of the Verdant Rift

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nexrodestro/thornlight-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nexrodestro/thornlight-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game for the desktop browser, built for
[make.fun's best turn-based tactics game competition](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
Static files only, no network requests, keyboard + mouse.

Six heroes — Thorn Knight, Gale Ranger, Ember Pyromancer, Dawn Cleric, Shade
Rogue, Root Warden — fight bramble horrors across six campaign missions, from
the Broken Ford to the Throne of Thorns and the Thornmother herself. Seeded
skirmishes and endless waves round out the modes.

## How it plays

- **Initiative turn order** by SPD, shown as chips across the top; the gold
  chip acts now. Each activation is one move + one action, in either order.
- **Readable ranges:** blue tiles are move range (Dijkstra over terrain costs),
  red brackets are attack range, orange is an armed ability's area.
- **Exact damage forecast** on hover: damage, hit %, crit %, counter, and the
  reasons — forest cover, hill bonus, flanking — before you commit.
- **Terrain that changes the plan:** forests (+2 DEF, −15% to be hit), hills
  (+1 ATK and range), shrines (heal 4), bridges, water and rock that block
  movement and sight.
- **Six abilities with cooldowns:** Bramble Cleave, Piercing Gale, Cinderfall
  (3×3 blast + Burning), Dawn Mend (heal + cleanse), Shadowstep (teleport
  strike), Verdant Ward (party shield + stun).
- **Telegraphed enemy intent** under every foe, a danger-zone overlay (`D`),
  status effects (Burn, Poison, Stun, Shield), enemy AI that flanks, kites,
  mends its wounded and focus-fires — and a boss who sprouts husks at half HP.
- **Modes & persistence:** 6-mission campaign with unlocks and party levels,
  seeded skirmish, endless waves; progress in `localStorage`. Synthesised
  WebAudio music and effects, no audio files.

Keys: arrows/WASD cursor · Enter confirm · Tab next hero · `Q` ability ·
Space wait · `U` undo move · `D` danger zone · `M` mute · `H` help · Esc cancel.
Clicking a foe auto-moves into range when a blue tile allows the strike.

## Layout

- `game/index.html` + `game/style.css` — page and panels
- `game/src/data-classes.js` — hero classes, enemy kinds, abilities, statuses
- `game/src/data-maps.js` — six missions, terrain rules, themes, skirmish/endless generators
- `game/src/engine-grid.js` — movement ranges, paths, sight lines, initiative
- `game/src/engine-combat.js` — forecasts, hit/crit resolution, status ticks
- `game/src/engine-ai.js` — enemy planning and telegraphed intent
- `game/src/render-board.js` — canvas battlefield, unit silhouettes, overlays
- `game/src/render-ui.js` — initiative strip, forecast card, log, overlays
- `game/src/audio-synth.js` — WebAudio music and effects
- `game/src/game-main.js` — state machine, input, modes, screenshot scenes, bot demo
- `main.ts` — Node 22 hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — make.fun kit library, unchanged
- `screenshots/` — four 1280×480 real renders (`?shot=1..4` scenes of the game itself)

## Run it

```sh
node serve.ts            # http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source: https://github.com/nexrodestro/thornlight-tactics ·
Competition: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

Screenshots: `1-mire-of-bells-forecast.jpg` (move/attack ranges + forecast),
`2-throne-of-thorns-cinderfall.jpg` (boss + armed 3×3 ability),
`3-frostmere-danger-zone.jpg` (danger-zone overlay + intent),
`4-victory-thornmother-falls.jpg` (campaign victory).

## Verification

- Headless Chrome (CDP, viewport 1280×480) renders `?shot=1..4` with **0
  console errors**; the four screenshots in `screenshots/` are those renders
  (JPEG, each ≤ 256 KiB).
- Bot playtest (`?bot=1&mission=0` and `?bot=1&mission=5`): the built-in bot
  plays both sides and **wins mission 1 in round 5 and the Thornmother boss
  mission in round 8**, 0 console errors — battles start, resolve and end.
- `node --check` passes on every `game/src/*.js` module.
- Hand-in determinism: two `MAKEFUN_OUTPUT_DIR=… node main.ts` runs produce
  byte-identical `game/`, `screenshots/` and `dossier.json` (`diff -r` clean).

## License

MIT — see `LICENSE`.
