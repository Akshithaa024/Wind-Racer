/**
 * WIND RACER — Wind Zone Manager Module (Phase 12)
 *
 * Manages tailwind, headwind, and crosswind zones across the 3 racing lanes,
 * synchronizes their positions with track scrolling, and detects when the
 * player car is inside an active zone.
 */

"use strict";

(function attachWindZoneManager(global) {
  const WindRacer = (global.WindRacer = global.WindRacer || {});

  const INITIAL_ZONES = [
    { type: "tailwind", lane: 1, worldY: 80, height: 210, direction: 0, strength: 1 },
    { type: "headwind", lane: 0, worldY: -150, height: 200, direction: 0, strength: 1 },
    { type: "crosswind", lane: 2, worldY: -360, height: 210, direction: -1, strength: 0.9 },
    { type: "tailwind", lane: 0, worldY: -590, height: 210, direction: 0, strength: 1 },
    { type: "crosswind", lane: 1, worldY: -820, height: 210, direction: 1, strength: 1.15 },
    { type: "headwind", lane: 2, worldY: -1050, height: 200, direction: 0, strength: 1 },
    { type: "crosswind", lane: 0, worldY: -1280, height: 200, direction: 1, strength: 0.75 },
    { type: "tailwind", lane: 1, worldY: -1510, height: 210, direction: 0, strength: 1 },
  ];

  const LOOP_SPAN = 1980;

  function create() {
    const cfg = WindRacer.TrackConfig;
    let zones = [];
    let activeZone = null;
    let currentLevel = 1;

    function setLevel(level) {
      currentLevel = Math.max(1, Math.min(5, Number(level) || 1));
      reset();
    }

    function reset() {
      const windScale = 0.85 + (currentLevel - 1) * 0.15;
      zones = INITIAL_ZONES.map((z, idx) => {
        // Gradually reduce tailwind availability as levels progress
        let zoneType = z.type;
        if (zoneType === "tailwind" && currentLevel >= 3 && idx % 4 === 3) {
          zoneType = "headwind";
        } else if (zoneType === "tailwind" && currentLevel === 5 && idx % 3 === 0) {
          zoneType = "crosswind";
        }
        return {
          type: zoneType,
          lane: z.lane,
          worldY: z.worldY,
          height: z.height,
          direction: zoneType === "crosswind" ? z.direction || (idx % 2 === 0 ? 1 : -1) : 0,
          strength: z.strength * windScale,
        };
      });
      activeZone = null;
    }

    /**
     * Updates zone recycling and checks if the player car is inside a wind zone.
     *
     * @param {{ x: number, y: number }} carState
     * @param {number} scrollOffset
     * @returns {{
     *   isTailwindActive: boolean,
     *   isHeadwindActive: boolean,
     *   isCrosswindActive: boolean,
     *   crosswindDirection: number,
     *   crosswindStrength: number
     * }}
     */
    function update(carState, scrollOffset) {
      if (!cfg) {
        activeZone = null;
        return {
          isTailwindActive: false,
          isHeadwindActive: false,
          isCrosswindActive: false,
          crosswindDirection: 0,
          crosswindStrength: 0,
        };
      }

      const safeScroll = Number.isFinite(scrollOffset) ? scrollOffset : 0;
      const { logicalHeight, road } = cfg;
      const carX = carState && Number.isFinite(carState.x) ? carState.x : road.centerX;
      const carY = carState && Number.isFinite(carState.y) ? carState.y : cfg.lines.playerStartY;
      const carHalfW = 18;
      const carHalfH = 26;

      activeZone = null;

      for (let i = 0; i < zones.length; i += 1) {
        const zone = zones[i];
        let screenY = zone.worldY + safeScroll;

        // Recycle zone ahead of the track once it scrolls past the bottom
        while (screenY > logicalHeight + 60) {
          zone.worldY -= LOOP_SPAN;
          zone.lane = (zone.lane + 1 + (i % 2)) % road.laneCount;
          screenY = zone.worldY + safeScroll;
        }

        const zoneX = road.left + zone.lane * road.laneWidth + 8;
        const zoneW = road.laneWidth - 16;

        const overlapsX = carX + carHalfW > zoneX && carX - carHalfW < zoneX + zoneW;
        const overlapsY = carY + carHalfH > screenY && carY - carHalfH < screenY + zone.height;

        if (overlapsX && overlapsY) {
          activeZone = zone;
        }
      }

      const isCrosswind = Boolean(activeZone && activeZone.type === "crosswind");
      return {
        isTailwindActive: Boolean(activeZone && activeZone.type === "tailwind"),
        isHeadwindActive: Boolean(activeZone && activeZone.type === "headwind"),
        isCrosswindActive: isCrosswind,
        crosswindDirection: isCrosswind ? activeZone.direction : 0,
        crosswindStrength: isCrosswind ? activeZone.strength : 0,
      };
    }

    function getZones() {
      return zones;
    }

    function isTailwindActive() {
      return Boolean(activeZone && activeZone.type === "tailwind");
    }

    function isHeadwindActive() {
      return Boolean(activeZone && activeZone.type === "headwind");
    }

    function isCrosswindActive() {
      return Boolean(activeZone && activeZone.type === "crosswind");
    }

    function getCrosswindDirection() {
      return activeZone && activeZone.type === "crosswind" ? activeZone.direction : 0;
    }

    reset();

    return {
      update,
      reset,
      setLevel,
      getZones,
      isTailwindActive,
      isHeadwindActive,
      isCrosswindActive,
      getCrosswindDirection,
    };
  }

  WindRacer.WindZoneManager = Object.freeze({
    create,
  });
})(window);
