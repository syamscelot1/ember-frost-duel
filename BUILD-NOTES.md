# BUILD-NOTES — Ember Fist vs Frost Veil v2 ("Complete Edition")

v2 of the make.fun entry (competition `best-two-player-fighting-game-20261129-1200`).
v1 was submitted 2026-11-30 ~00:46 WITA (submission `01a22833-d2e9-7482-8e14-ac0864a31841`,
R1 rank 1133/4916, score 577106). v2 keeps the same name, title and repo
(`syamscelot1/ember-frost-duel`); it adds the systems v1 lacked, on top of
the same fight. Nothing here was submitted yet — this build is ready for
Syams's "Gas" only.

## What v2 adds (all of P1 + all of P2 from the plan)

| # | System | File(s) | Status |
|---|---|---|---|
| 1 | CPU AI, 3 difficulties (ROOKIE / FIGHTER / MASTER) | `game/src/ai.js` | DONE, tested all 3 |
| 2 | Fighter baru GALE TALON (angin, cepat, ringan, hijau) + layar select | `game/src/select.js`, `game/src/fighters.js`, `game/src/config.js` | DONE |
| 3 | Stage baru STORM RIDGE (hujan + petir + lantai basah) + arena senja v1 | `game/src/stage.js`, `game/src/weather.js` | DONE |
| 4 | Combo system (counter, damage scaling, launch + juggle 1 hit) + HUD | `game/src/combo.js`, `game/src/combat.js`, `game/src/hud.js` | DONE, tested |
| 5 | Post pipeline (bloom HDR nyata + fake DoF + vignette + grain + CA) | `game/src/postfx.js`, `game/effects/post.js` | DONE, `?nopost=1` fallback |
| 6 | Weather + god rays + wet floor | `game/src/weather.js`, `game/effects/{rain,godrays,wet}.js` | DONE |
| 7 | VS screen + intro | `game/src/select.js`, `game/src/main.js` | DONE, tested |
| 8 | Arcade ladder lite (3 lawan CPU, difficulty naik) | `game/src/arcade.js` | DONE, tested (advance to Gale) |
| 9 | Training mode (dummy stand/block/jump, frame data, input history) | `game/src/training.js` | DONE, tested |
| 10 | Records localStorage (matches, wins, best combo, fastest KO, arcade) | `game/src/records.js` | DONE, tested |
| 11 | Destruction + ragdoll-fake KO (shards + crack decal + eased fall) | `game/src/destruction.js`, `game/effects/{shards,ragdoll}.js` | DONE, tested |
| 12 | Musik loop synth (menu vs fight, intensitas naik saat HP rendah) | `game/src/audio.js` | DONE |

Tidak dibangun (P3, sesuai rencana): fighter ke-4, stage ke-3, caustics, story mode.

Per-fighter moves: tiap fighter punya tabel move sendiri (reach / damage /
startup / recovery berbeda) — Ember lambat-berat, Frost jangkauan panjang,
Gale tercepat tapi paling ringan. Frost dan Gale sebelumnya memakai angka
Ember; sekarang `combat.getMove()` membaca tabel fighter dulu.

## Efek grafis — ASLI vs DIPALSUKAN (jujur)

Syams meminta ray tracing, Lumen GI, fluid simulation, dll. **Tidak ada
satupun yang asli di WebGL/browser** — semuanya dipalsukan dengan teknik
terdekat. Jangan pernah klaim efek di bawah ini sebagai asli/real.

