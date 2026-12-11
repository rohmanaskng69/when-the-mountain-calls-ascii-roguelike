# when-the-mountain-calls-ascii-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rohmanaskng69/when-the-mountain-calls-ascii-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rohmanaskng69/when-the-mountain-calls-ascii-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

When the Mountain Calls — an original ASCII roguelike in the desktop browser. One adventurer (@) crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time. Each seed sets a single quest: recover the Sun Relic, break the Frost Curse, or drive out the beast. A true clue points the way, the gear you find (rope, torch, crampons, cloak) gets you past the danger, and the pass is changed when you turn back through it. Death ends the run.

## Run it

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080 — no build step, no network, no assets to download. `?seed=N` fixes the run (`?seed=1042` is the staged seed); `?shot=start|play|return|end` stages a deterministic scene for screenshots.

## How to play

- **Move:** arrows / WASD / HJKL — one keypress is one turn, then every enemy takes its turn. Bump a foe to fight it.
- **`.`** wait a turn · **G** take what is underfoot · **T** burn a torch to rout beasts · **R** fall back toward the way down · **?** help.
- **Quest:** read the carved stone in Region 2 — it tells the truth. A scratched sign in Region 3 lies.
- **Gear gates danger:** rope crosses the chasm (Region 7), torch lights the dark hollow (Region 6), crampons climb the ice fall (Region 5), cloak beats the blizzard (Region 8). Each gear is also a combat verb: torch routs beasts, rope rings the bell, crampons hold you on ice, cloak adds warmth.
- **The return:** finish the quest and the mountain answers — rockfall seals the old way, a new shortcut opens, and the pass must be re-read.
- **Death** ends the run with a full outcome report: cause, seed, quest, clue, regions reached, gear, turns, foes slain.

## Screenshots

Four real renders of the game (1280×480, seed 1042), staged by an autopilot playing the actual rules — no hand-placed states:

1. `1-cover.jpg` — title screen over Pine Gate: quest, legend, gear-gating.
2. `2-encounter.jpg` — the signature ordinary encounter: a crag wolf blocks the 1-wide Goat Track corridor, a second wolf closes in, and the choice line reads *F fight · T burn torch · R fall back*.
3. `3-return.jpg` — the changed return: Shrine Ruin after the quest, rockfall sealing the old corridor, the `+` shortcut open, `[CHANGED]` in the header.
4. `4-end.jpg` — the outcome report: death by a named cause, with seed, quest, clue, regions, gear, turns and foes slain.

Reproduce them with `shots.json` (beside `screenshots/`) and the `?shot=` scenes in `game/src/shots.js`.

## Structure

- `main.ts` — the program the grader runs: copies `game/` + `screenshots/` to `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with the kit's `buildDossier`.
- `game/index.html` + `game/src/` — the game itself, static files only:
  - `config.js` — tuning numbers, colours, regions, quests, gear.
  - `random.js` — seeded RNG (mulberry32), one stream per concern.
  - `pass.js` — seeded generation of the 9 regions, spine + branches, flood-fill connectivity proof.
  - `world.js` — rules and state only (movement, turns, combat, warmth, gear gates, rockfall, death/victory).
  - `input.js` — keyboard input, one keypress per turn.
  - `render.js` — Canvas 2D drawing only; title / play / help / outcome screens.
  - `shots.js` — the four deterministic `?shot=` scenes, staged by an autopilot playing the real rules.
  - `main.js` — boot + game loop + `?seed=` / `?shot=` parsing.
- `screenshots/` — four real renders of the game (1280×480): title, the corridor-wolf encounter, the changed return, the outcome report.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

Original work: no forks or ports of existing roguelikes, no borrowed art — every glyph is drawn by this code.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4fje7s7t&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
