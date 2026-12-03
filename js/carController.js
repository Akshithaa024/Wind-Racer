/**
 * WIND RACER — Car Controller & Keyboard Input Module (Phase 07)
 *
 * Manages player car state, simultaneous Arrow/WASD keyboard input,
 * frame-rate-independent movement, steering tilt, road boundary clamping,
 * scroll prevention while driving, and clean reset/stop behavior.
 */

"use strict";

(function attachCarController(global) {
  const WindRacer = (global.WindRacer = global.WindRacer || {});

  const PHYSICS = Object.freeze({
    minSpeedPx: 0,         // Minimum forward speed (no reverse)
    maxSpeedPx: 320,       // Normal max forward canvas speed (pixels/sec)
    tailwindMaxSpeedPx: 410, // Boosted max speed inside tailwind zones (px/sec)
    maxDisplayKmh: 240,    // Normal max speedometer readout (KM/H)
    accelRate: 260,        // Base forward acceleration rate (px/sec^2)
    tailwindAccelRate: 220,// Additional boost acceleration inside tailwind (px/sec^2)
    boostDecayRate: 140,   // Gradual return to normal max speed after exiting zone
    headwindDragRate: 170, // Opposing drag inside headwind zones (px/sec^2)
    headwindAccelFactor: 0.45, // Reduced acceleration strength against headwind
    crosswindBaseForcePx: 145, // Base lateral push inside crosswind zones (px/sec)
    brakeRate: 460,        // Gradual braking deceleration rate (px/sec^2)
    coastDrag: 110,        // Natural deceleration when throttle is released (px/sec^2)
    baseSteerSpeedPx: 270, // Base horizontal steering speed (px/sec)
    minSteerFactor: 0.65,  // Minimum steering factor at max speed for stability
    maxTiltRad: 0.22,      // Maximum visual tilt angle (~12.6 degrees)
    tiltSmoothing: 10,     // How quickly tilt eases toward target angle
    carHalfWidth: 30,      // Car half-width + neon boundary buffer (px)
    minY: 380,             // Lower-portion clamp for maximum forward visibility
    maxY: 568,             // Bottom visible track clamp (px)
  });

  const KEY_TO_ACTION = Object.freeze({
    ArrowUp: "forward",
    KeyW: "forward",
    w: "forward",
    W: "forward",
    ArrowDown: "brake",
    KeyS: "brake",
    s: "brake",
    S: "brake",
    ArrowLeft: "left",
    KeyA: "left",
    a: "left",
    A: "left",
    ArrowRight: "right",
    KeyD: "right",
    d: "right",
    D: "right",
  });

  const SCROLL_PREVENT_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
    " ",
  ]);

  /**
   * Creates a keyboard-driven controller for the player car.
   *
   * @param {{ isGameActive: () => boolean }} options
   */
  function create(options) {
    const cfg = WindRacer.TrackConfig;
    const isGameActive = options && options.isGameActive ? options.isGameActive : () => false;

    const activeActions = new Set();

    const state = {
      x: cfg.lines.playerStartX,
      y: cfg.lines.playerStartY,
      speed: 0,
      tiltAngle: 0,
      windSpeedModifier: 0,
      windLateralForce: 0,
      steeringGrip: 1,
      levelSpeedBonus: 0,
      boostTimer: 0,
      slipperyTimer: 0,
      vehicleId: "thunder",
      maxSpeedPx: PHYSICS.maxSpeedPx,
      accelRate: PHYSICS.accelRate,
      brakeRate: PHYSICS.brakeRate,
      steerSpeedPx: PHYSICS.baseSteerSpeedPx,
      windResistance: 1.0,
    };

    function setLevel(level) {
      const gripByLevel = { 1: 1.0, 2: 0.95, 3: 0.86, 4: 0.84, 5: 0.9 };
      const speedBonusByLevel = { 1: 0, 2: 20, 3: 40, 4: 60, 5: 85 };
      state.steeringGrip = gripByLevel[level] || 1.0;
      state.levelSpeedBonus = speedBonusByLevel[level] || 0;
    }

    function activateBooster(durationSec) {
      state.boostTimer = Math.max(state.boostTimer, durationSec || 3.0);
    }

    function activateSlippery(durationSec) {
      state.slipperyTimer = Math.max(state.slipperyTimer, durationSec || 1.2);
    }

    function setVehicle(vehicleId) {
      const vehicles = WindRacer.VehicleRenderer && WindRacer.VehicleRenderer.VEHICLES;
      const spec = vehicles && vehicles[vehicleId] ? vehicles[vehicleId] : null;
      if (!spec) return;
      state.vehicleId = spec.id;
      state.maxSpeedPx = spec.physics.maxSpeedPx;
      state.accelRate = spec.physics.accelRate;
      state.brakeRate = spec.physics.brakeRate;
      state.steerSpeedPx = spec.physics.steerSpeedPx;
      state.windResistance = spec.physics.windRes;
    }

    function resolveAction(event) {
      return KEY_TO_ACTION[event.code] || KEY_TO_ACTION[event.key] || null;
    }

    function handleKeyDown(event) {
      if (!isGameActive()) {
        return;
      }

      if (SCROLL_PREVENT_KEYS.has(event.code) || SCROLL_PREVENT_KEYS.has(event.key)) {
        event.preventDefault();
      }

      const action = resolveAction(event);
      if (action) {
        activeActions.add(action);
      }
    }

    function handleKeyUp(event) {
      const action = resolveAction(event);
      if (action) {
        activeActions.delete(action);
      }
    }

    /**
     * Reduces vehicle speed on obstacle collision while allowing recovery.
     */
    function applyCollisionPenalty() {
      state.speed = Math.max(PHYSICS.minSpeedPx, state.speed * 0.45);
    }

    /**
     * Clears held keyboard inputs while preserving current speed (used on pause).
     */
    function clearInputs() {
      activeActions.clear();
    }

    /**
     * Clears held inputs and immediately zeroes velocity and tilt.
     */
    function stopMovement() {
      activeActions.clear();
      state.speed = 0;
      state.tiltAngle = 0;
      state.windSpeedModifier = 0;
      state.windLateralForce = 0;
    }

    /**
     * Resets the car to the starting line position with zero speed and tilt.
     */
    function reset() {
      stopMovement();
      state.x = cfg.lines.playerStartX;
      state.y = cfg.lines.playerStartY;
    }

    /**
     * Advances car position, speed, and tilt using frame delta time (seconds).
     *
     * @param {number} dt - Frame delta time in seconds.
     * @param {{ inTailwind?: boolean }} [env] - Optional track environment state.
     */
    function update(dt, env) {
      const forwardHeld = activeActions.has("forward");
      const brakeHeld = activeActions.has("brake");
      const leftHeld = activeActions.has("left");
      const rightHeld = activeActions.has("right");
      const inTailwind = Boolean(env && env.inTailwind);
      const inHeadwind = !inTailwind && Boolean(env && env.inHeadwind);
      const crosswindDir =
        !inTailwind && !inHeadwind && env && Number.isFinite(env.crosswindDirection)
          ? env.crosswindDirection
          : 0;
      const crosswindStrength =
        crosswindDir !== 0 && env && Number.isFinite(env.crosswindStrength)
          ? env.crosswindStrength
          : 0;
      state.windSpeedModifier = inTailwind ? 1 : inHeadwind ? -1 : 0;
      state.windLateralForce = crosswindDir * crosswindStrength;

      if (state.boostTimer > 0) {
        state.boostTimer = Math.max(0, state.boostTimer - dt);
      }
      if (state.slipperyTimer > 0) {
        state.slipperyTimer = Math.max(0, state.slipperyTimer - dt);
      }

      const effectiveMaxSpeed =
        state.maxSpeedPx + state.levelSpeedBonus + (state.boostTimer > 0 ? 95 : 0);

      // 1. Forward / Brake / Tailwind / Headwind / Natural deceleration (frame-rate independent)
      const speedRatio = Math.min(1, state.speed / effectiveMaxSpeed);
      if (brakeHeld) {
        state.speed = Math.max(PHYSICS.minSpeedPx, state.speed - state.brakeRate * dt);
      } else if (inTailwind || state.boostTimer > 0) {
        const boostAccel = forwardHeld
          ? state.accelRate * (1 - 0.25 * speedRatio) + PHYSICS.tailwindAccelRate
          : PHYSICS.tailwindAccelRate;
        state.speed = Math.min(effectiveMaxSpeed + 90, state.speed + boostAccel * dt);
      } else if (inHeadwind) {
        const netHeadwindAccel = forwardHeld
          ? state.accelRate * PHYSICS.headwindAccelFactor - PHYSICS.headwindDragRate * state.windResistance
          : -(PHYSICS.headwindDragRate * state.windResistance + PHYSICS.coastDrag * 0.5);
        state.speed = Math.max(
          PHYSICS.minSpeedPx,
          Math.min(effectiveMaxSpeed, state.speed + netHeadwindAccel * dt)
        );
      } else if (state.speed > effectiveMaxSpeed) {
        // Gradually return to normal maximum speed after exiting tailwind zone
        state.speed = Math.max(effectiveMaxSpeed, state.speed - PHYSICS.boostDecayRate * dt);
      } else if (forwardHeld) {
        // Progressive acceleration that tapers slightly near top speed
        const accelFactor = 1 - 0.35 * speedRatio;
        state.speed = Math.min(
          effectiveMaxSpeed,
          state.speed + state.accelRate * accelFactor * dt
        );
      } else {
        state.speed = Math.max(PHYSICS.minSpeedPx, state.speed - PHYSICS.coastDrag * dt);
      }

      // 2. Apply upward forward movement (clamped within visible track)
      if (state.speed > 0) {
        state.y -= state.speed * dt;
        if (state.y <= PHYSICS.minY) {
          state.y = PHYSICS.minY;
        }
      }

      // 3. Apply smooth speed-dependent lateral steering + crosswind force & clamp to road
      const steerDir = (rightHeld ? 1 : 0) - (leftHeld ? 1 : 0);
      if (steerDir !== 0) {
        const slipFactor = state.slipperyTimer > 0 ? 0.58 : 1.0;
        const steerFactor =
          (1 - (1 - PHYSICS.minSteerFactor) * speedRatio) * state.steeringGrip * slipFactor;
        state.x += steerDir * state.steerSpeedPx * steerFactor * dt;
      }

      if (state.windLateralForce !== 0) {
        state.x += state.windLateralForce * PHYSICS.crosswindBaseForcePx * state.windResistance * dt;
      }

      const minX = cfg.road.left + PHYSICS.carHalfWidth;
      const maxX = cfg.road.right - PHYSICS.carHalfWidth;
      state.x = Math.max(minX, Math.min(maxX, state.x));
      state.y = Math.max(PHYSICS.minY, Math.min(PHYSICS.maxY, state.y));

      // 4. Smoothly interpolate car steering tilt
      const targetTilt = steerDir * PHYSICS.maxTiltRad;
      const blend = Math.min(1, PHYSICS.tiltSmoothing * dt);
      state.tiltAngle += (targetTilt - state.tiltAngle) * blend;
      if (Math.abs(state.tiltAngle) < 0.001 && steerDir === 0) {
        state.tiltAngle = 0;
      }
    }

    /**
     * Returns a snapshot of car render & HUD values.
     */
    function getRenderState() {
      const speedRatio = state.speed / state.maxSpeedPx;
      return {
        x: state.x,
        y: state.y,
        speed: state.speed,
        tiltAngle: state.tiltAngle,
        speedRatio,
        vehicleId: state.vehicleId,
        displayKmh: Math.round(speedRatio * PHYSICS.maxDisplayKmh),
      };
    }

    // Attach global keyboard listeners once
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return {
      update,
      reset,
      setLevel,
      setVehicle,
      activateBooster,
      activateSlippery,
      clearInputs,
      stopMovement,
      applyCollisionPenalty,
      getRenderState,
    };
  }

  WindRacer.CarController = Object.freeze({
    create,
  });
})(window);