| Yang diminta | Status di v2 | Teknik yang dipakai |
|---|---|---|
| Ray Tracing (RT) | PALSU | "Ghost" cermin di bawah lantai + streak refleksi basah; tanpa ray tracing |
| Global Illumination / Lumen | PALSU | Hemisphere-ish ambient + bounce point-light tinted (api/dingin); cahaya tidak benar-benar memantul |
| Ambient Occlusion (SSAO/HBAO/GTAO) | PALSU | Blob shadow radial di bawah fighter/objek; tanpa SSAO pass |
| Volumetric Lighting / God Rays | PALSU | Cone mesh additive transparan di bawah brazier (`game/effects/godrays.js`, v2: radius 1.0 ramping supaya tidak memutihkan arena) |
| Screen Space Reflections (SSR) | PALSU | Lantai basah: roughness turun (perubahan material NYATA) + streak additive (`game/effects/wet.js`); bukan refleksi layar |
| Subsurface Scattering (SSS) | PALSU | Rim/back-light tint + emissive tipis di tepi; tanpa SSS shader |
| Bloom | ASLI (post) | Bright-pass threshold 1.0 + blur Gaussian 9-tap quarter-res (`game/effects/post.js`) |
| Motion Blur | PALSU | Tidak ada motion blur shader; kesan kecepatan dari hitstop + shake + afterimage sparks |
| Depth of Field (DoF) | PALSU | Satu level blur, blend by depth (fokus = tengah arena); bukan blur radius variabel per piksel |
| Anti-Aliasing | ASLI (sebagian) | MSAA bawaan renderer (`antialias:true`); tanpa TAA/FXAA/DLSS |
| Color Grading / Tone Mapping | ASLI (post) | ACES + warm tint + saturasi 1.08 di composite (`game/effects/post.js`) |
| Vignette | ASLI (post) | Di composite shader |
| Chromatic Aberration | ASLI (post) | Offset 0.0015 di composite, lebih kuat saat heavy hit/KO |
| Film Grain | ASLI (post) | Noise berbasis uTime di composite |
| Lens Flare | PALSU | Glow sprite di sekitar brazier/matahari; bukan flare lensa |
| Volumetric Fog / Mist | PALSU | THREE.Fog (nyata sebagai fog) + layer mist sprite; tanpa fog volumetrik 3D |
| Rain / Wetness | PALSU (hujan) + NYATA (basah) | Hujan = Points streak (`game/effects/rain.js`, v2: ukuran 1.6 supaya terbaca); lantai basah = roughness turun + streak (perubahan material nyata) |
| Particle Systems | ASLI | Points: api, serpihan es, debu, debris, sparks, shards |
| Caustics | TIDAK ADA | Dilewati — arena batu tanpa kolam air |
| Cloth Simulation | NYATA (sederhana) | Verlet grid kecil untuk veil Frost + scarf Gale yang berayun; bukan simulasi kain penuh |
| Ragdoll Physics | PALSU | Pose jatuh visual bertahap (eased fall + anggota merentang, `game/effects/ragdoll.js`); tanpa simulasi sendi |
| Destruction / Fracture | PALSU | Pecahan = bidang kecil berkecepatan + gravitasi, hilang 2 detik (`game/effects/shards.js`) + decal retak di lantai |
| Fluid Simulation | PALSU | Cipratan partikel saat special menghantam; tanpa solver fluida |
| Inverse Kinematics (IK) | PALSU (sederhana) | Pose prosedural: lutut menekuk saat mendarat + foot plant; tanpa solver IK |

Modul efek di `game/effects/` adalah modul proyek NEON VICE (proyek kita
sendiri) yang dipakai ulang mentah, dengan dua tuning untuk entry ini:
god rays dipersempit (radius 2.2 → 1.0, opacity 0.05 → 0.04) dan hujan
diperbesar (size 1.1 → 1.6) — keduanya setelah screenshot pertama terbukti
terlalu pucat / terlalu halus.

## Kualitas & performa (jujur)

- Default quality `veryhigh` (Syams: graphic/shader/shadow VERY HIGH,
  glow ON). Bila fps terukur < 24 sustained, pipeline turun otomatis
  veryhigh → high → medium → off (`game/src/postfx.js`, `?nopost=1`
  mematikan pipeline sepenuhnya).
