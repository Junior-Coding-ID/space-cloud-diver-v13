[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Junior-Coding-ID/space-cloud-diver-v13/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Junior-Coding-ID/space-cloud-diver-v13/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# CLOUD DIVER: PRESSURE FRONT

A space exploration game for the make.fun bounty
[`best-space-exploration-game-20261204-1200`](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Dive probe **ASTR-01** through the storms of gas giant **Coriolis-7**: survey six
atmospheric sites, recover the **Dynamo Core** from the trench, and bring it
home to High Orbit before the 42-tick dive window closes.

## How to play

Open `game/index.html` in a desktop browser (or `node tests/serve.mjs`, then
http://127.0.0.1:8931/). No network, no build step, all files under `game/`.

- **Click** a neighbouring site on the cross-section to plan the hop.
- **Pick a current**: `[1]` RIDE (cheap fuel, hull risk), `[2]` CUT (faster
  window, less damage), `[3]` SHIELD (1 scan charge, zero hull damage).
- **`[Space]`** travel, **`[E]`** survey a site, **`[F]`** service once at the
  Cloud Shelf buoy (+20 fuel, +15 hull, −3 window).
- **`[M]`** mute, **`[R]`** restart. Arrow keys / Tab / WASD cycle neighbours.

## Win, lose, score

- **Win**: survey ≥ 4 sites (Storm Eye and Dynamo Trench mandatory), recover
  the Dynamo Core, and dock at High Orbit with hull left.
- **Lose**: hull breach, dive window expired outside orbit, or stranded with
  no legal move.
- **Score** = `100·S + 250·C + 150·R + 2·F + H + 10·Q + 5·W + B`
  (S sites, C core, R safe return, F/H/Q/W remainders, B = 50 efficiency
  bonus when fuel used ≤ 80 and hull damage ≤ 25).
- **Medals**: Efficient Diver, Safe Return, Window Keeper, Six-Layer Survey.

Reference routes (verified by `tests/sim-test.mjs`):

- **Route A — Safe Ascent** (all CUT, 5 sites): F6 H86 Q2 W3, score **1,033**.
- **Route B — Core Ejection** (4 sites, emergency ascent): F25 H75 Q2 W14,
  score **1,065**, three medals.

## Layout

- `main.ts` — hand-in program (Node 22, stdlib only): copies `game/` +
  `screenshots/` to `/output` and writes `dossier.json` via
  `vendor/makefun-game.ts` (kit copy, unchanged).
- `game/index.html`, `game/styles.css` — page shell.
- `game/src/config.js` — all numbers: sites, edge costs, medals.
- `game/src/engine.js` — deterministic rules, terminal order, score, BFS.
- `game/src/render.js` — Canvas 2D cross-section of Coriolis-7.
- `game/src/ui.js` — header, right panel, footer, result card.
- `game/src/input.js` — mouse + keyboard.
- `game/src/audio.js` — procedural WebAudio, offline.
- `game/src/shots-driver.js` — builds the 4 screenshot states from real
  engine play (`?shot=1..4`).
- `game/src/main.js` — entry point, animation loop.
- `tests/sim-test.mjs` — 94 assertions: determinism, both reference routes,
  window-0 boundary, three lose routes, unlocks/anti-exploit, service, BFS,
  shot states, hygiene.
- `tests/shoot.mjs` — headless Chromium capture of the 4 screenshots.
- `tests/grader-sim.mjs` — fresh-clone reproduction of `main.ts`.
- `tests/serve.mjs` — throwaway static server for local play.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
