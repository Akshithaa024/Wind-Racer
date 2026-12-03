/**
 * WIND RACER — Collectible & Power-Up Manager
 *
 * Manages golden coins (Level 2+), rare bonus coins (Level 5),
 * temporary speed boosters (Level 3+), and collision shields (Level 4+).
 */

"use strict";

(function attachCollectibleManager(global) {
  const WindRacer = (global.WindRacer = global.WindRacer || {});
  const OBJECT_GAP_SEC = Object.freeze({ 1: 5, 2: 5, 3: 4, 4: 4, 5: 3 });
  const ROW_SPACING = 380;

  function create() {
    const cfg = WindRacer.TrackConfig;
    let items = [];
    let currentLevel = 1;
    let nextWorldY = -180;
    let spawnIndex = 0;

    function setLevel(level) {
      currentLevel = Math.max(1, Math.min(5, Number(level) || 1));
      reset();
    }

    function spawnRow(worldY) {
      if (!cfg || currentLevel < 2) return;
      const lane = (spawnIndex * 2 + 1) % cfg.road.laneCount;
      let type = "coin";

      if (currentLevel >= 4 && spawnIndex % 7 === 5) {
        type = "shield";
      } else if (currentLevel >= 3 && spawnIndex % 5 === 3) {
        type = "booster";
      } else if (currentLevel === 5 && spawnIndex % 4 === 2) {
        type = "bonus_coin";
      }

      items.push({
        type,
        lane,
        worldY,
        collected: false,
      });
      spawnIndex += 1;
    }

    function reset() {
      items = [];
      nextWorldY = -180;
      spawnIndex = 0;
      if (currentLevel >= 2) {
        for (let i = 0; i < 2; i += 1) {
          spawnRow(nextWorldY);
          nextWorldY -= 720;
        }
      }
    }

    function update(carState, scrollOffset) {
      const result = {
        coinsCollected: 0,
        bonusPoints: 0,
        boostActivated: false,
        shieldActivated: false,
      };
      if (!cfg || currentLevel < 2) return result;

      const safeScroll = Number.isFinite(scrollOffset) ? scrollOffset : 0;
      const { logicalHeight, road } = cfg;

      const currentSpeedPx = carState && Number.isFinite(carState.speed) ? carState.speed : 0;
      const gapSec = OBJECT_GAP_SEC[currentLevel] || 4;
      const effectiveSpacing = Math.max(720, currentSpeedPx * gapSec);

      while (nextWorldY + safeScroll > -effectiveSpacing) {
        spawnRow(nextWorldY);
        nextWorldY -= effectiveSpacing;
      }

      const carX = carState && Number.isFinite(carState.x) ? carState.x : road.centerX;
      const carY = carState && Number.isFinite(carState.y) ? carState.y : cfg.lines.playerStartY;

      for (let i = items.length - 1; i >= 0; i -= 1) {
        const item = items[i];
        const screenY = item.worldY + safeScroll;

        if (screenY > logicalHeight + 50 || item.collected) {
          items.splice(i, 1);
          continue;
        }

        const itemX = road.left + item.lane * road.laneWidth + road.laneWidth / 2;
        if (Math.abs(carX - itemX) < 30 && Math.abs(carY - screenY) < 34) {
          item.collected = true;
          if (item.type === "coin") {
            result.coinsCollected += 1;
            result.bonusPoints += 50;
          } else if (item.type === "bonus_coin") {
            result.coinsCollected += 1;
            result.bonusPoints += 150;
          } else if (item.type === "booster") {
            result.boostActivated = true;
          } else if (item.type === "shield") {
            result.shieldActivated = true;
          }
          items.splice(i, 1);
        }
      }

      return result;
    }

    function getItems() {
      return items;
    }

    reset();

    return {
      setLevel,
      reset,
      update,
      getItems,
    };
  }

  WindRacer.CollectibleManager = Object.freeze({
    create,
  });
})(window);
