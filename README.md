# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/tatsuyakenta77-arch/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/tatsuyakenta77-arch/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberwild — Survive the Wilds.** An original top-down survival game: a lone survivor in a seeded forest clearing, gathering wood, stone and berries by day, raising a campfire, shelter and walls, and holding off the wolves that hunt after dark. Health and hunger readouts, a small inventory, a day/night cycle that changes what is safe, and a clear goal — light the fire, raise the shelter, and outlast three nights. Win at the dawn of day four; fall, and the wild claims you. Synthesized sound effects, a lantern-lit night, and a camera that keeps the danger in view.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: every file the game loads is under `game/`. `main.ts` hands the entry in (it copies `game/` and `screenshots/` to `/output` and writes `dossier.json`).

## How to play

- **Goal:** build a campfire (1) and a shelter (2), then survive until the dawn of day 4.
- **Gather:** walk up to a tree, rock or berry bush and hold Click (or Space) to harvest — trees give wood, rocks give stone, bushes give berries.
- **Eat:** press E to eat a berry and restore hunger. Hunger at zero drains health.
- **Build:** press 1 (campfire, 5 wood + 3 stone), 2 (shelter, 8 wood) or 3 (wall, 2 wood), then click to place. A campfire lights the night, scares wolves off, and heals you beside it.
- **Fight:** click to swing the hatchet. Wolves come at night — two on the first night, more after. A wolf takes two solid hits.
- **Survive:** hunger drains all day; berries and the campfire's warmth are what keep you alive.

## Controls

- **WASD / arrows** move · **Click / Space** gather or fight · **E** eat a berry · **1** campfire · **2** shelter · **3** wall · **B / Esc** cancel build · **M** mute · **R** restart after the end

## Screenshots

`1-day.jpg` — gathering in daylight · `2-dusk.jpg` — the camp at dusk · `3-night.jpg` — wolves at the firelight · `4-dawn.jpg` — the dawn of day four. All four are real renders of this game's own code in a desktop browser (`?shot=day|dusk|night|dawn&seed=7`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
