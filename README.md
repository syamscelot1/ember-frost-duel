# Ember Fist vs Frost Veil

[![Competition](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/syamscelot1/ember-frost-duel/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/syamscelot1/ember-frost-duel/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

A complete, original **two-player 3D fighting game** built with Three.js.
Fire answers fire. Cold cuts deeper. **v2 — the Complete Edition:**
a third fighter, a storm arena, CPU opponents, an arcade ladder, training
mode, a combo system, a post pipeline and a full character/stage select
screen (see [BUILD-NOTES.md](BUILD-NOTES.md) for the honest REAL vs FAKE
effects matrix).

## The fight

Two original fighters duel best-of-3 rounds, 60 seconds a round — now on
two arenas, in four modes:

- **🔥 Ember Fist** — a wide, heavy brawler with burning fists and a flame crest.
- **❄️ Frost Veil** — a tall, slim duelist with an ice veil and a shard crown.
- **🌪️ Gale Talon** (NEW) — a light, fast storm-rider in green, talon gloves and a
  scarf that flutters in the wind. Fastest fighter, lowest health.

Each fighter has three moves with genuinely different reach and recovery
(per-fighter numbers in `game/src/config.js`):

| Move | Reach | Damage | Recovery | Notes |
| --- | --- | --- | --- | --- |
| Light jab | short | 6 | fast | quick poke, safe |
| Heavy slam | long | 13 | slow | big damage, punishable whiff |
| Special bolt | full screen | 15 | long + cooldown | projectile, costs 50 meter |

Block (hold) to take chip damage only. Meter builds when you hit, block,
or get hit. Hits land with hitstop, sparks, screen shake and a flash;
a K.O. triggers slow motion, a boom and a banner. The winner gets a
victory pose and a match-end screen with rematch.

**Combos (NEW):** consecutive hits build a combo counter — "3 HITS!" —
with damage scaling (+8% per hit, floor 0.5×). Land a heavy while the
opponent is mid-attack and you **launch** them for one juggle hit.

## Modes (NEW)

- **1P vs CPU** — pick ROOKIE / FIGHTER / MASTER. The CPU approaches,
  pokes, blocks, punishes whiffed heavies and spends meter on specials.
- **2P versus** — the classic, same keyboard, same screen.
- **Arcade** — a 3-fight ladder against the CPU (Frost/rookie →
  Gale/fighter → Ember/master). Win a match to advance.
- **Training** — no timer, a dummy that stands, blocks or jumps, frame
  data for every move ("Frost Jab — startup 6f · active 4f · recovery 10f"),
  input history, and the dummy refills its health.

Pick your fighter, your opponent (or CPU), and your arena on the
**select screen** (3 fighters, 2 stages) — then a **VS splash** introduces
the match. Records (matches played, wins, best combo, fastest K.O.,
arcade progress) are saved in localStorage and shown on the select screen.

## Stages

- **Dusk Arena** — the v1 floating stone arena at sunset: braziers,
  floating rocks, rising embers, drifting frost mist.
- **Storm Ridge** (NEW) — the same arena in a thunderstorm: rain,
  lightning flashes, a wet floor (roughness drops, reflections streak),
  darker and glossier, with god-ray cones under the braziers.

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
match-end screen for an instant rematch. On the select screen, click a
fighter card for each side, pick a mode and a stage, then **FIGHT**.

## Look & feel

- Three.js arena with real shadow mapping, ACES tone mapping, warm sunset
  key light + cold rim light, flickering braziers, floating rocks, rising
  embers and drifting frost mist.
- **Post pipeline (NEW): real HDR bloom** (bright-pass + Gaussian blur),
  fake depth of field, vignette, film grain, chromatic aberration and a
  warm grade — with automatic quality step-down if fps drops, and
  `?nopost=1` to turn it off. Honest REAL vs FAKE list in
  [BUILD-NOTES.md](BUILD-NOTES.md) — ray tracing, GI/Lumen, SSR, SSS and
  fluid sims are faked, never claimed as real.
- **Weather (NEW):** rain streaks, lightning flashes, god-ray cones,
  wet-floor reflections — only on Storm Ridge; Dusk Arena stays dry.
- **K.O. destruction (NEW):** the loser falls in a fake-ragdoll pose,
  shards burst out, and a crack decal appears on the floor.
- Fighters built from Three.js primitives with procedural animation:
  idle bob, walk cycle, attack lunges, block guard, hit recoil, KO fall,
  victory pose. Ember glows orange, Frost glows cyan, Gale glows green —
  different silhouettes and colours at a glance.
- All sound is synthesised with WebAudio (punch thumps, block clinks,
  whooshes, KO boom, round bell, win fanfare). No audio files. **A synth
  music loop (NEW)** plays under the menu and the fight, and gets more
  intense when either fighter is low on health.
- Big readable HUD: names, health bars, round pips, 60-second timer,
  meter bars, combo counter, "SPECIAL READY!" prompt, and frame data in
  training mode.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Everything is static files under `game/` — no build step, no network
request. Three.js is vendored as `game/vendor/three.min.js`.

## Screenshots

Staged deterministically with `?shot=` (see `shots.json`):

1. `1-cover.jpg` — `?shot=cover` — Gale heavy slam vs Ember on Storm Ridge:
   rain, wet floor, bloom, god rays.
2. `2-menu.jpg` — `?shot=menu` — the select screen: 3 fighters, 2 stages,
   4 modes, difficulty, records line.
3. `3-special.jpg` — `?shot=special` — Gale's Cyclone Burst mid-flight,
   Ember blocking, rain + wet floor.
4. `4-ko.jpg` — `?shot=ko` — K.O. banner, Gale down (fake ragdoll), shards
   and a crack decal, Ember victorious.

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
| `game/src/combo.js` | combo counter + scaling + launch |
| `game/src/ai.js` | CPU opponent, 3 difficulties |
| `game/src/select.js` | character/stage/mode select + VS splash |
| `game/src/arcade.js` | arcade ladder lite |
| `game/src/training.js` | training dummy + frame data |
| `game/src/records.js` | records in localStorage |
| `game/src/destruction.js` | shards + crack decal + fake-ragdoll K.O. |
| `game/src/weather.js` | rain, god rays, wet floor, lightning |
| `game/src/postfx.js` | post pipeline wiring + fps fallback |
| `game/effects/*.js` | reusable effect modules (post/rain/godrays/wet/shards/ragdoll) |
| `main.ts` | hand-in program (copies game/ + screenshots/, writes dossier.json) |

## Testing

Headless Chromium + SwiftShader, `node tools/playtest.mjs` — **18/18
checks pass**: load (0 console errors), select screen, 2P on Storm Ridge,
combo + scaling, heavy + special, block chip, jump, K.O. → match end →
rematch, 1P CPU on all 3 difficulties, arcade advance, training frame
data, `?nopost=1`, all four `?shot=` pages. `main.ts` run twice is
byte-identical; the dossier (787,188 bytes) contains all 26 source files
in full. Full notes in [BUILD-NOTES.md](BUILD-NOTES.md).

## License

MIT — see [LICENSE](LICENSE).
