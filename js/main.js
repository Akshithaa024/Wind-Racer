/**
 * WIND RACER — Phase 05 Home Screen & Menu Navigation Controller
 *
 * Responsibilities:
 *  - Manage smooth screen transitions between Home and secondary screens.
 *  - Handle Difficulty selection placeholder feedback.
 *  - Persist Sound and Reduced Motion preferences via LocalStorage.
 *  - Render an empty state for High Scores when no real records exist.
 *  - Animate decorative neon wind particles on the background canvas.
 */

"use strict";

const STORAGE_KEYS = Object.freeze({
  settings: "windRacer_settings",
  highScores: "windRacer_highScores",
  unlockedLevel: "windRacer_unlockedLevel",
});

const DEFAULT_SETTINGS = Object.freeze({
  soundEnabled: true,
  reducedMotion: false,
  musicVolume: 0.45,
  sfxVolume: 0.65,
});

/**
 * Safely reads and parses JSON from LocalStorage.
 *
 * @template T
 * @param {string} key - LocalStorage key name.
 * @param {T} fallback - Value returned when missing or unreadable.
 * @returns {T}
 */
function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

/**
 * Safely writes JSON data to LocalStorage.
 *
 * @param {string} key - LocalStorage key name.
 * @param {unknown} value - Serializable value to store.
 * @returns {boolean} True when saved successfully.
 */
function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

/* ==========================================================================
   1. Screen Navigation Controller
   ========================================================================== */

let activeScreenId = "screen-welcome";
let transitionTimerId = null;
let gameRenderer = null;
let carController = null;
let windZoneManager = null;
let obstacleManager = null;
let collectibleManager = null;
let coinsCollected = 0;
let coinBonusPoints = 0;
let boostersCollected = 0;
let hasShield = false;
let audioManager = null;
let profileManager = null;
let lastObstacleFrame = { shakeX: 0, shakeY: 0, showWarning: false };
let gameLoopId = null;
let lastFrameTime = null;
let currentLevel = 1;
let selectedVehicleId = readStorage("windRacer_selectedVehicle", "thunder");
let currentAttemptNumber = 1;
let hasAttemptStarted = false;
let unlockedLevel = 5;
writeStorage(STORAGE_KEYS.unlockedLevel, unlockedLevel);

const LEVEL_CONFIG = Object.freeze({
  1: { name: "Breeze Runner", distanceMeters: 600, baseScore: 1000, parTimeSec: 25, badgeClass: "diff-easy" },
  2: { name: "Desert Drift", distanceMeters: 800, baseScore: 1300, parTimeSec: 33, badgeClass: "diff-easy" },
  3: { name: "Storm Chase", distanceMeters: 1000, baseScore: 1600, parTimeSec: 40, badgeClass: "diff-medium" },
  4: { name: "Wind Fury", distanceMeters: 1200, baseScore: 2000, parTimeSec: 48, badgeClass: "diff-hard" },
  5: { name: "Ultimate Wind Master", distanceMeters: 1500, baseScore: 2500, parTimeSec: 58, badgeClass: "diff-hard" },
});

let trackScrollY = 0;
let raceTimeSec = 0;
let distanceMeters = 0;
let isPaused = false;
let isRaceCompleted = false;
let maxSpeedKmh = 0;
let speedSumKmh = 0;
let speedSampleCount = 0;
let collisionCount = 0;
let tailwindCount = 0;
let headwindCount = 0;
let crosswindCount = 0;
let lastWindType = null;

/**
 * Formats elapsed seconds as MM:SS.
 *
 * @param {number} totalSeconds
 * @returns {string}
 */
