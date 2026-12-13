# Lantern Tide — 提灯夜钓

[![Make the best fishing game](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Rank](https://make.fun/badge/best-fishing-game-20261213-1200/bigmaster959-new/fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![Reward](https://make.fun/badge/best-fishing-game-20261213-1200/bigmaster959-new/fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

One lantern, one lake, one night. **Lantern Tide** is a complete browser
fishing game: you fish a moonlit lake from a wooden dock for 120 seconds,
from crescent moon to full moon to dawn, and everything you catch is counted,
valued and written into the night's log.

## How it plays

1. **Aim the light.** Moving the mouse (or finger) slides the lantern glow
   across the water. The shoal gathers where the light pools, so where you
   shine the lantern decides where the fish are.
2. **Cast.** Hold to charge the cast, release to throw. Power scales how far
   past your aim point the bobber lands — the white tick is the sweet spot.
3. **Wait and watch.** Nibbles dip the bobber; a real bite plunges it with a
   splash and a chime. Strike (click / tap / Space) inside the window or the
   fish is gone. Striking early scares it off too.
4. **Reel against the surge.** Hold to reel the fish in, but tension climbs —
   and when the fish surges, reeling hard will snap the line. Ease off, let
   the tension fall, then reel again. Tired fish come in faster.
5. **Count the night.** Every catch shows its species, weight and coin value,
   fills the 12-species fish dex, and builds a combo multiplier (up to ×3)
   for consecutive catches. At dawn the log settles the night: every fish,
   the total value, your best combo and a grade from E to S.

The lake itself changes while you fish: the **tide** rises and falls twice a
night (watch the waterline), the **moon** fattens toward mid-night, and both
drive how active the fish are and how likely the rare ones — Moonscale Bream,
Glassfin Trout, Starback Sturgeon and the legendary Comet Koi — are to bite.
Fireflies, mist, shooting stars and a synthesised WebAudio soundscape
(casts, splashes, bite chimes, reel clicks, catch fanfares, lapping water)
set the scene. No audio or image files: everything is drawn and synthesised
in code.

## Controls

- **Mouse / touch:** move to aim, hold to charge and to reel, release to cast
  and to ease off, click to strike.
- **Keyboard:** Space does everything the mouse button does; arrow keys / WASD
  nudge the aim; **L** (or Tab) opens the catch log & dex; **M** mutes;
  Esc closes the log.

## Run it

```sh
node serve.ts            # then open http://localhost:8080
```

Or simply open `game/index.html` in a browser — it is a static page with no
build step and no network requests. Screenshot scenes used for the entry
shots are `?shot=start`, `?shot=play`, `?shot=catch` and `?shot=log`
(see `shots.json`); each one drives the real game rules into that state.

`node main.ts` (with `MAKEFUN_OUTPUT_DIR` set locally) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` for the
make.fun bounty.

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — constants and the 12 original species
- `game/src/world.js` — game state and rules (casting, bites, reel fights,
  tide/moon, combos, dex, log, screenshot scenes)
- `game/src/render.js` — all Canvas drawing (scene, HUD, panels)
- `game/src/input.js` — pointer / touch / keyboard
- `game/src/audio.js` — WebAudio-synthesised sound
- `game/src/main.js` — boot and main loop
- `main.ts`, `serve.ts` — bounty entry program and local server
- `vendor/makefun-game.ts` — make.fun's dossier library, copied unmodified

Original concept, art, names and sounds, made for the make.fun
"Make the best fishing game" bounty. MIT licensed.
