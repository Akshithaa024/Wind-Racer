/**
 * WIND RACER — Main Entry Script (Phase 04 Initialization)
 *
 * Responsibilities for this phase:
 *  1. Define basic project metadata.
 *  2. Verify HTML5 Canvas support and draw a static futuristic placeholder grid.
 *  3. Update initialization status on the page cleanly with zero gameplay logic.
 */

"use strict";

/**
 * Core project configuration for WIND RACER.
 */
const GAME_CONFIG = Object.freeze({
  title: "WIND RACER",
  gameId: "G0061",
  teamId: "T033",
  phase: "04 - Project Initialization",
});

/**
 * Renders a subtle, static neon grid and wind-streak backdrop on the HTML Canvas
 * to verify 2D rendering readiness without starting a gameplay loop.
 *
 * @param {HTMLCanvasElement | null} canvas - Target background canvas element.
 * @returns {boolean} True if the 2D canvas context initialized successfully.
 */
function renderAmbientBackdrop(canvas) {
  if (!canvas) {
    return false;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return false;
  }

  // Match internal canvas resolution to current viewport size
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;

  ctx.clearRect(0, 0, width, height);

  // Draw subtle futuristic grid lines
  const gridSpacing = 48;
  ctx.strokeStyle = "rgba(0, 240, 255, 0.06)";
  ctx.lineWidth = 1;

  for (let x = 0; x <= width; x += gridSpacing) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = 0; y <= height; y += gridSpacing) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Draw a few diagonal neon wind-streak accents
  const streaks = [
    { xRatio: 0.12, yRatio: 0.22, length: 180, color: "rgba(0, 240, 255, 0.22)" },
    { xRatio: 0.78, yRatio: 0.28, length: 220, color: "rgba(255, 46, 189, 0.18)" },
    { xRatio: 0.2, yRatio: 0.78, length: 200, color: "rgba(45, 255, 158, 0.16)" },
    { xRatio: 0.72, yRatio: 0.74, length: 160, color: "rgba(0, 240, 255, 0.2)" },
  ];

  streaks.forEach((streak) => {
    const startX = width * streak.xRatio;
    const startY = height * streak.yRatio;

    ctx.strokeStyle = streak.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(startX + streak.length, startY - streak.length * 0.25);
    ctx.stroke();
  });

  return true;
}

/**
 * Updates UI status indicators after DOM and canvas checks complete.
 *
 * @param {boolean} canvasReady - Whether the HTML5 2D canvas context is ready.
 */
function updateStatusUI(canvasReady) {
  const statusTextEl = document.getElementById("init-status-text");
  const projectMetaEl = document.getElementById("project-meta");
  const canvasStatusEl = document.getElementById("canvas-status");

  if (statusTextEl) {
    statusTextEl.textContent = "Game Initialization Successful";
  }

  if (projectMetaEl) {
    projectMetaEl.textContent = `Game ID ${GAME_CONFIG.gameId} | Team ${GAME_CONFIG.teamId}`;
  }

  if (canvasStatusEl) {
    canvasStatusEl.textContent = canvasReady
      ? "HTML5 2D Canvas Ready"
      : "Canvas Unavailable";
  }
}

/**
 * Initializes the WIND RACER placeholder application.
 */
function initApp() {
  const canvas = document.getElementById("ambient-canvas");
  const canvasReady = renderAmbientBackdrop(canvas);

  updateStatusUI(canvasReady);

  // Keep the background grid crisp when the browser window resizes
  window.addEventListener("resize", () => {
    renderAmbientBackdrop(canvas);
  });

  console.info(
    `[${GAME_CONFIG.title}] Game Initialization Successful | Game ID ${GAME_CONFIG.gameId} | Team ${GAME_CONFIG.teamId}`
  );
}

// Run initialization once the HTML document is parsed
document.addEventListener("DOMContentLoaded", initApp);
