# SPROUTSPIRE

**Every block is alive.**

SPROUTSPIRE is a small voxel sandbox that runs in a desktop browser with no build step and no network: plain Canvas 2D isometric rendering and WebAudio bleeps, no external art, fonts or audio.

[![Make Minecraft bounty](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/competitions/make-minecraft-01)
[![Rank](https://make.fun/badge/make-minecraft-01/nuraliana/drowsy-spire-47/rank.svg)](https://make.fun/competitions/make-minecraft-01)
[![Reward](https://make.fun/badge/make-minecraft-01/nuraliana/drowsy-spire-47/reward.svg)](https://make.fun/competitions/make-minecraft-01)

## The twist

A voxel garden on the edge of the blight. Every block is alive: plant a seed on a column and it climbs a growth chain — **seed → sprout → sapling → spiretree** — and every stage pushes one more living block onto the tower. Grow one living tower **12 blocks high** to light the sky-beacon.

From the world's edge, the **blight** creeps inward ring by ring, eating dead blocks. Loam gives way to the first wave, stone holds four, and any column holding a living block holds the blight back twice. If it reaches the **heartroot** at the centre, the garden falls.

Out in the rings, **crystal shards** are worth +5 seeds, and a **sunpetal** doubles growth for 25 seconds. Both are a walk away — and the blight keeps coming.

## Play

Open `game/index.html` with any static server, for example:

```sh
node serve.ts            # http://localhost:8080
```

or serve `game/` with any static HTTP server and open `index.html`.

| Control | Action |
| --- | --- |
| **Mouse move** | aim at a column |
| **Left click** | mine the top block (loam, stone, crystal shard, sunpetal) |
| **Right click** | place the selected block or plant a seed |
| **1 / 2 / 3** | choose loam / stone / seed |
| **W A S D** (or arrows) | walk the garden |
| **R** | restart a fresh procedural world |
| **M** | mute |
| **Esc** | back to the title screen |

You start with two seeds and a handful of loam and stone. The blight's first wave arrives after a short grace period and advances on a timer shown in the HUD. The HUD tracks tower height (out of 12), seeds, blight distance in rings, score and time. Walking is limited: you can only mine and build within four tiles of the sproutling.

## How it is made

- `game/index.html` — canvas, HUD, title and end screens; no external assets.
- `game/src/config.js` — world constants, block kinds, resistances, growth and blight timing.
- `game/src/random.js` — seeded PRNG and value noise for procedural worlds.
- `game/src/world.js` — the pure game model: generation, growth, mining and placing, blight waves, win and loss.
- `game/src/render.js` — the isometric Canvas 2D renderer, growth crowns, blight mist, the sky-beacon, particles.
- `game/src/input.js`, `game/src/audio.js`, `game/src/hud.js`, `game/src/shots.js`, `game/src/main.js` — input, synthesized sound, DOM HUD, staged screenshots, the game loop.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game in Chrome.

### Hand in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`vendor/makefun-game.ts` is the make.fun kit's dossier library, unchanged.

## Screenshots

| | |
| --- | --- |
| ![Title screen](screenshots/1-title.jpg) | ![A garden mid-build](screenshots/2-garden.jpg) |
| ![The sky-beacon burns](screenshots/3-sky-beacon.jpg) | ![The heartroot falls](screenshots/4-heartroot-falls.jpg) |

## License

MIT — see [LICENSE](LICENSE).
