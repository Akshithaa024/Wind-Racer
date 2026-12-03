/**
 * WIND RACER — Track Configuration Module (Phase 06)
 *
 * Defines all logical dimensions, lane layout, line positions, and neon palette
 * values for the top-down 3-lane futuristic racing track.
 */

"use strict";

(function attachTrackConfig(global) {
  const WindRacer = (global.WindRacer = global.WindRacer || {});

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 620;
  const LANE_COUNT = 3;
  const LANE_WIDTH = 280;
  const ROAD_WIDTH = LANE_COUNT * LANE_WIDTH;
  const ROAD_LEFT = (LOGICAL_WIDTH - ROAD_WIDTH) / 2;
  const ROAD_RIGHT = ROAD_LEFT + ROAD_WIDTH;
  const ROAD_CENTER_X = LOGICAL_WIDTH / 2;

  WindRacer.TrackConfig = Object.freeze({
    logicalWidth: LOGICAL_WIDTH,
    logicalHeight: LOGICAL_HEIGHT,

    road: Object.freeze({
      laneCount: LANE_COUNT,
      laneWidth: LANE_WIDTH,
      width: ROAD_WIDTH,
      left: ROAD_LEFT,
      right: ROAD_RIGHT,
      centerX: ROAD_CENTER_X,
      shoulderWidth: 18,
    }),

    lines: Object.freeze({
      finishY: 96,
      startY: 486,
      playerStartX: ROAD_CENTER_X,
      playerStartY: 544,
    }),

    scenery: Object.freeze({
      gridSize: 40,
      pylonSpacingY: 112,
      pylonOffsetFromRoad: 62,
      chevronCount: 4,
    }),

    colors: Object.freeze({
      terrainDark: "#040817",
      terrainMid: "#08122b",
      gridLine: "rgba(0, 240, 255, 0.08)",
      gridAccent: "rgba(168, 85, 247, 0.12)",

      asphaltBase: "#0b132b",
      asphaltCenter: "#111d3d",
      shoulderBase: "#070d20",
      laneDash: "rgba(226, 241, 255, 0.55)",

      neonCyan: "#00f0ff",
      neonCyanGlow: "rgba(0, 240, 255, 0.5)",
      neonPurple: "#a855f7",
      neonPurpleGlow: "rgba(168, 85, 247, 0.48)",
      neonGreen: "#2dff9e",
      whiteCrisp: "#f1f6ff",
    }),
  });
})(window);
