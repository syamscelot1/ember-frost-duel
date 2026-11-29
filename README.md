# Ember Fist vs Frost Veil

[![Competition](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/syamscelot1/ember-frost-duel/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/syamscelot1/ember-frost-duel/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

A complete, original **two-player 3D fighting game** built with Three.js.
Fire answers fire. Cold cuts deeper.

## The fight

On a floating stone arena at dusk, two original fighters duel best-of-3
rounds, 60 seconds a round:

- **🔥 Ember Fist** — a wide, heavy brawler with burning fists and a flame crest.
- **❄️ Frost Veil** — a tall, slim duelist with an ice veil and a shard crown.

Each fighter has three moves with genuinely different reach and recovery:

| Move | Reach | Damage | Recovery | Notes |
| --- | --- | --- | --- | --- |
| Light jab | short | 6 | fast | quick poke, safe |
| Heavy slam | long | 13 | slow | big damage, punishable whiff |
| Special bolt | full screen | 15 | long + cooldown | projectile, costs 50 meter |

Block (hold) to take chip damage only. Meter builds when you hit, block,
or get hit. Hits land with hitstop, sparks, screen shake and a flash;
a K.O. triggers slow motion, a boom and a banner. The winner gets a
victory pose and a match-end screen with rematch.

## Controls

| | Player 1 — Ember Fist | Player 2 — Frost Veil |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Light | F | J |
| Heavy | G | K |
| Special | H | L |

Click **START FIGHT** (or press Enter) to begin. Press **R** on the
match-end screen for an instant rematch.

## Look & feel

- Three.js arena with real shadow mapping, ACES tone mapping, warm sunset
  key light + cold rim light, flickering braziers, floating rocks, rising
  embers and drifting frost mist.
- Fighters built from Three.js primitives with procedural animation:
  idle bob, walk cycle, attack lunges, block guard, hit recoil, KO fall,
  victory pose. Ember glows orange, Frost glows cyan — different
  silhouettes and colours at a glance.
- All sound is synthesised with WebAudio (punch thumps, block clinks,
  whooshes, KO boom, round bell, win fanfare). No audio files.
- Big readable HUD: names, health bars, round pips, 60-second timer,
  meter bars and a "SPECIAL READY!" prompt.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Everything is static files under `game/` — no build step, no network
request. Three.js is vendored as `game/vendor/three.min.js`.

## Screenshots

Staged deterministically with `?shot=` (see `shots.json`):

1. `1-cover.jpg` — `?shot=cover` — mid-fight exchange, heavy slam landing.
2. `2-menu.jpg` — `?shot=menu` — title screen with both fighters and controls.
3. `3-special.jpg` — `?shot=special` — Frost Bolt special mid-flight.
4. `4-ko.jpg` — `?shot=ko` — K.O. banner, Frost down, Ember victorious.

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | page + HUD DOM + script order |
| `game/src/main.js` | boot, renderer, game loop, phase machine |
| `game/src/config.js` | every tunable number (moves, health, timing) |
| `game/src/input.js` | keyboard for two players |
| `game/src/audio.js` | synthesised WebAudio sounds |
| `game/src/fighters.js` | fighter meshes + procedural animation |
| `game/src/combat.js` | movement, hits, projectiles, rounds |
| `game/src/stage.js` | arena, lights, sky, particles |
| `game/src/effects.js` | hit sparks, shake, hitstop, projectiles |
| `game/src/hud.js` | HUD DOM updates, banners, overlays |
| `game/src/shots.js` | deterministic `?shot=` staging |
| `main.ts` | hand-in program (copies game/ + screenshots/, writes dossier.json) |

## License

MIT — see [LICENSE](LICENSE).