- Di headless SwiftShader (Chrome, 1280×720) game jalan ~3 fps render —
  simulasi tetap full speed karena sim dan render dipisah (wall-clock
  1/60 s steps). Di desktop GPU normal, post pipeline bekerja pada buffer
  layar-penuh/quarter-res, biayanya tidak tergantung jumlah objek.
- Kamera: jarak dasar 6.8 (v1: 7.4) supaya fighter terbaca lebih besar di
  screenshot maupun saat main.

## Tes (headless Chrome + SwiftShader, `tools/playtest.mjs`)

18/18 checks PASS, dua kali berturut-turut (terakhir setelah semua edit):

- Load: `__EF_READY__`, 0 console error, menu, post ON, quality veryhigh.
- Select: 3 fighter ×2 slot, 2 stage, 4 mode, 3 difficulty, records line.
- 2P Storm Ridge: fight jalan, Gale vs Ember, rain 0.9.
- Light ×3: damage masuk (100→87), combo 3, HUD "3 HITS!".
- Heavy + special: heavy 87→79, special menembak (meter 100→50, HP 79→71).
- Block: chip damage saja (71→70). Jump: meninggalkan tanah.
- K.O.: round berakhir, match-end tampil, records.matches=1, rematch (R) jalan.
- 1P CPU ROOKIE / FIGHTER / MASTER: ketiganya bergerak, menyerang, dan
  mem-block dalam 20 detik (FIGHTER dan MASTER sempat memukul P1).
- Arcade: menang match round 1 (Frost, rookie) → lanjut round 2 vs Gale.
- Training: timer diam di 60, dummy refill, frame data tampil
  ("Frost Jab — startup 6f · active 4f · recovery 10f · total 20f").
- `?nopost=1`: post mati, game tetap jalan, 0 error.
- `?shot=cover|menu|special|ko`: keempatnya stage tanpa error.
- Probe tambahan (`tools/probe2.mjs`): VS splash tampil saat intro
  ("EMBER FIST vs FROST VEIL — DUSK ARENA"); heavy counter me-launch
  lawan (y=1.13, masih airborne 0.85 detik kemudian — jendela juggle
  terbuka); audio context siap (musik bisa jalan).
- Bug yang ditemukan & diperbaiki saat tes:
  1. `fighters.js` memanggil `EF.destruction.ragdollFall` (factory, bukan
     instance) → render loop mati saat K.O. Diperbaiki: panggil
     `NeonViceEffects.ragdollFall` langsung.
  2. Combo `tryLaunch` membaca `def.state` setelah `resolveHit` mengubahnya
     jadi `'hit'` → launch tidak pernah terjadi. Diperbaiki: baca
     `wasAttacking` sebelum state diubah.
  3. Hujan naik lambat di fps rendah (dt ter-clamp per frame). Diperbaiki:
     weather memakai wall-clock dt.

## Gate kompetisi (terverifikasi)

- `game/`: 774.250 byte, 27 file / 31 entry (maks 48 MiB / 993).
- `index.html`: 17.339 byte (maks 1 MiB).
- Screenshot: 4 file JPEG 1280×720, 110–124 KiB tiap file (maks 256 KiB).
- `main.ts` dijalankan 2× → byte-identik (`diff -r` bersih).
- Dossier: 787.188 byte (maks 1,5 MiB); **seluruh 26 file source
  (162.057 byte) masuk penuh dalam teks dossier** — tidak ada yang
  terpotong (komentar header dipangkas secukupnya supaya muat).
- Tanpa network: semua `<script src>` dan referensi menunjuk file di
  dalam `game/` (three.min.js vendored + modul efek + src).
- `vendor/makefun-game.ts` tidak diubah; nama/judul entry tidak diubah.

## Screenshot (deterministik via `?shot=`, `shots.json`)

1. `1-cover.jpg` — `?shot=cover` — Gale Talon Dive vs Ember di Storm
   Ridge: hujan, lantai basah, bloom, god rays.
