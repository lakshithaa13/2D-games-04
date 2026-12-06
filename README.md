# GYROFORGE

**GYROFORGE** is a dark steampunk 2D HTML5 Canvas platformer and mechanical balance game. Step into the boots of an armored clockwork engineer navigating five escalating forge chambers—calibrating dual-ring gyroscopes, stabilizing tilting brass catwalks, reversing conveyor belts, weathering turbulent gusts and sudden jolts, dodging heavy forge hazards, and attuning glowing Aether Nodes.

Built with zero external dependencies using Vanilla JavaScript, HTML5 Canvas 2D, CSS3, and procedural Web Audio synthesis (`file://`-compatible out of the box).

---

## Key Features

- **Dual-Ring Gimbal & Momentum Gyroscope:** Independently rotate the Outer and Inner gimbal rings with rotational inertia, angular drag, wind torque, and target alignment feedback (`src/gyroscope.js`).
- **Dynamic Platform Balancing & Unstable Decks:** Gyro-linked platforms tilt dynamically under player off-center weight, wind pressure, jolts, and gimbal motion—including collapsible unstable decks with warning shudders and recovery cycles (`src/platforms.js`).
- **Interactive Conveyors & 3rd-Activation Reversals:** Traverse moving conveyor belts that reverse direction on every 3rd discrete gyroscope activation (`Q`/`E`/`Z`/`C`/`U`/`O`/`J`/`L`), accompanied by audio/visual shockwaves (`src/conveyors.js`).
- **Dynamic Gust & Lull Wind System:** Weather shifting breezes and intense gusts punctuated by calm lulls with mist atmosphere and dust motes (`src/wind.js`).
- **Escalating External Jolts:** React to telegraphed mechanical tremors that shake the camera and disturb platform stability (`src/jolts.js`).
- **Mechanical Obstacles & Recovery Mechanics:** Dodge reciprocating steam pistons, timed thermal steam jets, swinging pendulum saws, and overdriving saw-gears with clear pre-strike warnings, hull integrity damage, post-hit invulnerability, and Aether self-repair (`src/hazards.js`).
- **5 Playable Chambers & Progression Unlocks:**
  1. **Chamber I – The Awakening** (`CALIBRATION`): Teaches gimbal ring alignment, platform balancing, and node attunement.
  2. **Chamber II – Reversal Chamber** (`MODERATE`): Introduces 3x-activation conveyor reversals, moving platforms, and moderate wind.
  3. **Chamber III – Turbulent Winds** (`TURBULENT`): Tightens gimbal tolerance (`13°`) amidst strong shifting winds, jolts, and unstable wings.
  4. **Chamber IV – The Unstable Forge** (`VOLATILE`): Combines conveyor reversals, calm lull calibration, moving unstable decks, and dense hazards.
  5. **Chamber V – The Grand Gyro** (`APEX`): Multi-stage finale culminating in a Stage 2 harmonic stability hold (`≥75%` stability & balanced platforms) and the Grand Gyro Victory screen.
- **Full HUD, Scoring, Rewards & Persistence:** Live score, high score, rank medals (`S` / `A` / `B`), objective tracker, success/failure toast notifications, and `localStorage` persistence for settings and progression (`src/engine.js`, `main.js`).
- **Procedural Clockwork Audio & Visual Polish:** Synthesized mechanical SFX for gears, gyroscopes, conveyors, impacts, and nodes, plus a procedural steampunk ambient soundtrack with mute and independent SFX/Music volume controls (`src/audio.js`, `src/renderer.js`).

---

## Controls

| Action | Keys / Input |
| :--- | :--- |
| **Move Left / Right** | `A` / `D` or `Left` / `Right` Arrow |
| **Jump** (variable height + coyote time) | `W`, `Up` Arrow, or `Space` |
| **Rotate Outer Gimbal Ring** | `Q` / `E` (or `U` / `O`) |
| **Rotate Inner Gimbal Ring** | `Z` / `C` (or `J` / `L`) |
| **Trigger Conveyor Reversal** | Every 3rd press of any Gimbal key |
| **Quick Mute / Unmute Audio** | `M` (or topbar `Audio: ON` button) |
| **Pause / Resume** | `P` or `Esc` |
| **Reset Current Chamber** | `R` |
| **Quick-Switch Unlocked Chamber** | `1` – `5` |
| **Optional Pointer Thrust** | Hold mouse/touch on canvas (toggle in Settings) |

---

## How to Run

Open `index.html` directly in any modern web browser (no build step or local server required), or serve the folder over HTTP.

---

## Project Structure

- `index.html` — Viewport shell, telemetry HUD, overlays (Menu, Level Select, Settings, Pause, Victory/Complete, Standby), and ordered `<script defer>` tags.
- `style.css` — Dark steampunk industrial brass/copper/obsidian UI styling, HUD gauges, notifications, and responsive layouts.
- `main.js` — DOM bindings, HUD telemetry sync, locked/unlocked chamber cards, settings/volume controls, and toast notifications.
- `src/config.js` — Centralized theme palette, player physics/integrity constants, and default audio/FX settings.
- `src/audio.js` — Zero-asset Web Audio synthesizer for mechanical SFX and background ambient music.
- `src/camera.js` — Smooth follow 2D camera with world clamping and decay screen shake.
- `src/collision.js` — Sub-stepped AABB/tilted-platform/circle collision solver.
- `src/gyroscope.js` — Dual gimbal ring physics, momentum, alignment checks, and activation counter.
- `src/platforms.js` — Platform balancing torque solver, moving platforms, and collapsible unstable decks.
- `src/conveyors.js` — Moving/reversing conveyor belts coupled to gyroscope activations and stability.
- `src/wind.js` — Gust/Breeze/Lull wind simulation with multi-harmonic fluctuations.
- `src/jolts.js` — Escalating external tremor system with warning telegraphs.
- `src/hazards.js` — Steam pistons, thermal steam jets, pendulum saws, and gear overdrive cycles.
- `src/input.js` — Isolated keyboard and pointer/touch input manager.
- `src/levels.js` — Architecture, difficulty tiers, hazards, and objectives for all 5 chambers.
- `src/renderer.js` — Layered parallax Canvas 2D renderer with cached floor grid, lighting, HUD dials, and transitions.
- `src/engine.js` — Core `requestAnimationFrame` loop, scoring, progression unlocks, `localStorage` persistence, and state machine.
