/**
 * WIND RACER — Obstacle Manager Module (Phase 13)
 *
 * Manages futuristic road barriers, traffic cones, and debris across the
 * 3 racing lanes, synchronized with track scrolling. Guarantees at least
 * one safe lane per row, handles AABB collision detection with cooldown,
 * and drives brief screen shake and collision spark particles.
 */

"use strict";

(function attachObstacleManager(global) {
  const WindRacer = (global.WindRacer = global.WindRacer || {});

  const OBSTACLE_SPECS = Object.freeze({
    barrier: { width: 84, height: 22 },
    cone: { width: 28, height: 28 },
    debris: { width: 44, height: 26 },
    puddle: { width: 64, height: 28, nonBlocking: true },
    ice: { width: 70, height: 32, nonBlocking: true },
    rock: { width: 42, height: 36 },
    laser: { width: 92, height: 14 },
  });

  const TYPES = ["barrier", "cone", "debris"];
  const OBSTACLE_GAP_SEC = Object.freeze({ 1: 9, 2: 8, 3: 7, 4: 6, 5: 5 });
  const ROW_SPACING = 1050;
  const COOLDOWN_SEC = 0.9;
  const SHAKE_SEC = 0.25;
  const WARNING_SEC = 1.25;

  function create() {
    const cfg = WindRacer.TrackConfig;
    let obstacles = [];
    let particles = [];
    let nextRowWorldY = -220;
    let rowCounter = 0;
    let cooldownTimer = 0;
    let shakeTimer = 0;
    let warningTimer = 0;
    let currentLevel = 1;
    let rowSpacing = ROW_SPACING;

    function setLevel(level) {
      currentLevel = Math.max(1, Math.min(5, Number(level) || 1));
      rowSpacing = Math.max(190, 310 - (currentLevel - 1) * 28);
      reset();
    }

    function spawnRow(worldY) {
      if (!cfg) {
        return;
      }

      const laneCount = cfg.road.laneCount;
      // Guarantee at least one reachable safe lane (shifts by at most 1 lane per row)
      const safeLane = Math.abs((rowCounter % 4) - 2) % laneCount;
      const count = rowCounter % 2 === 0 ? 1 : 2;
      let placed = 0;

      for (let lane = 0; lane < laneCount && placed < count; lane += 1) {
        if (lane === safeLane) {
          continue;
        }
        let type = TYPES[(rowCounter + lane) % TYPES.length];
        if (currentLevel === 3 && (rowCounter + lane) % 3 === 0) {
          type = "puddle";
        } else if (currentLevel === 4) {
          type = (rowCounter + lane) % 3 === 0 ? "ice" : (rowCounter + lane) % 2 === 0 ? "rock" : "barrier";
        } else if (currentLevel === 5) {
          type = (rowCounter + lane) % 2 === 0 ? "laser" : "debris";
        }
        const spec = OBSTACLE_SPECS[type];
        obstacles.push({
          type,
          lane,
          worldY,
          width: spec.width,
          height: spec.height,
          nonBlocking: Boolean(spec.nonBlocking),
          hit: false,
        });
        placed += 1;
      }

      rowCounter += 1;
    }

    function spawnCollisionParticles(x, y) {
      const colors = ["#ff3b5c", "#ff8c1a", "#facc15", "#00f0ff"];
      for (let i = 0; i < 14; i += 1) {
        const angle = (Math.PI * 2 * i) / 14;
        const speed = 90 + (i % 4) * 45;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.35 + (i % 3) * 0.08,
          maxLife: 0.5,
          color: colors[i % colors.length],
        });
      }
    }

    function reset() {
      obstacles = [];
      particles = [];
      nextRowWorldY = -220;
      rowCounter = 0;
      cooldownTimer = 0;
      shakeTimer = 0;
      warningTimer = 0;

      // Seed initial upcoming obstacle rows with generous spacing
      for (let i = 0; i < 2; i += 1) {
        spawnRow(nextRowWorldY);
        nextRowWorldY -= 900;
      }
    }

    function update(dt, carState, scrollOffset) {
      if (!cfg) {
        return {
          collided: false,
          shakeX: 0,
          shakeY: 0,
          showWarning: false,
          particles,
        };
      }

      const safeDt = Number.isFinite(dt) ? dt : 0;
      const safeScroll = Number.isFinite(scrollOffset) ? scrollOffset : 0;
      const { logicalHeight, road } = cfg;

      if (cooldownTimer > 0) {
        cooldownTimer = Math.max(0, cooldownTimer - safeDt);
      }
      if (shakeTimer > 0) {
        shakeTimer = Math.max(0, shakeTimer - safeDt);
      }
      if (warningTimer > 0) {
        warningTimer = Math.max(0, warningTimer - safeDt);
      }

      // Update collision spark particles
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.life -= safeDt;
        if (p.life <= 0) {
          particles.splice(i, 1);
        }
      }

      const currentSpeedPx = carState && Number.isFinite(carState.speed) ? carState.speed : 0;
      const gapSec = OBSTACLE_GAP_SEC[currentLevel] || 6;
      const effectiveSpacing = Math.max(1050, currentSpeedPx * gapSec);

      // Spawn new rows ahead of the visible track
      while (nextRowWorldY + safeScroll > -effectiveSpacing) {
        spawnRow(nextRowWorldY);
        nextRowWorldY -= effectiveSpacing;
      }

      const carX = carState && Number.isFinite(carState.x) ? carState.x : road.centerX;
      const carY = carState && Number.isFinite(carState.y) ? carState.y : cfg.lines.playerStartY;
      const carHalfW = 18;
      const carHalfH = 26;

      let collided = false;
      let hitSlippery = false;

      for (let i = obstacles.length - 1; i >= 0; i -= 1) {
        const obs = obstacles[i];
        const screenY = obs.worldY + safeScroll;

        // Remove obstacles once they move outside the visible racing area
        if (screenY > logicalHeight + 60) {
          obstacles.splice(i, 1);
          continue;
        }

        if (obs.hit || (!obs.nonBlocking && cooldownTimer > 0)) {
          continue;
        }

        const obsX =
          road.left +
          obs.lane * road.laneWidth +
          road.laneWidth / 2 +
          (currentLevel >= 3 && (obs.type === "debris" || obs.type === "laser")
            ? Math.sin(safeScroll * 0.015 + obs.lane) * 34
            : 0);
        obs.renderX = obsX;
        const obsHalfW = obs.width / 2;
        const obsHalfH = obs.height / 2;

        const overlapsX = Math.abs(carX - obsX) < carHalfW + obsHalfW;
        const overlapsY = Math.abs(carY - screenY) < carHalfH + obsHalfH;

        if (overlapsX && overlapsY) {
          if (obs.nonBlocking) {
            hitSlippery = true;
          } else {
            obs.hit = true;
            collided = true;
            cooldownTimer = COOLDOWN_SEC;
            shakeTimer = SHAKE_SEC;
            warningTimer = WARNING_SEC;
            spawnCollisionParticles(carX, carY);
          }
        }
      }

      const shakeIntensity = shakeTimer > 0 ? (shakeTimer / SHAKE_SEC) * 6 : 0;
      const shakeX = shakeIntensity > 0 ? (Math.random() * 2 - 1) * shakeIntensity : 0;
      const shakeY = shakeIntensity > 0 ? (Math.random() * 2 - 1) * shakeIntensity : 0;

      return {
        collided,
        hitSlippery,
        shakeX,
        shakeY,
        showWarning: warningTimer > 0,
        particles,
      };
    }

    function getObstacles() {
      return obstacles;
    }

    function getParticles() {
      return particles;
    }

    function isWarningActive() {
      return warningTimer > 0;
    }

    reset();

    return {
      update,
      reset,
      setLevel,
      getObstacles,
      getParticles,
      isWarningActive,
    };
  }

  WindRacer.ObstacleManager = Object.freeze({
    create,
  });
})(window);
