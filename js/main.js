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
});

const DEFAULT_SETTINGS = Object.freeze({
  soundEnabled: true,
  reducedMotion: false,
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

let activeScreenId = "screen-home";
let transitionTimerId = null;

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

  // Trigger CSS transition on the next animation frame
  window.requestAnimationFrame(() => {
    nextScreen.classList.add("is-active");
  });

  // Move focus cleanly for keyboard and screen-reader users
  const focusTarget =
    nextScreen.querySelector(".panel-title") ||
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

  // Allow pressing Escape on secondary screens to return to Home
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && activeScreenId !== "screen-home") {
      navigateTo("screen-home");
    }
  });
}

/* ==========================================================================
   2. Play Game / Difficulty Selection
   ========================================================================== */

/**
 * Handles selecting Easy, Medium, or Hard and shows the Phase 05 placeholder.
 */
function initDifficultySelection() {
  const cards = document.querySelectorAll(".difficulty-card[data-difficulty]");
  const banner = document.getElementById("difficulty-placeholder");
  const bannerTitle = document.getElementById("difficulty-placeholder-title");

  cards.forEach((card) => {
    card.addEventListener("click", () => {
      const level = card.getAttribute("data-difficulty");

      cards.forEach((item) => {
        const isCurrent = item === card;
        item.classList.toggle("is-selected", isCurrent);
        item.setAttribute("aria-pressed", String(isCurrent));
      });

      if (banner && bannerTitle) {
        bannerTitle.textContent = `${level} Mode Selected — Gameplay Coming in Later Phases`;
        banner.hidden = false;
      }
    });
  });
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
function renderHighScores() {
  const container = document.getElementById("high-scores-content");
  if (!container) {
    return;
  }

  const scores = readStorage(STORAGE_KEYS.highScores, []);
  const hasScores = Array.isArray(scores) && scores.length > 0;

  if (!hasScores) {
    container.innerHTML = `
      <p class="empty-scores-title">No High Scores Recorded Yet</p>
      <p class="empty-scores-text">
        Complete races in upcoming gameplay phases to set your fastest wind-assisted lap records.
      </p>
    `;
    return;
  }

  const list = document.createElement("ol");
  list.className = "scores-list";

  scores.forEach((entry) => {
    const item = document.createElement("li");
    item.textContent = `${entry.player || "Racer"} — ${entry.score}`;
    list.appendChild(item);
  });

  container.replaceChildren(list);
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

function initApp() {
  const windCanvas = document.getElementById("wind-bg-canvas");
  const windController = createWindParticlesController(windCanvas);

  initNavigation();
  initDifficultySelection();
  initSettings((reduced) => {
    windController.setReducedMotion(reduced);
  });
  renderHighScores();
}

document.addEventListener("DOMContentLoaded", initApp);
