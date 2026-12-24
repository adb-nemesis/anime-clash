# Anime Clash 2.0 — Sakuga Edition

**Anime Clash 2.0** is a fast, zero-build 2D anime arcade fighting game built with modular HTML5 Canvas, cel-shaded procedural animation, Sakuga VFX, deep fighting mechanics, and a layered Web Audio DSP synthesizer + dynamic battle soundtrack.

Open [index.html](index.html) directly in any modern browser to play — no install or build step required.

## What's New in 2.0

- **Articulated Cel-Shaded Fighters:** All 12 legends rebuilt with expressive faces, animated running/jumping/combo poses, bold ink outlines, iconic outfits & weapons, Awakening/Overdrive modes, HUD portraits, and full-screen Ultimate Cut-In close-ups.
- **Sakuga-Grade VFX:** Fixed & supercharged hit sparks, elemental melee smears, floating damage numbers, manga black-and-white impact frames, wall-splat craters, dash speedlines, anime Ultimate Cut-In banners, and a spring-damped dynamic fighting camera.
- **Deep Combat & 12 Signature Specials:**
  - **3-Hit Light Combo Chain** (`Attack` ×3) with input buffering and **Dash-Canceling** on hit.
  - **Directional Attacks:** `Up + Attack` (Uppercut Launcher into Air Combos), `Down + Attack` (Low Sweep / Air Meteor Spike).
  - **12 Unique Signature Specials** (`Special` key, 30% Energy) — Instant Transmission, Galick Barrage, Shadow Clone Rush, Chidori Thrust, Gum-Gum Gatling, Onigiri Blink, Water Wheel, Blood Whip Lash, Lapse: Blue, Dismantle, Air Force Flick, and Blast Rush.
  - **Perfect Parry (Just-Guard):** Tap `Block` right before impact for a golden shockwave, `0` damage, `+25%` Energy, and attacker stagger.
  - **Guard Gauge & Guard Crush:** Blocking absorbs pressure via a visible shield bar that shatters if overloaded.
  - **Interactive Beam Clash Tug-of-War:** Colliding Ultimates trigger a live clash meter where both fighters mash Attack to overpower the opponent!
  - **Best-of-3 / Best-of-5 Rounds**, **4-Tier Tactical CPU AI** (`Easy` / `Medium` / `Hard` / `Nightmare`), and **Training Mode** (Dummy Stand / Guard / Fight + auto-refill).
- **8 Living Multi-Layer Parallax Arenas:** Deterministic zero-flicker backgrounds with 3-layer parallax and stage-specific weather/atmosphere (rain, sakura petals, volcanic embers, lanterns, live U.A. Stadium jumbotron, alien sky lightning).
- **Layered Web Audio DSP Engine:** Zero-latency, offline-reliable multi-layered anime SFX (compressor + stereo plate reverb + positional panning) and a dynamic multi-track anime rock/synth BGM that ramps intensity during Final Round or Awakening, with independent SFX & BGM volume sliders.

## Default Controls (Fully Remappable)

| Action | Player 1 | Player 2 |
| :--- | :--- | :--- |
| **Move Left / Right** | `A` / `D` | `ArrowLeft` / `ArrowRight` |
| **Jump / Up (Launcher)** | `W` | `ArrowUp` |
| **Block / Parry / Down (Sweep)** | `S` | `ArrowDown` |
| **Attack (3-Hit Combo)** | `Space` | `Enter` |
| **Signature Special (30% Energy)** | `R` | `.` |
| **Dash / Air Dash / Dash-Cancel** | `Q` | `/` |
| **Ultimate (100% Energy)** | `E` | `Shift` |
| **Pause / Mute** | `Esc` / `M` | `Esc` / `M` |

## Project Structure

- `index.html` — Responsive battle shell & arcade menus
- `css/style.css` — Neo-arcade HUD, damage trail bars, portraits, modals & animations
- `js/config.js` — Physics constants, 12 fighter definitions/stats, 8 stages & control storage
- `js/audio.js` — Layered Web Audio DSP SFX synthesizer & dynamic multi-track BGM
- `js/vfx.js` — Particles, melee smears, hit sparks, shockwaves, impact frames, cut-ins & camera
- `js/stages.js` — Deterministic 3-layer parallax arenas, ambient weather & stage thumbnails
- `js/renderer.js` — Cel-shaded articulated fighter rig, expressions, auras & portraits
- `js/projectiles.js` — Multi-layered Ultimates, Special projectiles & interactive Beam Clash
- `js/fighter.js` — Physics, 3-hit combos, directional attacks, 12 specials, parry & guard crush
- `js/ai.js` — 4-tier reactive CPU AI & Training Dummy controller
- `js/ui.js` — Animated menus, live character/stage previews, HUD & post-match stats
- `js/main.js` — Fixed-60Hz accumulator loop, round system, Dramatic K.O. & input handling
