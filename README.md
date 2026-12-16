[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/vu4292361-hub/twin-market-spot-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/vu4292361-hub/twin-market-spot-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

# 🏮 TWIN MARKET — Spot the Difference

A complete, original spot-the-difference game built for the make.fun
"best spot the difference game" bounty. Two market scenes sit side by
side — the **Original** and its **Twin** — and the twin is quietly
wrong in a handful of places. A lantern changed colour. A crate
vanished. The cat moved. Find them all.

## The campaign

Six seeded, procedurally painted markets, each hiding more
differences than the last — **5 → 6 → 7 → 8 → 10 → 12**, 48 in a
full run:

1. **Morning Stalls** — first light over the awnings
2. **Harbor Market** — sea air and gulls
3. **Paper Lantern Row** — strings of lanterns overhead
4. **Night Bazaar** — the same street after dark, lamps lit
5. **Snow Fair** — a white morning, red roofs
6. **Dawn Observatory Fair** — the hardest twin of all

## How it plays

- **Click either picture** to mark a difference; a red ring lands on
  **both** panels at once and the **Remaining** counter drops.
- **Six mutation kinds**: recolor, vanish, flip, count, shift, grow —
  differences are spread apart so one click can never claim two.
- **Streak scoring**: consecutive finds pay 100, 125, 150…; a miss
  costs 15 and breaks the streak; clearing fast earns a time bonus.
- **Three hints per level**: a golden ring pulses near one remaining
  difference, for −40 points.
- **Keyboard play**: arrow keys move the dashed ring (Shift for big
  steps), Enter marks, H hints.
- **Sound**: WebAudio-synthesised chimes, no audio files. Toggle in
  the header.
- Level select, restart, timer and a victory card round it out.

## Tech

- `game/` — plain static files (`index.html`, `style.css`, `main.js`).
  Every scene is drawn with canvas paths from a seeded RNG: no
  images, no libraries, **zero network requests**, plays offline.
- `main.ts` — Node 22 hand-in program (standard library only): copies
  `game/` + `screenshots/` to the output and writes `dossier.json`
  via the vendored `vendor/makefun-game.ts`.
- `serve.ts` — tiny local server for play-testing.

```sh
node serve.ts                                   # play at localhost:8080
node main.ts --self-test                        # 14 invariant checks
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Built with an AI coding agent; session transcripts are
submitted with the entry.
