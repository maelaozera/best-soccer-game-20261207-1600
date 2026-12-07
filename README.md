# Sunset Derby — Best Soccer Game

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/maelaozera/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/maelaozera/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

Original 5v5 soccer game for the make.fun best-soccer-game-20261207-1600 bounty:
Ember FC vs Tide FC, 2-minute matches, passing, charged shots, stamina and
sprint, AI teammates, opponents and goalkeeper, synthesized crowd and whistle
sounds — all offline static files under `game/`, no network requests.

## Play

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome (or run `node serve.ts` and open http://localhost:8080). Move with
WASD or arrow keys, Space to shoot (hold to charge), X to pass, Shift to
sprint, mouse click to pass or shoot toward the cursor.

## Files

- `main.ts` — make.fun entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`
- `game/` — the playable game (`index.html` + `src/*.js`)
- `screenshots/` — 4 real renders of the game
- `vendor/makefun-game.ts` — make.fun dossier library, unchanged from the kit