function formatRaceTime(totalSeconds) {
  const wholeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(wholeSeconds / 60)).padStart(2, "0");
  const secs = String(wholeSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function getTargetDistance() {
  const cfg = LEVEL_CONFIG[currentLevel] || LEVEL_CONFIG[1];
  return cfg.distanceMeters;
}

/**
 * Syncs Speed, Timer, Remaining Distance, and Progress Bar HUD elements.
 *
 * @param {number} displayKmh
 */
function syncRaceHud(displayKmh) {
  const targetDistance = getTargetDistance();
  const remainingMeters = Math.max(0, Math.ceil(targetDistance - distanceMeters));
  const progressPct = Math.min(100, Math.max(0, (distanceMeters / targetDistance) * 100));

  const speedEl = document.getElementById("hud-speed");
  if (speedEl) {
    speedEl.textContent = String(displayKmh);
  }

  const timerEl = document.getElementById("hud-timer");
  if (timerEl) {
    timerEl.textContent = formatRaceTime(raceTimeSec);
  }

  const distanceEl = document.getElementById("hud-distance");
  if (distanceEl) {
    distanceEl.textContent = String(remainingMeters);
  }

  const fillEl = document.getElementById("race-progress-fill");
  if (fillEl) {
    fillEl.style.width = `${progressPct.toFixed(1)}%`;
  }

  const pctEl = document.getElementById("race-progress-pct");
  if (pctEl) {
    pctEl.textContent = `${Math.floor(progressPct)}%`;
  }
}

function setWindIndicatorsVisible(
  tailwindVisible,
  headwindVisible,
  crosswindVisible,
  collisionVisible
) {
  const tailwindEl = document.getElementById("tailwind-indicator");
  if (tailwindEl) {
    tailwindEl.hidden = !tailwindVisible;
  }

  const headwindEl = document.getElementById("headwind-indicator");
  if (headwindEl) {
    headwindEl.hidden = !headwindVisible;
  }

  const crosswindEl = document.getElementById("crosswind-indicator");
  if (crosswindEl) {
    crosswindEl.hidden = !crosswindVisible;
  }

  const collisionEl = document.getElementById("collision-indicator");
  if (collisionEl) {
    collisionEl.hidden = !collisionVisible;
  }
}

/**
 * Renders the current game canvas frame and syncs the HUD.
 */
function renderGameFrame() {
  if (!gameRenderer) {
    return;
  }

  const carState = carController ? carController.getRenderState() : null;
  const windState = windZoneManager
    ? {
        zones: windZoneManager.getZones(),
        isTailwindActive: windZoneManager.isTailwindActive(),
        isHeadwindActive: windZoneManager.isHeadwindActive(),
        isCrosswindActive: windZoneManager.isCrosswindActive(),
        crosswindDirection: windZoneManager.getCrosswindDirection(),
      }
    : null;
  const obstacleState = obstacleManager
    ? {
        obstacles: obstacleManager.getObstacles(),
        particles: obstacleManager.getParticles(),
        shakeX: lastObstacleFrame.shakeX,
        shakeY: lastObstacleFrame.shakeY,
      }
    : null;

  const remainingMeters = Math.max(0, getTargetDistance() - distanceMeters);
  const carY = carState && Number.isFinite(carState.y) ? carState.y : 544;
  const finishLineY = remainingMeters <= 120 ? carY - remainingMeters * 5.2 : null;

  const collectibleState = collectibleManager
    ? { items: collectibleManager.getItems(), hasShield }
    : null;

  gameRenderer.render(
    carState,
    trackScrollY,
    windState,
    obstacleState,
    finishLineY,
    collectibleState
  );
  syncRaceHud(carState ? carState.displayKmh : 0);
  const coinsEl = document.getElementById("hud-coins");
  if (coinsEl) coinsEl.textContent = String(coinsCollected);

  const scoreEl = document.getElementById("hud-score");
  if (scoreEl) {
    const liveScore = Math.max(0, coinBonusPoints - collisionCount * 150);
    scoreEl.textContent = String(liveScore);
  }

  const hitsEl = document.getElementById("hud-collisions");
  if (hitsEl) hitsEl.textContent = String(collisionCount);

  const powerEl = document.getElementById("hud-powerup");
  if (powerEl) {
    powerEl.textContent = hasShield ? "Shield" : "None";
  }

  const windDirEl = document.getElementById("hud-wind-dir");
  if (windDirEl && windZoneManager) {
    if (windZoneManager.isTailwindActive()) {
      windDirEl.textContent = "↑ Tailwind";
    } else if (windZoneManager.isHeadwindActive()) {
      windDirEl.textContent = "↓ Headwind";
    } else if (windZoneManager.isCrosswindActive()) {
      windDirEl.textContent = windZoneManager.getCrosswindDirection() < 0 ? "← Cross" : "→ Cross";
    } else {
      windDirEl.textContent = "Calm";
    }
  }

  const debugEl = document.getElementById("debug-hud");
  if (debugEl && gameRenderer.getDebugInfo) {
    const dbg = gameRenderer.getDebugInfo();
    const vehicles = window.WindRacer && window.WindRacer.VehicleRenderer && window.WindRacer.VehicleRenderer.VEHICLES;
    const vSpec = vehicles && vehicles[selectedVehicleId] ? vehicles[selectedVehicleId] : null;
    const gripMap = { 1: "1.00", 2: "0.95", 3: "0.86", 4: "0.84", 5: "0.90" };
    debugEl.textContent =
      `Level: ${dbg.levelId} | Env: ${dbg.environment} | Renderer: ${dbg.renderer} | ` +
      `Vehicle: ${vSpec ? vSpec.name : selectedVehicleId} (Max:${vSpec ? vSpec.physics.maxSpeedPx : 320}, ` +
      `Acc:${vSpec ? vSpec.physics.accelRate : 260}, WindRes:${vSpec ? vSpec.physics.windRes : 1}) | ` +
      `Grip: ${gripMap[currentLevel] || "1.00"}`;
  }
  setWindIndicatorsVisible(
    Boolean(windState && windState.isTailwindActive),
    Boolean(windState && windState.isHeadwindActive),
    Boolean(windState && windState.isCrosswindActive),
    Boolean(lastObstacleFrame.showWarning)
  );
}

/**
 * Frame-rate-independent requestAnimationFrame loop while on the Game screen.
 *
 * @param {number} timestamp
 */
function gameLoopTick(timestamp) {
  if (activeScreenId !== "screen-game" || isPaused || isRaceCompleted || document.hidden) {
    gameLoopId = null;
    lastFrameTime = null;
    return;
  }

  if (lastFrameTime === null) {
    lastFrameTime = timestamp;
  }

  // Cap delta time to 50ms to prevent sudden jumps
  const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.05);
  lastFrameTime = timestamp;

  if (carController) {
    const preState = carController.getRenderState();
    const windStatus = windZoneManager
      ? windZoneManager.update(preState, trackScrollY)
      : {
          isTailwindActive: false,
          isHeadwindActive: false,
          isCrosswindActive: false,
          crosswindDirection: 0,
          crosswindStrength: 0,
        };
    carController.update(dt, {
      inTailwind: windStatus.isTailwindActive,
      inHeadwind: windStatus.isHeadwindActive,
      crosswindDirection: windStatus.crosswindDirection,
      crosswindStrength: windStatus.crosswindStrength,
    });
    const postState = carController.getRenderState();
    if (obstacleManager) {
      lastObstacleFrame = obstacleManager.update(dt, postState, trackScrollY);
      if (lastObstacleFrame.hitSlippery) {
        carController.activateSlippery(1.2);
      }
      if (lastObstacleFrame.collided) {
        if (hasShield) {
          hasShield = false;
          if (audioManager) audioManager.playPowerup();
        } else {
          collisionCount += 1;
          carController.applyCollisionPenalty();
          if (audioManager) {
            audioManager.playCollision();
          }
        }
      }
    }
    if (collectibleManager) {
      const cRes = collectibleManager.update(postState, trackScrollY);
      if (cRes.coinsCollected > 0) {
        coinsCollected += cRes.coinsCollected;
        coinBonusPoints += cRes.bonusPoints;
        const cPop = document.getElementById("hud-coin-pop");
        const sPop = document.getElementById("hud-score-pop");
        if (cPop) {
          cPop.textContent = `+${cRes.coinsCollected}`;
          cPop.hidden = false;
          window.setTimeout(() => {
            cPop.hidden = true;
          }, 800);
        }
        if (sPop) {
          sPop.textContent = `+${cRes.bonusPoints}`;
          sPop.hidden = false;
          window.setTimeout(() => {
            sPop.hidden = true;
          }, 800);
        }
        if (audioManager) audioManager.playCoin();
      }
      if (cRes.boostActivated) {
        boostersCollected += 1;
        carController.activateBooster(3.0);
        if (audioManager) audioManager.playPowerup();
      }
      if (cRes.shieldActivated) {
        hasShield = true;
        if (audioManager) audioManager.playPowerup();
      }
    }
    const carState = carController.getRenderState();
    const speedPx = Number.isFinite(carState.speed) ? carState.speed : 0;
    const displayKmh = Number.isFinite(carState.displayKmh) ? carState.displayKmh : 0;
    trackScrollY += speedPx * dt;
    distanceMeters += (displayKmh / 3.6) * dt;

    if (displayKmh > maxSpeedKmh) {
      maxSpeedKmh = displayKmh;
    }
    speedSumKmh += displayKmh;
    speedSampleCount += 1;

    const currentWindType = windStatus.isTailwindActive
      ? "tailwind"
      : windStatus.isHeadwindActive
        ? "headwind"
        : windStatus.isCrosswindActive
          ? "crosswind"
          : null;
    if (currentWindType && currentWindType !== lastWindType) {
      if (currentWindType === "tailwind") tailwindCount += 1;
      else if (currentWindType === "headwind") headwindCount += 1;
      else if (currentWindType === "crosswind") crosswindCount += 1;
      if (audioManager) {
        audioManager.playWindSound(currentWindType);
      }
    }
    lastWindType = currentWindType;

    if (audioManager) {
      audioManager.updateEngine(carState.speedRatio, isPaused);
    }
  }

  raceTimeSec += dt;

  if (distanceMeters >= getTargetDistance()) {
    distanceMeters = getTargetDistance();
    completeRace();
    return;
  }

  renderGameFrame();
  gameLoopId = window.requestAnimationFrame(gameLoopTick);
}

/**
 * Starts the game animation loop if not already running.
 */
function startGameLoop() {
  if (gameLoopId !== null) {
    window.cancelAnimationFrame(gameLoopId);
    gameLoopId = null;
  }
  if (audioManager) {
    audioManager.startMusic("race");
  }
  lastFrameTime = null;
  renderGameFrame();
  gameLoopId = window.requestAnimationFrame(gameLoopTick);
}

function setPauseOverlayVisible(visible) {
  const overlay = document.getElementById("game-pause-overlay");
  if (overlay) {
    overlay.hidden = !visible;
  }
}

/**
 * Pauses the active race and shows the pause overlay.
 */
function pauseGame() {
  if (activeScreenId !== "screen-game" || isPaused) {
    return;
  }

  isPaused = true;
  if (gameLoopId !== null) {
    window.cancelAnimationFrame(gameLoopId);
    gameLoopId = null;
  }
  lastFrameTime = null;

  if (carController) {
    carController.clearInputs();
  }

  if (audioManager) {
    audioManager.stopEngine();
  }

  setPauseOverlayVisible(true);
}

/**
 * Resumes the paused race and restarts the animation loop.
 */
function resumeGame() {
  if (activeScreenId !== "screen-game" || !isPaused) {
    return;
  }

  setPauseOverlayVisible(false);
  const cdOverlay = document.getElementById("resume-countdown-overlay");
  const cdText = document.getElementById("resume-countdown-text");
  if (!cdOverlay || !cdText) {
    isPaused = false;
    startGameLoop();
    return;
  }

  const steps = ["3", "2", "1", "GO!"];
  let idx = 0;
  cdText.textContent = steps[idx];
  cdOverlay.hidden = false;
  if (audioManager) audioManager.playCountdownBeep(false);

  const timer = window.setInterval(() => {
    idx += 1;
    if (idx >= steps.length) {
      window.clearInterval(timer);
      cdOverlay.hidden = true;
      isPaused = false;
      startGameLoop();
      return;
    }
    cdText.textContent = steps[idx];
    if (audioManager) audioManager.playCountdownBeep(steps[idx] === "GO!");
  }, 650);
}

