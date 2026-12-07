# Starfall Prospector — Space Exploration Game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mytlyy2026/makefun-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mytlyy2026/makefun-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starfall Prospector — pilot a survey ship across a seeded star map. Survey 5
gold-marked worlds in 3 minutes, or reach 1,500 points. Thrust burns fuel and
drift is free, so every route is a decision: scan worlds from range, land to
mine ore, refill fuel and recover data cores, and watch the discovery log —
charting a fuel world can reveal a hidden cache, and waking an ancient ruin
switches on a warp gate. Run dry and the mission ends.

## How to play

- **WASD / arrow keys** — thrust (with inertia and drift)
- **Click a planet** — scan it from within range (hold position while the ring fills)
- **E** — land on a nearby world to harvest what it holds
- **Q** — warp, when standing near an active warp gate
- **P** — pause · **Enter / click** — launch, restart

The HUD always shows fuel, ore, data, score, targets and the mission clock;
the discovery log on the right records every scan, landing and discovery.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no install, no network, keyboard and mouse.
`?seed=N` fixes the star map; `?shot=start|play|scan|end&seed=1` stages a
deterministic screenshot scene.

## Layout

- `game/index.html` — the page (canvas + status line, no external requests)
- `game/src/config.js` — tuning numbers and colours
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/world.js` — star map generation and mission rules
- `game/src/input.js` — keyboard + mouse
- `game/src/render.js` — canvas drawing: map, ship, HUD, log, screens
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=…`)
- `game/src/main.js` — boot and the fixed-step game loop
- `main.ts` — builds `/output` (`game/`, `screenshots/`, `dossier.json`)
- `serve.ts` — tiny local static server for `game/`
- `shots.json` — the four screenshot scenes
- `screenshots/` — 1-cover, 2-play, 3-scan, 4-end (1280×860 JPEG)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
