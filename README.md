# Gravity Forge — Physics Sandbox

[![Best Physics Sandbox Game](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/azkia13/best-physics-sandbox-game-02/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/azkia13/best-physics-sandbox-game-02/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

**Gravity Forge** is an original 2D physics sandbox game, written from scratch in pure Canvas 2D + WebAudio — no libraries, no network requests, no build step. Build towers out of wood, metal, rubber, balloons and bombs, then knock them down, flip gravity, call the wind, and blow them sky-high.

## How to play

- **Sandbox mode** — free play. Build anything, break it, rebuild it better.
- **Challenge mode** — knock the 3 golden ★ target blocks into the glowing pit before the 90-second timer runs out. Targets that land within 3 seconds of each other build a combo bonus. Finish with 1–3 stars on the end screen.

## Materials

| Part | Behaviour |
| --- | --- |
| Wood ball / crate / plank | The workhorse: medium weight, medium grip |
| Metal ball | Heavy — smashes through light structures |
| Rubber ball | Bounces high, great for chaos |
| Balloon | Light — floats up instead of falling |
| Bomb | Explodes on a hard landing or a hard throw |

## Tools

- **Grab** — drag any body to throw it (it keeps its speed on release)
- **Blast (B)** — click anywhere to detonate an explosion
- **Erase (E / right-click)** — remove a body (golden targets stay)
- **Flip gravity (G)** — everything falls to the ceiling
- **Wind (W)** — cycles off / right / left
- **Freeze (F)** — stops the world; press again to resume
- **Reset (R)** — clears all spawned bodies

## Controls

| Key | Action |
| --- | --- |
| 1–7 | Select a part (wood ball, crate, plank, metal, rubber, balloon, bomb) |
| Mouse click | Drop the selected part / grab a body |
| Mouse drag | Throw a grabbed body |
| Right-click | Erase a body |
| G / B / E / W / F / R | Gravity flip / blast / erase / wind / freeze / reset |
| Space / P / Esc | Pause |
| H | Help |
| M | Switch Sandbox ⇄ Challenge |
| Enter | Start from the title screen |

## Run it locally

```sh
node serve.ts
# open http://localhost:8080
```

## How it is built

- `game/index.html` — the page; loads `game/src/main.js` as a module
- `game/src/config.js` — all constants: materials, parts, tools, palette
- `game/src/random.js` — seeded RNG (mulberry32) for deterministic scenes
- `game/src/physics.js` — the original rigid-body engine: circles, oriented boxes, SAT, impulses, friction, restitution
- `game/src/world.js` — game state, spawning, tools, explosions, scoring
- `game/src/input.js` — mouse + keyboard, toolbar and title-button hit-testing
- `game/src/audio.js` — WebAudio synth sounds (thuds, clinks, pops, booms)
- `game/src/render.js` — canvas drawing: sky, bodies, particles, HUD, screens
- `game/src/shots.js` — deterministic screenshot autopilot (`?shot=<name>&seed=1`)
- `game/src/main.js` — boot + fixed-timestep game loop
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `serve.ts` — tiny static server for local play
- `shots.json` — the four screenshot definitions

## Screenshots

The four screenshots in `screenshots/` are real renders of the game's own code, taken deterministically with `?shot=<name>&seed=1`: the title screen over a settled sandbox, the challenge tower mid-collapse, an explosion mid-blast, and the challenge end screen with score and stars.