/**
 * Toggles pause state while on the Game screen.
 */
function togglePause() {
  if (isPaused) {
    resumeGame();
  } else {
    pauseGame();
  }
}

function setCompleteOverlayVisible(visible) {
  const overlay = document.getElementById("race-complete-overlay");
  if (overlay) {
    overlay.hidden = !visible;
  }
}

function calculateRating(score, collisions, parTimeSec) {
  if (collisions === 0 && raceTimeSec <= parTimeSec * 0.95) return "S";
  if (score >= 1600 && collisions <= 1) return "A";
  if (score >= 1150) return "B";
  if (score >= 750) return "C";
  return "D";
}

function completeRace() {
  if (isRaceCompleted) {
    return;
  }
  isRaceCompleted = true;

  if (gameLoopId !== null) {
    window.cancelAnimationFrame(gameLoopId);
    gameLoopId = null;
  }
  lastFrameTime = null;

  if (carController) {
    carController.stopMovement();
  }

  if (audioManager) {
    audioManager.stopEngine();
  }

  if (audioManager) {
    audioManager.stopEngine();
    if (activeScreenId !== "screen-game") {
      audioManager.startMusic("menu");
    }
  }

  setWindIndicatorsVisible(false, false, false, false);
  renderGameFrame();

  const cfg = LEVEL_CONFIG[currentLevel] || LEVEL_CONFIG[1];
  const timeBonus = Math.max(0, Math.round((cfg.parTimeSec - raceTimeSec) * 25));
  const tailwindBonus = tailwindCount * 120;
  const collisionPenalty = collisionCount * 150;
  const finalScore = Math.max(
    100,
    cfg.baseScore + timeBonus + tailwindBonus + coinBonusPoints - collisionPenalty
  );
  const avgSpeedKmh =
    speedSampleCount > 0 ? Math.round(speedSumKmh / speedSampleCount) : 0;
  const rating = calculateRating(finalScore, collisionCount, cfg.parTimeSec);

  if (currentLevel >= unlockedLevel && unlockedLevel < 5) {
    unlockedLevel = currentLevel + 1;
    writeStorage(STORAGE_KEYS.unlockedLevel, unlockedLevel);
    updateLevelCardsUI();
  }

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  setText(
    "complete-heading",
    currentLevel === 5 ? "CHAMPION! ALL 5 LEVELS COMPLETED" : `LEVEL ${currentLevel} COMPLETE`
  );
  setText("complete-rating", rating);
  setText("complete-score", String(finalScore));
  setText("stat-time", formatRaceTime(raceTimeSec));
  setText("stat-max-speed", `${maxSpeedKmh} KM/H`);
  setText("stat-avg-speed", `${avgSpeedKmh} KM/H`);
  setText("stat-collisions", String(collisionCount));
  setText("stat-wind-zones", `${tailwindCount} / ${headwindCount} / ${crosswindCount}`);

  const nextLevelBtn = document.getElementById("btn-next-level");
  if (nextLevelBtn) {
    nextLevelBtn.hidden = currentLevel >= 5;
  }

  const activePlayer = profileManager ? profileManager.getActivePlayer() : null;
  const playerName = activePlayer ? activePlayer.name : "Racer";
  const lvlCfg = LEVEL_CONFIG[currentLevel] || LEVEL_CONFIG[1];

  const isNewHighScore = recordRaceCompletion(currentLevel, {
    player: playerName,
    score: finalScore,
    timeSec: raceTimeSec,
    maxSpeedKmh,
    avgSpeedKmh,
    collisions: collisionCount,
    tailwindCount,
    headwindCount,
    crosswindCount,
    rating,
  });

  if (profileManager) {
    const vehicles =
      window.WindRacer &&
      window.WindRacer.VehicleRenderer &&
      window.WindRacer.VehicleRenderer.VEHICLES;
    const vSpec = vehicles && vehicles[selectedVehicleId] ? vehicles[selectedVehicleId] : null;
    profileManager.recordAttemptComplete(currentLevel, {
      score: finalScore,
      timeSec: raceTimeSec,
      maxSpeedKmh,
      coins: coinsCollected,
      collisions: collisionCount,
      boosters: boostersCollected,
      vehicleName: vSpec ? vSpec.name : "Thunder GT",
    });
  }
  hasAttemptStarted = false;

  setText("stat-player-name", playerName);
  setText("stat-level-attempt", `Level ${currentLevel} (${lvlCfg.name}) #${currentAttemptNumber}`);

  const newBestBadge = document.getElementById("new-high-score-badge");
  if (newBestBadge) {
    newBestBadge.hidden = !isNewHighScore;
  }

  const resetStatsBtn = document.getElementById("btn-reset-stats");
  if (resetStatsBtn) {
    resetStatsBtn.addEventListener("click", () => {
      if (window.confirm("Reset all high scores and race statistics? Unlocked levels will be preserved.")) {
        writeStorage(STORAGE_KEYS.highScores, createDefaultStats());
        renderHighScores();
      }
      resetStatsBtn.blur();
    });
  }

  renderHighScores();
  if (currentLevel === 5 && profileManager && profileManager.getConsolidatedSummary) {
    const summary = profileManager.getConsolidatedSummary();
    if (summary && summary.totalLevelsCompleted === 5) {
      renderVictoryScreen(summary);
      navigateTo("screen-victory");
      return;
    }
  }
  setCompleteOverlayVisible(true);
}

/**
 * Resets timer, distance, track scroll, and car position, then starts the loop.
 */
function restartGame() {
  isPaused = false;
  isRaceCompleted = false;
  setPauseOverlayVisible(false);
  setCompleteOverlayVisible(false);
  trackScrollY = 0;
  raceTimeSec = 0;
  distanceMeters = 0;
  maxSpeedKmh = 0;
  speedSumKmh = 0;
  speedSampleCount = 0;
  collisionCount = 0;
  tailwindCount = 0;
  headwindCount = 0;
  crosswindCount = 0;
  lastWindType = null;

  if (carController) {
    carController.reset();
  }

  if (windZoneManager) {
    windZoneManager.reset();
  }

  if (obstacleManager) {
    obstacleManager.reset();
  }
  lastObstacleFrame = { shakeX: 0, shakeY: 0, showWarning: false };

  setWindIndicatorsVisible(false, false, false, false);
  syncRaceHud(0);
  startGameLoop();
}

/**
 * Stops car movement and cancels the active game animation loop.
 */
function stopGameLoop() {
  isPaused = false;
  setPauseOverlayVisible(false);

  if (gameLoopId !== null) {
    window.cancelAnimationFrame(gameLoopId);
    gameLoopId = null;
  }
  lastFrameTime = null;

  if (carController) {
    carController.stopMovement();
  }

  if (audioManager) {
    audioManager.stopEngine();
  }

  if (audioManager) {
    audioManager.stopEngine();
    if (activeScreenId !== "screen-game") {
      audioManager.startMusic("menu");
    }
  }

  if (windZoneManager) {
    windZoneManager.reset();
  }

  if (obstacleManager) {
    obstacleManager.reset();
  }
  lastObstacleFrame = { shakeX: 0, shakeY: 0, showWarning: false };

  setWindIndicatorsVisible(false, false, false, false);
  syncRaceHud(0);

  if (activeScreenId === "screen-game") {
    renderGameFrame();
  }
}

/**
 * Switches the visible screen with a smooth fade/slide transition
 * and moves keyboard focus to the newly opened screen heading or primary button.
 *
 * @param {string} targetId - The ID of the target <section class="screen">.
 */
