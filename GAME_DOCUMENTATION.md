# Wind Racer — Technical Documentation

## 1. Architecture Overview
Wind Racer uses a modular, zero-dependency **IIFE namespace pattern** (`window.WindRacer`) loaded via `<script defer>` in `index.html`:
1. `trackConfig.js` — Immutable logical coordinate system (`960x620`), 3-lane road geometry, and neon color tokens.
2. `profileManager.js` — Multi-player profile registration, returning-player recognition, and per-level attempt/completion/abandoned tracking (`windRacer_profiles`).
3. `audioManager.js` — Native Web Audio API synthesizer with autoplay-safe lazy `AudioContext` initialization.
3. `vehicleRenderer.js` — Vector rendering for the player's futuristic racer.
4. `windZoneManager.js` — Wind-zone lifecycle, level-based scaling, and overlap detection.
5. `obstacleManager.js` — Procedural obstacle rows, safe-lane guarantee, AABB collision detection, and spark particles.
6. `canvasRenderer.js` — HiDPI-aware 2D canvas renderer with cached gradients and `Number.isFinite()` guards.
7. `carController.js` — Frame-rate-independent (`dt`) vehicle physics and keyboard input state.
8. `main.js` — Application bootstrap, `requestAnimationFrame` loop, HUD sync, scoring, and `localStorage` persistence.

## 2. Core Algorithms & Physics
- **Delta-Time Loop**: `dt = Math.min((timestamp - lastFrameTime) / 1000, 0.05)` prevents physics spikes on tab switches or frame drops.
- **Acceleration & Braking**: Progressive acceleration (`accelRate * (1 - 0.35 * speedRatio)`) tapers near `maxSpeedPx` (`320 px/s`), while braking (`460 px/s²`) and natural coast drag (`110 px/s²`) provide smooth deceleration.
- **Wind-Zone Physics**:
  - *Tailwind*: Raises speed cap to `410 px/s` with `tailwindAccelRate: 220`; decays smoothly at `140 px/s²` on exit.
  - *Headwind*: Applies `headwindDragRate: 170` and scales acceleration by `0.45`, floored at `0`.
  - *Crosswind*: Applies lateral force (`windLateralForce * 145 * dt`), counteracted by player steering (`270 px/s * steerFactor`) and clamped to road boundaries.

## 3. Collision Detection & Fair Spawning
- **Safe-Lane Guarantee**: `ObstacleManager.spawnRow()` places 1 or 2 obstacles per row (`ROW_SPACING` scaled by level from `310` down to `198` px), always leaving at least one open lane.
- **AABB Detection & Cooldown**: Checks `Math.abs(carX - obsX) < carHalfW + obsHalfW` and `Math.abs(carY - screenY) < carHalfH + obsHalfH` with a `0.9s` cooldown (`COOLDOWN_SEC`) to prevent repeated penalties from a single obstacle.

## 4. Scoring & Persistence
- **Score Formula**: `Math.max(100, baseScore + timeBonus + tailwindCount * 120 - collisionCount * 150)`.
- **Storage**: `localStorage` keys `windRacer_settings`, `windRacer_highScores`, and `windRacer_unlockedLevel` persist settings, top 5 scores per level, and race statistics.
