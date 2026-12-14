# Emberbanner Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Hardi24/makefun-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Hardi24/makefun-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics game for the [make.fun](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600) "best turn-based tactics game" bounty, built by an AI agent in one session.

Four heroes — Renna the Bladewarden, Lior the Thornbow, Mira the Embermage, and Odette the Dawnmender — carry one banner across three burning maps against the ash-born. Every round is dealt by speed into a visible turn order; on your turn you move on blue tiles, then strike a red-ringed foe, with an honest forecast (hit chance, damage, counterattack) before you commit.

## How to play

- **Goal:** defeat every foe on each of the three maps. If all four heroes fall, the banner falls.
- **Mouse:** click a blue tile to move, then click a red-ringed foe to attack. Hover anything to inspect it and preview the blow.
- **Keyboard:** `Q` ability, `Space` wait, arrow keys + `Enter` cursor, `P` pause, `M` mute, `R` restart.
- **Terrain matters:** thornwood and old ruins give cover, high ground hits harder and shoots farther, and the river can only be crossed at the plank bridges.
- **Abilities on cooldown:** Whirlwind, Piercing Shot, Fireball (3×3 burst), and Mend. A defender who survives strikes back — positioning is everything.
- Heroes mend and grow stronger (+4 HP, +1 attack) between maps. The final map ends with the Warden of Ash.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

The game is plain static files under `game/` with no build step and no network requests: every figure, tree, and sound is drawn or synthesised in code.

## Layout

- `game/index.html` — the page and canvas
- `game/src/rules.js` — movement, ranges, forecasts, abilities, and the enemy mind (pure, headless-testable)
- `game/src/state.js` — campaign, maps, turn order
- `game/src/maps.js`, `game/src/units.js` — the three battlefields and the cast
- `game/src/draw.js`, `game/src/ui.js` — battlefield painting and the frame around it
- `game/src/main.js`, `game/src/input.js`, `game/src/audio.js`, `game/src/shots.js` — turn flow, controls, procedural sound, deterministic screenshot scenes
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `screenshots/` — four real renders of the game (title, move + range, combat, victory)

## License

MIT — see [LICENSE](LICENSE).