function navigateTo(targetId) {
  if (!targetId || targetId === activeScreenId) {
    return;
  }

  const currentScreen = document.getElementById(activeScreenId);
  const nextScreen = document.getElementById(targetId);

  if (!nextScreen) {
    return;
  }

  if (activeScreenId === "screen-game" && targetId !== "screen-game") {
    if (hasAttemptStarted && !isRaceCompleted && profileManager) {
      profileManager.recordAttemptAbandoned(currentLevel);
      hasAttemptStarted = false;
    }
    stopGameLoop();
  }

  if (transitionTimerId !== null) {
    window.clearTimeout(transitionTimerId);
    transitionTimerId = null;
  }

  if (currentScreen) {
    currentScreen.classList.remove("is-active");
    currentScreen.hidden = true;
  }

  nextScreen.hidden = false;
  activeScreenId = targetId;
  document.body.classList.toggle("in-game", targetId === "screen-game");

  // Trigger CSS transition on the next animation frame and start game loop if entering game
  window.requestAnimationFrame(() => {
    nextScreen.classList.add("is-active");
    if (targetId === "screen-game") {
      startGameLoop();
    }
  });

  // Move focus cleanly for keyboard and screen-reader users
  const focusTarget =
    nextScreen.querySelector(".panel-title") ||
    nextScreen.querySelector("#game-screen-heading") ||
    nextScreen.querySelector("button");

  if (focusTarget) {
    transitionTimerId = window.setTimeout(() => {
      focusTarget.focus({ preventScroll: true });
    }, 60);
  }
}

/**
 * Wires all navigation buttons and Escape-key back navigation.
 */
function initNavigation() {
  const navButtons = document.querySelectorAll("[data-navigate]");

  navButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const targetId = button.getAttribute("data-navigate");
      navigateTo(targetId);
    });
  });

  // Escape toggles pause on Game screen, or returns Home on other secondary screens
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") {
      return;
    }

    if (activeScreenId === "screen-game") {
      event.preventDefault();
      togglePause();
    } else if (activeScreenId !== "screen-home") {
      navigateTo("screen-home");
    }
  });
}

/* ==========================================================================
   2. Play Game / Difficulty Selection & Game Screen HUD
   ========================================================================== */

const DIFFICULTY_BADGE_CLASSES = Object.freeze({
  Easy: "diff-easy",
  Medium: "diff-medium",
  Hard: "diff-hard",
});

/**
 * Initializes HUD telemetry values to Phase 06 starting defaults.
 *
 * @param {string} difficulty - Selected difficulty label ("Easy" | "Medium" | "Hard").
 */
function updateGameHUD(difficulty) {
  const speedEl = document.getElementById("hud-speed");
  const timerEl = document.getElementById("hud-timer");
  const difficultyEl = document.getElementById("hud-difficulty");

  if (speedEl) {
    speedEl.textContent = "0";
  }

  if (timerEl) {
    timerEl.textContent = "00:00";
  }

  if (difficultyEl) {
    difficultyEl.textContent = difficulty;
    difficultyEl.className = `diff-badge ${
      DIFFICULTY_BADGE_CLASSES[difficulty] || "diff-easy"
    }`;
  }
}

/**
 * Resets car position, speed, and HUD values for a fresh run.
 *
 * @param {string} difficulty - Difficulty label ("Easy" | "Medium" | "Hard").
 */
function updateLevelCardsUI() {
  const levelCards = document.querySelectorAll(".level-card[data-level]");
  levelCards.forEach((card) => {
    const lvl = Number(card.getAttribute("data-level")) || 1;
    const isLocked = lvl > unlockedLevel;
    card.disabled = isLocked;
    card.classList.toggle("is-locked", isLocked);
    card.setAttribute("aria-disabled", String(isLocked));
    const lockEl = card.querySelector(".level-lock");
    if (lockEl) {
      lockEl.hidden = !isLocked;
    }
  });
}

function resetGameRun(level) {
  const targetLevel = Math.max(1, Math.min(5, Number(level) || 1));
  currentLevel = targetLevel;
  const cfg = LEVEL_CONFIG[currentLevel] || LEVEL_CONFIG[1];

  const hudLevel = document.getElementById("hud-difficulty");
  if (hudLevel) {
    hudLevel.textContent = `LEVEL ${currentLevel}`;
    hudLevel.className = `diff-badge ${cfg.badgeClass}`;
  }

  if (carController && carController.setVehicle) {
    carController.setVehicle(selectedVehicleId);
  }
  if (carController && carController.setLevel) {
    carController.setLevel(currentLevel);
  }
  if (gameRenderer && gameRenderer.setLevelTheme) {
    gameRenderer.setLevelTheme(currentLevel);
  }
  if (windZoneManager && windZoneManager.setLevel) {
    windZoneManager.setLevel(currentLevel);
  }
  if (obstacleManager && obstacleManager.setLevel) {
    obstacleManager.setLevel(currentLevel);
  }
  if (collectibleManager && collectibleManager.setLevel) {
    collectibleManager.setLevel(currentLevel);
  }
  coinsCollected = 0;
  coinBonusPoints = 0;
  boostersCollected = 0;
  hasShield = false;

  recordRaceStart();
  restartGame();
}

function renderGarage() {
  const grid = document.getElementById("garage-grid");
  const sub = document.getElementById("garage-level-subtitle");
  if (!grid || !window.WindRacer || !window.WindRacer.VehicleRenderer) return;

  const cfg = LEVEL_CONFIG[currentLevel] || LEVEL_CONFIG[1];
  if (sub) {
    sub.textContent = `Level ${currentLevel}: ${cfg.name} (${cfg.distanceMeters}m)`;
  }

  const vehicles = Object.values(window.WindRacer.VehicleRenderer.VEHICLES);
  grid.innerHTML = vehicles
    .map(
      (v) => `
      <button type="button" class="vehicle-card${v.id === selectedVehicleId ? " is-selected" : ""}" data-vehicle-id="${v.id}">
        <canvas class="vehicle-preview-canvas" width="90" height="100" data-preview-id="${v.id}"></canvas>
        <h3 class="vehicle-name">${v.name}</h3>
        <p class="vehicle-role">${v.role}</p>
        <div class="vehicle-bars">
          <div class="vbar-row"><span>Speed</span><div class="vbar-track"><div class="vbar-fill" style="width:${v.stats.speed}%"></div></div></div>
          <div class="vbar-row"><span>Accel</span><div class="vbar-track"><div class="vbar-fill" style="width:${v.stats.accel}%"></div></div></div>
          <div class="vbar-row"><span>Handle</span><div class="vbar-track"><div class="vbar-fill" style="width:${v.stats.handling}%"></div></div></div>
          <div class="vbar-row"><span>Brake</span><div class="vbar-track"><div class="vbar-fill" style="width:${v.stats.braking}%"></div></div></div>
          <div class="vbar-row"><span>WindRes</span><div class="vbar-track"><div class="vbar-fill" style="width:${v.stats.windRes}%"></div></div></div>
        </div>
      </button>
    `
    )
    .join("");

  grid.querySelectorAll("canvas[data-preview-id]").forEach((c) => {
    window.WindRacer.VehicleRenderer.drawPreview(c, c.getAttribute("data-preview-id"));
  });

  grid.querySelectorAll(".vehicle-card[data-vehicle-id]").forEach((card) => {
    card.addEventListener("click", () => {
      selectedVehicleId = card.getAttribute("data-vehicle-id") || "thunder";
      writeStorage("windRacer_selectedVehicle", selectedVehicleId);
      renderGarage();
    });
  });
}

