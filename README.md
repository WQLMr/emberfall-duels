# Emberfall Duels

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/WQLMr/emberfall-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/WQLMr/emberfall-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

Entered in the [make.fun](https://make.fun) "Make the best card game" bounty.

An original card battler for the make.fun "Make the best card game" bounty.
You and a rival hero start at 20 health. Ember (your energy) grows by 1 each
turn; spend it on minions and spells from four suits — Ember ▲, Tide ●,
Thorn ◆ and Star ★ — then attack with ready minions. Guards must be cleared
before the hero can be struck. First hero to 0 health falls.

## Play

Serve `game/` with any static server and open it in a desktop browser:

```sh
node serve.ts          # http://localhost:8080
```

Mouse: click a glowing card to play it, click a ready (green) minion then a
target, click End Turn. Keyboard: `1`–`8` pick a hand card, `Space`/`E` ends
the turn, `Esc` cancels, `Enter` starts. No network requests, no external
assets — all art is CSS gradients and glyphs.

## Layout

- `game/index.html`, `game/styles.css` — table, cards, overlays
- `game/src/cards.js` — the 19-card pool and deck recipe
- `game/src/engine.js` — rules, combat, spells, AI opponent
- `game/src/ui.js` — rendering (heroes, hands, boards, log, title/end screens)
- `game/src/main.js` — input, rival turn loop, sound, `?shot=` scenes
- `main.ts` — hand-in: copies `game/` + `screenshots/` to the output dir and
  writes `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged)
- `screenshots/` — four real browser renders (battle, title, victory, defeat)

Local hand-in check:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