2. `2-menu.jpg` — `?shot=menu` — layar select: 3 fighter, 2 stage,
   4 mode, 3 difficulty, records line.
3. `3-special.jpg` — `?shot=special` — Cyclone Burst Gale mid-flight,
   Ember block, hujan + lantai basah.
4. `4-ko.jpg` — `?shot=ko` — K.O., Gale jatuh (ragdoll-fake), shards,
   decal retak, banner K.O.

## Perbandingan v1 vs v2 (jujur)

| | v1 (tersubmit) | v2 |
|---|---|---|
| Fighter | 2 (Ember, Frost) | 3 (+ Gale Talon, move sendiri) |
| Stage | 1 (Dusk Arena) | 2 (+ Storm Ridge: hujan, petir, basah) |
| Mode | 2P saja | 1P vs CPU ×3 difficulty, 2P, Arcade, Training |
| Combo | tidak ada | counter, scaling, launch + juggle, HUD "N HITS!" |
| Post | ACES saja | bloom HDR + fake DoF + vignette + grain + CA |
| Cuaca | tidak ada | hujan, god rays, lantai basah, petir |
| KO | jatuh instan | ragdoll-fake + shards + decal retak |
| Meta | tidak ada | records localStorage + musik loop synth |
| Select / VS | tidak ada | layar select lengkap + VS splash |
| Screenshot | dusk, 2 fighter | storm, 3 fighter, select screen |
| R1 v1 | rank 1133/4916, skor 577106 | belum dinilai |

v2 jelas lebih kuat dari v1 di semua kriteria juri yang bisa dilihat dari
screenshot (kelengkapan 2P, depth, feel, look) dan dari outline source
(26 file, satu job per file, nama jelas). Rekomendasi: **resubmit v2**
(setelah Syams bilang Gas) — dengan catatan R2 cutoff 08:00 sudah lewat,
jadi v2 realistis masuk dari R3; tetap jauh lebih kuat daripada
mempertahankan v1.

## Cara menjalankan / mengetes

```sh
node serve.ts            # http://localhost:8080 (atau buka game/index.html langsung, file:// safe)
node tools/playtest.mjs  # 18 checks headless (butuh /opt/meta-chromium/chrome)
node tools/shots.mjs     # render ulang 4 screenshot ke screenshots/
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # cek dossier
```

## Struktur source (kriteria juri 5)

| File | Job |
|---|---|
| `game/index.html` | page + HUD DOM + select screen + script order |
| `game/src/main.js` | boot, renderer, game loop, phase machine, wiring |
| `game/src/config.js` | semua angka tunable (moves, fighter, stage, AI, combo) |
| `game/src/input.js` | keyboard dua pemain |
| `game/src/audio.js` | suara WebAudio sintetis + musik loop synth |
| `game/src/fighters.js` | mesh fighter + animasi prosedural |
| `game/src/combat.js` | movement, hits, proyektil, ronde |
| `game/src/combo.js` | combo counter + scaling + launch |
| `game/src/ai.js` | CPU AI 3 difficulty |
| `game/src/stage.js` | arena Dusk + Storm Ridge, lampu, langit, partikel |
| `game/src/weather.js` | hujan, god rays, lantai basah, petir |
| `game/src/postfx.js` | wiring pipeline post + fallback fps |
| `game/src/effects.js` | sparks, shake, hitstop, proyektil visual |
| `game/src/hud.js` | HUD DOM, banner, combo, frame data, records |
| `game/src/select.js` | layar select + VS splash |
| `game/src/arcade.js` | ladder arcade lite |
| `game/src/training.js` | training dummy + frame data |
| `game/src/records.js` | records localStorage |
| `game/src/destruction.js` | shards + decal retak + ragdoll-fake |
| `game/src/shots.js` | staging `?shot=` deterministik |
| `game/effects/*.js` | modul efek reusable (post/rain/godrays/wet/shards/ragdoll) |
| `main.ts` | hand-in program (copy game/ + screenshots/, tulis dossier.json) |