function initDifficultySelection() {
  updateLevelCardsUI();
  const cards = document.querySelectorAll(".level-card[data-level]");

  cards.forEach((card) => {
    card.addEventListener("click", () => {
      const level = Number(card.getAttribute("data-level")) || 1;
      if (level > unlockedLevel) {
        return;
      }

      cards.forEach((item) => {
        const isCurrent = item === card;
        item.classList.toggle("is-selected", isCurrent);
        item.setAttribute("aria-pressed", String(isCurrent));
      });

      currentLevel = level;
      renderGarage();
      navigateTo("screen-garage");
    });
  });

  const garageStartBtn = document.getElementById("btn-garage-start");
  if (garageStartBtn) {
    garageStartBtn.addEventListener("click", () => {
      resetGameRun(currentLevel);
      navigateTo("screen-game");
    });
  }

  const helpToggleBtn = document.getElementById("btn-help-toggle");
  const helpCloseBtn = document.getElementById("btn-help-close");
  const helpModal = document.getElementById("controls-help-modal");
  if (helpToggleBtn && helpModal) {
    helpToggleBtn.addEventListener("click", () => {
      if (!isPaused && activeScreenId === "screen-game") pauseGame();
      setPauseOverlayVisible(false);
      helpModal.hidden = false;
    });
  }
  if (helpCloseBtn && helpModal) {
    helpCloseBtn.addEventListener("click", () => {
      helpModal.hidden = true;
      if (isPaused) resumeGame();
    });
  }

  const fsBtn = document.getElementById("btn-fullscreen");
  if (fsBtn) {
    fsBtn.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
      fsBtn.blur();
    });
  }

  const restartBtn = document.getElementById("btn-restart-game");
  if (restartBtn) {
    restartBtn.addEventListener("click", () => {
      restartGame();
      restartBtn.blur();
    });
  }

  const resumeBtn = document.getElementById("btn-resume-game");
  if (resumeBtn) {
    resumeBtn.addEventListener("click", () => {
      resumeGame();
      resumeBtn.blur();
    });
  }

  const pauseRestartBtn = document.getElementById("btn-pause-restart");
  if (pauseRestartBtn) {
    pauseRestartBtn.addEventListener("click", () => {
      restartGame();
      pauseRestartBtn.blur();
    });
  }

  const playAgainBtn = document.getElementById("btn-play-again");
  if (playAgainBtn) {
    playAgainBtn.addEventListener("click", () => {
      restartGame();
      playAgainBtn.blur();
    });
  }

  const nextLevelBtn = document.getElementById("btn-next-level");
  if (nextLevelBtn) {
    nextLevelBtn.addEventListener("click", () => {
      if (currentLevel < 5) {
        resetGameRun(currentLevel + 1);
      }
      nextLevelBtn.blur();
    });
  }
}

/* ==========================================================================
   3. Settings (LocalStorage Persistence)
   ========================================================================== */

/**
 * Loads saved settings or falls back to system reduced-motion preference.
 *
 * @returns {{ soundEnabled: boolean, reducedMotion: boolean }}
 */
function getInitialSettings() {
  const saved = readStorage(STORAGE_KEYS.settings, null);
  if (saved && typeof saved === "object") {
    return {
      soundEnabled:
        typeof saved.soundEnabled === "boolean"
          ? saved.soundEnabled
          : DEFAULT_SETTINGS.soundEnabled,
      reducedMotion:
        typeof saved.reducedMotion === "boolean"
          ? saved.reducedMotion
          : DEFAULT_SETTINGS.reducedMotion,
    };
  }

  const prefersReduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return {
    soundEnabled: DEFAULT_SETTINGS.soundEnabled,
    reducedMotion: prefersReduced,
  };
}

/**
 * Initializes Settings toggles and syncs state with LocalStorage.
 *
 * @param {(reduced: boolean) => void} onMotionChange - Callback for background particle state.
 * @returns {{ soundEnabled: boolean, reducedMotion: boolean }}
 */
function initSettings(onMotionChange) {
  const soundToggle = document.getElementById("toggle-sound");
  const motionToggle = document.getElementById("toggle-reduced-motion");
  const feedbackEl = document.getElementById("settings-feedback");

  const currentSettings = getInitialSettings();

  function applySettings(saveToDisk) {
    document.body.classList.toggle("reduced-motion", currentSettings.reducedMotion);

    if (soundToggle) {
      soundToggle.checked = currentSettings.soundEnabled;
      soundToggle.setAttribute("aria-checked", String(currentSettings.soundEnabled));
    }

    if (motionToggle) {
      motionToggle.checked = currentSettings.reducedMotion;
      motionToggle.setAttribute(
        "aria-checked",
        String(currentSettings.reducedMotion)
      );
    }

    onMotionChange(currentSettings.reducedMotion);

    if (saveToDisk) {
      const saved = writeStorage(STORAGE_KEYS.settings, currentSettings);
      if (feedbackEl) {
        feedbackEl.textContent = saved
          ? "Preferences saved to LocalStorage."
          : "Preferences applied for this session.";
      }
    }
  }

  if (soundToggle) {
    soundToggle.addEventListener("change", () => {
      currentSettings.soundEnabled = soundToggle.checked;
      applySettings(true);
    });
  }

  if (motionToggle) {
    motionToggle.addEventListener("change", () => {
      currentSettings.reducedMotion = motionToggle.checked;
      applySettings(true);
    });
  }

  applySettings(false);
  return currentSettings;
}

/* ==========================================================================
   4. High Scores Empty State (Never Fabricated)
   ========================================================================== */

/**
 * Renders stored high scores if present, or an honest empty state otherwise.
 */
let selectedStatsLevel = 1;

function createDefaultStats() {
  const levels = {};
  for (let lvl = 1; lvl <= 5; lvl += 1) {
    levels[lvl] = {
      bestTimeSec: null,
      maxSpeedKmh: 0,
      topScores: [],
    };
  }
  return {
    totalRacesPlayed: 0,
    totalRacesCompleted: 0,
    completedLevels: [],
    levels,
  };
}

function readStats() {
  const stored = readStorage(STORAGE_KEYS.highScores, null);
  if (!stored || typeof stored !== "object" || !stored.levels) {
    return createDefaultStats();
  }
  const base = createDefaultStats();
  base.totalRacesPlayed = Number(stored.totalRacesPlayed) || 0;
  base.totalRacesCompleted = Number(stored.totalRacesCompleted) || 0;
  base.completedLevels = Array.isArray(stored.completedLevels) ? stored.completedLevels : [];
  for (let lvl = 1; lvl <= 5; lvl += 1) {
    if (stored.levels[lvl]) {
      base.levels[lvl] = {
        bestTimeSec:
          typeof stored.levels[lvl].bestTimeSec === "number"
            ? stored.levels[lvl].bestTimeSec
            : null,
        maxSpeedKmh: Number(stored.levels[lvl].maxSpeedKmh) || 0,
        topScores: Array.isArray(stored.levels[lvl].topScores)
          ? stored.levels[lvl].topScores
          : [],
      };
    }
  }
  return base;
}

function recordRaceStart() {
  const stats = readStats();
  stats.totalRacesPlayed += 1;
  writeStorage(STORAGE_KEYS.highScores, stats);
}

function recordRaceCompletion(level, result) {
  const stats = readStats();
  stats.totalRacesCompleted += 1;
  if (!stats.completedLevels.includes(level)) {
    stats.completedLevels.push(level);
  }

  const lvlStats = stats.levels[level];
  const prevBestScore =
    lvlStats.topScores.length > 0 ? lvlStats.topScores[0].score : 0;
  const isNewHighScore = result.score > prevBestScore;

  if (lvlStats.bestTimeSec === null || result.timeSec < lvlStats.bestTimeSec) {
    lvlStats.bestTimeSec = result.timeSec;
  }
  if (result.maxSpeedKmh > lvlStats.maxSpeedKmh) {
    lvlStats.maxSpeedKmh = result.maxSpeedKmh;
  }

  lvlStats.topScores.push(result);
  lvlStats.topScores.sort((a, b) => b.score - a.score);
  lvlStats.topScores = lvlStats.topScores.slice(0, 5);

  writeStorage(STORAGE_KEYS.highScores, stats);
  return isNewHighScore;
}

