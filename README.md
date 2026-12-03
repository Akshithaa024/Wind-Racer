# Wind Racer

- **Game Title:** Wind Racer
- **Game ID:** G0061
- **Project Name:** GAMEHUB
- **Team ID:** T033

## Game Introduction
**Wind Racer** is a futuristic, neon-themed 2D top-down racing game built with pure HTML5, CSS3, and vanilla JavaScript. Players pilot a high-speed cybernetic racer across a 3-lane glowing circuit where dynamic wind zones—**Tailwinds**, **Headwinds**, and **Crosswinds**—directly shape racing strategy.

## Game Objective
Reach the finish line across five progressively challenging levels in the fastest possible time while maximizing tailwind boosts, counteracting crosswinds, and avoiding futuristic track obstacles to achieve the highest score and an **S** performance rating.

## Game Concept
Unlike traditional lane racers that rely solely on static obstacles, Wind Racer makes **wind-zone positioning** the core mechanic:
- **Tailwinds** reward risk-taking with speed boosts above normal limits.
- **Headwinds** penalize poor lane choice with drag and reduced acceleration.
- **Crosswinds** push the car laterally, requiring active steering counteraction.

## Technologies Used
- **HTML5** (Semantic structure & `<canvas>` 2D rendering)
- **CSS3** (Futuristic neon theme, responsive viewport layout, CSS Grid/Flexbox, keyframe animations)
- **Vanilla JavaScript (ES6+)** (Modular IIFE architecture, `requestAnimationFrame` delta-time loop, Web Audio API synthesizer, `localStorage` persistence)

## Game Features
- **5 Unlocked Levels** (Beginner to Expert, `600m` to `1500m`)
- **3 Dynamic Wind-Zone Types** (Tailwind, Headwind, Crosswind) with animated directional arrows and particles
- **Futuristic Obstacles** (Road Barriers, Traffic Cones, Cybernetic Debris) with AABB collision detection, cooldown, screen shake, and spark particles
- **Real-Time HUD** (Speedometer in KM/H, Race Timer, Remaining Distance, Progress Bar, Level Badge)
- **Scoring & Rating System** (`S`, `A`, `B`, `C`, `D`) with `NEW HIGH SCORE!` detection
- **Persistent High Scores & Statistics** per level via `localStorage`
- **Synthesized Web Audio API** (Menu & Race electronic music, speed-reactive engine audio, filtered-noise wind whooshes, impact thuds, UI feedback, and separate Music/SFX volume & mute controls)

## Keyboard Controls
| Key | Action |
|---|---|
| `W` / `Up Arrow` | Accelerate |
| `S` / `Down Arrow` | Brake / Decelerate |
| `A` / `Left Arrow` | Steer Left |
| `D` / `Right Arrow` | Steer Right |
| `Escape` | Pause / Resume (or Return to Menu on secondary screens) |

## Five-Level System
All 5 levels are permanently unlocked and playable at any time, each with a unique visual theme and gameplay profile:
1. **Level 1 – Breeze Runner** (`600m`): Cyan neon, frequent tailwinds, gentle handling.
2. **Level 2 – Desert Drift** (`800m`): Orange desert, animated sand particles, moderate crosswinds.
3. **Level 3 – Storm Chase** (`1000m`): Dark blue storm, rain & lightning, strong headwinds, reduced steering grip.
4. **Level 4 – Wind Fury** (`1200m`): Purple mountains, moving debris obstacles, strong crosswinds.
5. **Level 5 – Ultimate Wind Master** (`1500m`): Red cyber storm, all wind types, advanced obstacles.

## Wind-Zone Mechanics
- **Tailwind (Green / Cyan)**: Forward-pointing arrows; boosts speed up to `410 px/s` (above the normal `320 px/s` cap) and displays `TAILWIND BOOST ACTIVE`.
- **Headwind (Red / Orange)**: Opposing arrows; applies drag and reduces acceleration strength, displaying `HEADWIND – SPEED REDUCED` (never reverses the car).
- **Crosswind (Purple / Yellow)**: Sideways arrows (left-to-right or right-to-left) with varying strength; pushes the car laterally within road boundaries and displays `CROSSWIND – CONTROL YOUR STEERING`.

## Scoring System
- **Base Score**: `1000` (Level 1) up to `2500` (Level 5)
- **Time Bonus**: `+25` points per second faster than par time
- **Tailwind Bonus**: `+120` points per tailwind zone utilized
- **Collision Penalty**: `-150` points per obstacle collision
- **Performance Rating**: `S`, `A`, `B`, `C`, or `D` based on score, time, and collisions

## High Scores and Statistics
- Tracks **Total Races Played**, **Races Completed**, **Levels Completed**, and per-level **Best Time**, **Top Speed**, and **Top 5 Scores** in `localStorage`.
- Incomplete/abandoned races are never recorded as completed.
- Includes a **Reset Statistics** option with confirmation.

## Project Folder Structure
```text
Wind-Racer-G0061/
├── index.html              # Main application shell, screens, HUD, overlays
├── css/
│   └── style.css           # Neon futuristic theme, responsive layout, animations
├── js/
│   ├── trackConfig.js      # Logical canvas dimensions, lane geometry, color palette
│   ├── audioManager.js     # Web Audio API synthesizer (music, engine, wind, SFX)
│   ├── vehicleRenderer.js  # Player car vector rendering
│   ├── windZoneManager.js  # Tailwind, headwind, crosswind spawning & detection
│   ├── obstacleManager.js  # Obstacle spawning, safe-lane guarantee & AABB collisions
│   ├── canvasRenderer.js   # HiDPI 60 FPS track, scenery, zones & particle renderer
│   ├── carController.js    # Frame-rate-independent physics & keyboard input
│   └── main.js             # Screen navigation, game loop, HUD, scoring & storage
├── README.md               # Project overview and user guide
├── GAME_DOCUMENTATION.md   # Technical architecture and algorithms
└── TEST_REPORT.md          # Phase 19/20 verification and test report
```

## Instructions to Run the Game
1. Download or clone the `Wind-Racer-G0061` folder.
2. Open `index.html` directly in **Google Chrome** (no build step, server, or external dependencies required).
3. Click **START**, enter your racer name, select any of the 5 levels and 5 vehicles, and race!
4. To run automated logic tests, open `tests/logicTests.html` in Google Chrome.

## Screenshots
*Screenshots can be captured directly from Chrome during live gameplay.*

## Future Enhancement Possibilities
- Local multiplayer / ghost lap replay
- Additional weather effects (e.g., neon rain)
- Mobile touch-screen steering controls
