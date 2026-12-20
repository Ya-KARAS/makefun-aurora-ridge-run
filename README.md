# Aurora Ridge Run

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Ya-KARAS/makefun-aurora-ridge-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Ya-KARAS/makefun-aurora-ridge-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Bounty: [Make the best flight game on make.fun](https://make.fun/bounty/best-flight-game-20261220-1200)

> "Eight rings over a dawn valley, one tank of fuel, and a short strip waiting at the far end."

A complete flight game in static files: lift off the valley strip at
dawn, thread eight aurora rings strung along the river, mind the
throttle — climb bleeds speed and full power drinks the tank — snag
golden fuel drums when the gauge runs low, ride the crosswind gusts,
then land slow, level and gentle on the far runway.

## Play

Open `game/index.html` in desktop Chrome. It plays offline with no
network requests.

- **W / S** — throttle up / down
- **A / D or ← →** — bank left / right
- **↑ / ↓** — climb / descend
- **Mouse** — steer toward the pointer (hold to pitch)
- **Shift** — air brake
- **P** pause · **M** mute · **R** restart

## Source layout

- `game/src/config.js` — course, rings, aircraft tuning, palette
- `game/src/world.js` — valley terrain, river, villages, wind model
- `game/src/render.js` — chase-view Canvas renderer: terrain bands,
  runways, rings, aircraft
- `game/src/hud.js` — compass, speed/altitude tapes, lit instrument
  panel, mission card, title and debrief screens
- `game/src/input.js` — keyboard and mouse intent
- `game/src/audio.js` — synthesised engine, wind and chimes (WebAudio)
- `game/src/main.js` — flight model, mission logic, screenshot poses
  (`?shot=start|play|end`)

## Hand-in

`node main.ts` copies `game/` and `screenshots/` to the output
directory (`MAKEFUN_OUTPUT_DIR`, default `/output`) and writes
`dossier.json` via `vendor/makefun-game.ts`.

MIT licensed — see `LICENSE`.