function renderHighScores() {
  const container = document.getElementById("high-scores-content");
  if (!container) {
    return;
  }

  const stats = readStats();
  const lvlStats = stats.levels[selectedStatsLevel];

  const tabsHtml = [1, 2, 3, 4, 5]
    .map(
      (lvl) =>
        `<button type="button" class="scores-tab${
          lvl === selectedStatsLevel ? " is-active" : ""
        }" data-stats-level="${lvl}">LEVEL ${lvl}</button>`
    )
    .join("");

  const rowsHtml =
    lvlStats.topScores.length > 0
      ? `
      <table class="scores-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Score</th>
            <th>Time</th>
            <th>Max</th>
            <th>Avg</th>
            <th>Hits</th>
            <th>Rating</th>
          </tr>
        </thead>
        <tbody>
          ${lvlStats.topScores
            .map(
              (entry, idx) => `
            <tr class="${idx === 0 ? "is-best" : ""}">
              <td>${idx === 0 ? "&#9733; 1" : idx + 1}</td>
              <td>${entry.score}</td>
              <td>${formatRaceTime(entry.timeSec)}</td>
              <td>${entry.maxSpeedKmh}</td>
              <td>${entry.avgSpeedKmh}</td>
              <td>${entry.collisions}</td>
              <td>${entry.rating}</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>`
      : `<p class="empty-scores-text">No completed races for LEVEL ${selectedStatsLevel} yet.</p>`;

  container.innerHTML = `
    <div class="scores-summary-grid">
      <div class="stat-item"><span>Races Played</span><strong>${stats.totalRacesPlayed}</strong></div>
      <div class="stat-item"><span>Completed</span><strong>${stats.totalRacesCompleted}</strong></div>
      <div class="stat-item"><span>Unlocked</span><strong>5 / 5</strong></div>
      <div class="stat-item"><span>Levels Done</span><strong>${stats.completedLevels.length} / 5</strong></div>
    </div>
    <div class="scores-tabs">${tabsHtml}</div>
    <div class="scores-summary-grid">
      <div class="stat-item"><span>Best Time</span><strong>${
        lvlStats.bestTimeSec !== null ? formatRaceTime(lvlStats.bestTimeSec) : "--:--"
      }</strong></div>
      <div class="stat-item"><span>Top Speed</span><strong>${lvlStats.maxSpeedKmh} KM/H</strong></div>
      <div class="stat-item"><span>Personal Best</span><strong>${
        lvlStats.topScores[0] ? lvlStats.topScores[0].score : 0
      }</strong></div>
      <div class="stat-item"><span>Wind Zones (Last)</span><strong>${
        lvlStats.topScores[0]
          ? `${lvlStats.topScores[0].tailwindCount}/${lvlStats.topScores[0].headwindCount}/${lvlStats.topScores[0].crosswindCount}`
          : "0/0/0"
      }</strong></div>
    </div>
    ${rowsHtml}
  `;

  container.querySelectorAll(".scores-tab[data-stats-level]").forEach((tab) => {
    tab.addEventListener("click", () => {
      selectedStatsLevel = Number(tab.getAttribute("data-stats-level")) || 1;
      const resetStatsBtn = document.getElementById("btn-reset-stats");
  if (resetStatsBtn) {
    resetStatsBtn.addEventListener("click", () => {
      if (window.confirm("Reset all high scores and race statistics? Unlocked levels will be preserved.")) {
        writeStorage(STORAGE_KEYS.highScores, createDefaultStats());
        renderHighScores();
      }
      resetStatsBtn.blur();
    });
  }

  renderHighScores();
    });
  });
}

/* ==========================================================================
   5. Decorative Ambient Wind Particles Canvas
   ========================================================================== */

/**
 * Creates and controls subtle animated cyan/purple wind particles.
 * Respects Reduced Motion by freezing on a clean static frame.
 *
 * @param {HTMLCanvasElement | null} canvas
 * @returns {{ setReducedMotion: (reduced: boolean) => void }}
 */
function createWindParticlesController(canvas) {
  if (!canvas) {
    return { setReducedMotion: () => {} };
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { setReducedMotion: () => {} };
  }

  const PARTICLE_COUNT = 38;
  const particles = [];
  let animationFrameId = null;
  let isReducedMotion = false;

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function createParticle(randomX) {
    const isCyan = Math.random() > 0.38;
    return {
      x: randomX ? Math.random() * canvas.width : -120,
      y: Math.random() * canvas.height,
      length: 45 + Math.random() * 115,
      speed: 1.8 + Math.random() * 3.4,
      alpha: 0.14 + Math.random() * 0.34,
      lineWidth: 1 + Math.random() * 1.4,
      color: isCyan ? "0, 240, 255" : "168, 85, 247",
    };
  }

  function seedParticles() {
    particles.length = 0;
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      particles.push(createParticle(true));
    }
  }

  function drawFrame(advance) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];

      if (advance) {
        p.x += p.speed;
        p.y -= p.speed * 0.16;

        if (p.x - p.length > canvas.width || p.y < -40) {
          particles[i] = createParticle(false);
        }
      }

      const gradient = ctx.createLinearGradient(
        p.x,
        p.y,
        p.x + p.length,
        p.y - p.length * 0.16
      );
      gradient.addColorStop(0, `rgba(${p.color}, 0)`);
      gradient.addColorStop(0.5, `rgba(${p.color}, ${p.alpha})`);
      gradient.addColorStop(1, `rgba(${p.color}, 0)`);

      ctx.strokeStyle = gradient;
      ctx.lineWidth = p.lineWidth;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.length, p.y - p.length * 0.16);
      ctx.stroke();
    }
  }

  function tick() {
    if (isReducedMotion) {
      animationFrameId = null;
      return;
    }

    drawFrame(true);
    animationFrameId = window.requestAnimationFrame(tick);
  }

  function setReducedMotion(reduced) {
    isReducedMotion = reduced;

    if (reduced) {
      if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      drawFrame(false);
    } else if (animationFrameId === null) {
      tick();
    }
  }

  resizeCanvas();
  seedParticles();

  window.addEventListener("resize", () => {
    resizeCanvas();
    if (isReducedMotion) {
      drawFrame(false);
    }
  });

  return { setReducedMotion };
}

/* ==========================================================================
   6. Application Bootstrap
   ========================================================================== */

function syncPlayerUI() {
  if (!profileManager) return;
  const player = profileManager.getActivePlayer();
  const name = player ? player.name : "Racer";

  const banner = document.getElementById("player-welcome-banner");
  if (banner) banner.textContent = `Welcome, ${name}!`;

  const hudPlayer = document.getElementById("hud-player-name");
  if (hudPlayer) hudPlayer.textContent = name;

  renderMyProgress();
}

function renderExistingPlayers() {
  if (!profileManager) return;
  const wrap = document.getElementById("existing-players-wrap");
  const list = document.getElementById("existing-players-list");
  if (!wrap || !list) return;

  const players = profileManager.getPlayerList();
  if (players.length === 0) {
    wrap.hidden = true;
    return;
  }

  wrap.hidden = false;
  list.innerHTML = players
    .map(
      (p) =>
        `<button type="button" class="btn-mini" data-player-id="${p.id}">${p.name}</button>`
    )
    .join("");

  list.querySelectorAll("[data-player-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      profileManager.selectPlayerById(btn.getAttribute("data-player-id"));
      const exportCsvBtn = document.getElementById("btn-export-csv");
  if (exportCsvBtn) {
    exportCsvBtn.addEventListener("click", () => {
      if (!profileManager || !profileManager.getConsolidatedSummary) return;
      const summary = profileManager.getConsolidatedSummary();
      if (!summary) return;
      const lines = ["Level,Name,Vehicle,Attempts,Coins,BestTimeSec,Collisions,Boosters,Score,Status"];
      for (let lvl = 1; lvl <= 5; lvl += 1) {
        const l = summary.levels[lvl];
        const cfg = LEVEL_CONFIG[lvl];
        const done = l && l.completed > 0;
        lines.push(
          [
            lvl,
            cfg.name,
            done ? l.vehicleUsed || "Thunder GT" : "-",
            l ? l.attempts : 0,
            done ? l.coinsCollected : 0,
            done && l.bestTimeSec !== null ? l.bestTimeSec.toFixed(1) : "-",
            done ? l.collisions : 0,
            done ? l.boostersCollected : 0,
            done ? l.bestScore : 0,
            done ? "Completed" : "Incomplete",
          ].join(",")
        );
      }
      lines.push(`OVERALL,${summary.playerName},-,${summary.totalAttempts},${summary.totalCoins},${summary.totalTimeSec.toFixed(1)},${summary.totalCollisions},${summary.totalBoosters},${summary.overallScore},${summary.totalLevelsCompleted}/5`);
      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "wind-racer-scoreboard.csv";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const playAgainVictoryBtn = document.getElementById("btn-victory-play-again");
  if (playAgainVictoryBtn) {
    playAgainVictoryBtn.addEventListener("click", () => {
      if (profileManager && profileManager.startNewJourney) {
        profileManager.startNewJourney();
      }
      resetGameRun(1);
      navigateTo("screen-game");
    });
  }

  syncPlayerUI();
      navigateTo("screen-home");
    });
  });
}

function renderMyProgress() {
  const container = document.getElementById("my-progress-content");
  if (!container || !profileManager) return;

  const player = profileManager.getActivePlayer();
  if (!player) {
    container.innerHTML = `<p class="empty-scores-text">No active player profile.</p>`;
    return;
  }

  const sub = document.getElementById("progress-player-subtitle");
  if (sub) sub.textContent = `Racer: ${player.name}`;

  let totalAttempts = 0;
  let totalCompletedLevels = 0;
  const rows = [1, 2, 3, 4, 5]
    .map((lvl) => {
      const l = player.levels[lvl];
      const cfg = LEVEL_CONFIG[lvl];
      totalAttempts += l.attempts;
      if (l.completed > 0) totalCompletedLevels += 1;
      return `
        <tr>
          <td>L${lvl}: ${cfg.name}</td>
          <td>${l.attempts}</td>
          <td>${l.completed}</td>
          <td>${l.bestScore}</td>
          <td>${l.bestTimeSec !== null ? formatRaceTime(l.bestTimeSec) : "--:--"}</td>
          <td>${l.completed > 0 ? "Completed" : "Pending"}</td>
        </tr>
      `;
    })
    .join("");

  container.innerHTML = `
    <div class="scores-summary-grid">
      <div class="stat-item"><span>Racer</span><strong>${player.name}</strong></div>
      <div class="stat-item"><span>Total Attempts</span><strong>${totalAttempts}</strong></div>
      <div class="stat-item"><span>Levels Done</span><strong>${totalCompletedLevels} / 5</strong></div>
      <div class="stat-item"><span>Unlocked</span><strong>5 / 5</strong></div>
    </div>
    <table class="scores-table">
      <thead>
        <tr>
          <th>Level</th>
          <th>Attempts</th>
          <th>Done</th>
          <th>Best Score</th>
          <th>Best Time</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderVictoryScreen(summary) {
  const container = document.getElementById("victory-scoreboard-content");
  if (!container || !summary) return;

  const rows = [1, 2, 3, 4, 5]
    .map((lvl) => {
      const l = summary.levels[lvl];
      const cfg = LEVEL_CONFIG[lvl];
      const done = l && l.completed > 0;
      return `
        <tr>
          <td>${lvl}</td>
          <td>${cfg.name}</td>
          <td>${done ? l.vehicleUsed || "Thunder GT" : "-"}</td>
          <td>${l ? l.attempts : 0}</td>
          <td>${done ? l.coinsCollected : 0}</td>
          <td>${done && l.bestTimeSec !== null ? formatRaceTime(l.bestTimeSec) : "--:--"}</td>
          <td>${done ? l.collisions : 0}</td>
          <td>${done ? l.boostersCollected : 0}</td>
          <td><strong>${done ? l.bestScore : 0}</strong></td>
          <td>${done ? "Completed" : "Incomplete"}</td>
        </tr>
      `;
    })
    .join("");

  container.innerHTML = `
    <div class="scores-summary-grid">
      <div class="stat-item"><span>Player</span><strong>${summary.playerName}</strong></div>
      <div class="stat-item"><span>Levels Done</span><strong>${summary.totalLevelsCompleted} / 5</strong></div>
      <div class="stat-item"><span>Overall Score</span><strong>${summary.overallScore}</strong></div>
      <div class="stat-item"><span>Personal Best</span><strong>${summary.bestOverallScore}</strong></div>
      <div class="stat-item"><span>Total Coins</span><strong>${summary.totalCoins}</strong></div>
      <div class="stat-item"><span>Total Time</span><strong>${formatRaceTime(summary.totalTimeSec)}</strong></div>
      <div class="stat-item"><span>Attempts / Hits</span><strong>${summary.totalAttempts} / ${summary.totalCollisions}</strong></div>
      <div class="stat-item"><span>Boosters</span><strong>${summary.totalBoosters}</strong></div>
    </div>
    <table class="scores-table">
      <thead>
        <tr>
          <th>#</th><th>Level</th><th>Vehicle</th><th>Att</th><th>Coins</th><th>Time</th><th>Hits</th><th>Boost</th><th>Score</th><th>Status</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function initPlayerProfileFlow() {
  if (window.WindRacer && window.WindRacer.ProfileManager) {
    profileManager = window.WindRacer.ProfileManager.create();
  }

  const startBtn = document.getElementById("btn-welcome-start");
  if (startBtn) {
    startBtn.addEventListener("click", () => {
      if (audioManager) {
        audioManager.unlock();
        audioManager.startMusic("menu");
      }
      renderExistingPlayers();
      navigateTo("screen-player");
    });
  }

  const form = document.getElementById("player-entry-form");
  const input = document.getElementById("player-name-input");
  const err = document.getElementById("player-name-error");
  if (form && input) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!profileManager) return;
      const res = profileManager.registerOrSelectPlayer(input.value);
      if (!res.ok) {
        if (err) {
          err.textContent = res.error;
          err.hidden = false;
        }
        return;
      }
      if (err) err.hidden = true;
      input.value = "";
      const exportCsvBtn = document.getElementById("btn-export-csv");
  if (exportCsvBtn) {
    exportCsvBtn.addEventListener("click", () => {
      if (!profileManager || !profileManager.getConsolidatedSummary) return;
      const summary = profileManager.getConsolidatedSummary();
      if (!summary) return;
      const lines = ["Level,Name,Vehicle,Attempts,Coins,BestTimeSec,Collisions,Boosters,Score,Status"];
      for (let lvl = 1; lvl <= 5; lvl += 1) {
        const l = summary.levels[lvl];
        const cfg = LEVEL_CONFIG[lvl];
        const done = l && l.completed > 0;
        lines.push(
          [
            lvl,
            cfg.name,
            done ? l.vehicleUsed || "Thunder GT" : "-",
            l ? l.attempts : 0,
            done ? l.coinsCollected : 0,
            done && l.bestTimeSec !== null ? l.bestTimeSec.toFixed(1) : "-",
            done ? l.collisions : 0,
            done ? l.boostersCollected : 0,
            done ? l.bestScore : 0,
            done ? "Completed" : "Incomplete",
          ].join(",")
        );
      }
      lines.push(`OVERALL,${summary.playerName},-,${summary.totalAttempts},${summary.totalCoins},${summary.totalTimeSec.toFixed(1)},${summary.totalCollisions},${summary.totalBoosters},${summary.overallScore},${summary.totalLevelsCompleted}/5`);
      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "wind-racer-scoreboard.csv";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const playAgainVictoryBtn = document.getElementById("btn-victory-play-again");
  if (playAgainVictoryBtn) {
    playAgainVictoryBtn.addEventListener("click", () => {
      if (profileManager && profileManager.startNewJourney) {
        profileManager.startNewJourney();
      }
      resetGameRun(1);
      navigateTo("screen-game");
    });
  }

  syncPlayerUI();
      navigateTo("screen-home");
    });
  }

  const switchBtn = document.getElementById("btn-switch-player");
  if (switchBtn) {
    switchBtn.addEventListener("click", () => {
      renderExistingPlayers();
      navigateTo("screen-player");
    });
  }

  const renameBtn = document.getElementById("btn-rename-player");
  if (renameBtn) {
    renameBtn.addEventListener("click", () => {
      if (!profileManager) return;
      const cur = profileManager.getActivePlayer();
      const next = window.prompt("Enter new racer name:", cur ? cur.name : "");
      if (next !== null) {
        const res = profileManager.renameActivePlayer(next);
        if (res.ok) syncPlayerUI();
      }
    });
  }

  const startRaceBtn = document.getElementById("btn-start-race");
  if (startRaceBtn) {
    startRaceBtn.addEventListener("click", () => {
      const overlay = document.getElementById("start-race-overlay");
      if (overlay) overlay.hidden = true;
      if (profileManager) {
        currentAttemptNumber = profileManager.recordAttemptStart(currentLevel);
      }
      hasAttemptStarted = true;
      if (audioManager) {
        audioManager.unlock();
        audioManager.playCountdownBeep(true);
      }
      restartGame();
      startRaceBtn.blur();
    });
  }

  const exportCsvBtn = document.getElementById("btn-export-csv");
  if (exportCsvBtn) {
    exportCsvBtn.addEventListener("click", () => {
      if (!profileManager || !profileManager.getConsolidatedSummary) return;
      const summary = profileManager.getConsolidatedSummary();
      if (!summary) return;
      const lines = ["Level,Name,Vehicle,Attempts,Coins,BestTimeSec,Collisions,Boosters,Score,Status"];
      for (let lvl = 1; lvl <= 5; lvl += 1) {
        const l = summary.levels[lvl];
        const cfg = LEVEL_CONFIG[lvl];
        const done = l && l.completed > 0;
        lines.push(
          [
            lvl,
            cfg.name,
            done ? l.vehicleUsed || "Thunder GT" : "-",
            l ? l.attempts : 0,
            done ? l.coinsCollected : 0,
            done && l.bestTimeSec !== null ? l.bestTimeSec.toFixed(1) : "-",
            done ? l.collisions : 0,
            done ? l.boostersCollected : 0,
            done ? l.bestScore : 0,
            done ? "Completed" : "Incomplete",
          ].join(",")
        );
      }
      lines.push(`OVERALL,${summary.playerName},-,${summary.totalAttempts},${summary.totalCoins},${summary.totalTimeSec.toFixed(1)},${summary.totalCollisions},${summary.totalBoosters},${summary.overallScore},${summary.totalLevelsCompleted}/5`);
      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "wind-racer-scoreboard.csv";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const playAgainVictoryBtn = document.getElementById("btn-victory-play-again");
  if (playAgainVictoryBtn) {
    playAgainVictoryBtn.addEventListener("click", () => {
      if (profileManager && profileManager.startNewJourney) {
        profileManager.startNewJourney();
      }
      resetGameRun(1);
      navigateTo("screen-game");
    });
  }

  syncPlayerUI();
}

function initApp() {
  const windCanvas = document.getElementById("wind-bg-canvas");
  const windController = createWindParticlesController(windCanvas);

  const gameCanvas = document.getElementById("game-canvas");
  if (window.WindRacer && window.WindRacer.CanvasRenderer) {
    gameRenderer = window.WindRacer.CanvasRenderer.create(gameCanvas);
  }

  if (window.WindRacer && window.WindRacer.CarController) {
    carController = window.WindRacer.CarController.create({
      isGameActive: () => activeScreenId === "screen-game" && !isPaused && !document.hidden,
    });
  }

  if (window.WindRacer && window.WindRacer.WindZoneManager) {
    windZoneManager = window.WindRacer.WindZoneManager.create();
  }

  if (window.WindRacer && window.WindRacer.ObstacleManager) {
    obstacleManager = window.WindRacer.ObstacleManager.create();
  }

  if (window.WindRacer && window.WindRacer.CollectibleManager) {
    collectibleManager = window.WindRacer.CollectibleManager.create();
  }

  if (window.WindRacer && window.WindRacer.AudioManager) {
    audioManager = window.WindRacer.AudioManager.create();
    const saved = readStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
    audioManager.setMuted(saved.soundEnabled === false);
    audioManager.setMusicVolume(
      typeof saved.musicVolume === "number" ? saved.musicVolume : DEFAULT_SETTINGS.musicVolume
    );
    audioManager.setSfxVolume(
      typeof saved.sfxVolume === "number" ? saved.sfxVolume : DEFAULT_SETTINGS.sfxVolume
    );

    const unlockAudio = () => {
      audioManager.unlock();
      audioManager.startMusic(activeScreenId === "screen-game" ? "race" : "menu");
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    window.addEventListener("keydown", unlockAudio, { once: true });

    const soundToggle = document.getElementById("toggle-sound");
    if (soundToggle) {
      soundToggle.addEventListener("change", () => {
        audioManager.setMuted(!soundToggle.checked);
      });
    }

    const musicSlider = document.getElementById("setting-music-volume");
    if (musicSlider) {
      musicSlider.value = String(
        Math.round(
          (typeof saved.musicVolume === "number" ? saved.musicVolume : DEFAULT_SETTINGS.musicVolume) *
            100
        )
      );
      musicSlider.addEventListener("input", () => {
        const vol = Number(musicSlider.value) / 100;
        audioManager.setMusicVolume(vol);
        const cur = readStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
        writeStorage(STORAGE_KEYS.settings, { ...cur, musicVolume: vol });
      });
    }

    const sfxSlider = document.getElementById("setting-sfx-volume");
    if (sfxSlider) {
      sfxSlider.value = String(
        Math.round(
          (typeof saved.sfxVolume === "number" ? saved.sfxVolume : DEFAULT_SETTINGS.sfxVolume) * 100
        )
      );
      sfxSlider.addEventListener("input", () => {
        const vol = Number(sfxSlider.value) / 100;
        audioManager.setSfxVolume(vol);
        const cur = readStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
        writeStorage(STORAGE_KEYS.settings, { ...cur, sfxVolume: vol });
      });
    }

    document.querySelectorAll(".btn, .level-card").forEach((el) => {
      el.addEventListener("mouseenter", () => audioManager.playButtonHover());
      el.addEventListener("click", () => audioManager.playButtonClick());
    });
  }

  window.addEventListener("resize", () => {
    if (activeScreenId === "screen-game") {
      renderGameFrame();
    }
  });

  // Stop movement when switching browser tabs or losing window focus
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopGameLoop();
    } else if (activeScreenId === "screen-game" && !isPaused) {
      startGameLoop();
    }
  });

  window.addEventListener("blur", () => {
    if (activeScreenId === "screen-game") {
      stopGameLoop();
    }
  });

  window.addEventListener("focus", () => {
    if (activeScreenId === "screen-game" && !isPaused && !document.hidden && gameLoopId === null) {
      startGameLoop();
    }
  });

  initPlayerProfileFlow();
  initNavigation();
  initDifficultySelection();
  initSettings((reduced) => {
    windController.setReducedMotion(reduced);
  });
  const resetStatsBtn = document.getElementById("btn-reset-stats");
  if (resetStatsBtn) {
    resetStatsBtn.addEventListener("click", () => {
      if (window.confirm("Reset all high scores and race statistics? Unlocked levels will be preserved.")) {
        writeStorage(STORAGE_KEYS.highScores, createDefaultStats());
        renderHighScores();
      }
      resetStatsBtn.blur();
    });
  }

  renderHighScores();
}

document.addEventListener("DOMContentLoaded", initApp);
