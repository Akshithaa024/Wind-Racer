/**
 * WIND RACER — Canvas Renderer Module (Phase 06)
 *
 * Handles HiDPI aspect-ratio-safe canvas scaling and renders the futuristic
 * 3-lane racing environment, roadside neon scenery, start/finish lines,
 * and the stationary player car.
 */

"use strict";

(function attachCanvasRenderer(global) {
  const WindRacer = (global.WindRacer = global.WindRacer || {});

  /**
   * Draws the dark navy background and subtle futuristic tech grid.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {typeof WindRacer.TrackConfig} cfg
   */
  function drawBackdrop(ctx, cfg, scrollOffset) {
    const { logicalWidth, logicalHeight, colors, scenery } = cfg;

    const bgGrad = ctx.createLinearGradient(0, 0, 0, logicalHeight);
    bgGrad.addColorStop(0, colors.terrainDark);
    bgGrad.addColorStop(0.55, colors.terrainMid);
    bgGrad.addColorStop(1, colors.terrainDark);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    // Subtle square grid across roadside terrain (0.25x parallax)
    ctx.strokeStyle = colors.gridLine;
    ctx.lineWidth = 1;

    for (let x = 0; x <= logicalWidth; x += scenery.gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, logicalHeight);
      ctx.stroke();
    }

    const gridOffsetY = (scrollOffset * 0.25) % scenery.gridSize;
    for (let y = gridOffsetY; y <= logicalHeight; y += scenery.gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(logicalWidth, y);
      ctx.stroke();
    }
  }

  /**
   * Draws futuristic roadside structures, neon pylons, circuit traces, and barriers.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {typeof WindRacer.TrackConfig} cfg
   */
  function drawRoadsideScenery(ctx, cfg, scrollOffset) {
    const { logicalWidth, logicalHeight, road, scenery, colors } = cfg;

    // 1. Cyber tech circuit panels on left and right sides (0.55x parallax)
    const panelPeriod = logicalHeight + 140;
    const panelOffset = (scrollOffset * 0.55) % panelPeriod;
    const leftZones = [
      { x: 42, y: 66, w: 132, h: 74, accent: colors.neonCyan },
      { x: 56, y: 248, w: 120, h: 96, accent: colors.neonPurple },
      { x: 44, y: 442, w: 130, h: 84, accent: colors.neonCyan },
    ];
    const rightZones = [
      { x: logicalWidth - 174, y: 66, w: 132, h: 74, accent: colors.neonPurple },
      { x: logicalWidth - 176, y: 248, w: 120, h: 96, accent: colors.neonCyan },
      { x: logicalWidth - 174, y: 442, w: 130, h: 84, accent: colors.neonPurple },
    ];

    [...leftZones, ...rightZones].forEach((zone) => {
      const wrappedY = ((zone.y + panelOffset) % panelPeriod) - 100;
      ctx.save();
      ctx.fillStyle = "rgba(9, 17, 43, 0.72)";
      ctx.strokeStyle = zone.accent;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(zone.x, wrappedY, zone.w, zone.h, 10);
      ctx.fill();
      ctx.stroke();

      // Inner decorative telemetry bars
      ctx.fillStyle = zone.accent;
      ctx.fillRect(zone.x + 14, wrappedY + 18, zone.w - 28, 4);
      ctx.globalAlpha = 0.25;
      ctx.fillRect(zone.x + 14, wrappedY + 32, (zone.w - 28) * 0.72, 4);
      ctx.fillRect(zone.x + 14, wrappedY + 46, (zone.w - 28) * 0.45, 4);
      ctx.restore();
    });

    // 2. Trackside chevron speed markers near the outer shoulders (1.0x track speed)
    const chevronSpacing = 116;
    const chevronPeriod = Math.max(logicalHeight + 40, scenery.chevronCount * chevronSpacing);
    for (let i = 0; i < scenery.chevronCount; i += 1) {
      const cy = ((152 + i * chevronSpacing + scrollOffset) % chevronPeriod) - 20;
      const isLeftCyan = i % 2 === 0;

      drawChevron(ctx, road.left - 34, cy, isLeftCyan ? colors.neonCyan : colors.neonPurple);
      drawChevron(ctx, road.right + 34, cy, isLeftCyan ? colors.neonPurple : colors.neonCyan);
    }

    // 3. Glowing neon light pylons along both sides of the track (1.0x track speed)
    const pylonCount = Math.ceil(logicalHeight / scenery.pylonSpacingY) + 1;
    const pylonPeriod = pylonCount * scenery.pylonSpacingY;
    const leftX = road.left - scenery.pylonOffsetFromRoad;
    const rightX = road.right + scenery.pylonOffsetFromRoad;
    for (let i = 0; i < pylonCount; i += 1) {
      const py = ((i * scenery.pylonSpacingY + scrollOffset) % pylonPeriod) - 30;
      drawNeonPylon(ctx, leftX, py, colors.neonCyan);
      drawNeonPylon(ctx, rightX, py, colors.neonPurple);
    }
  }

  /**
   * Draws a small directional neon chevron pointing up the track.
   */
  function drawChevron(ctx, cx, cy, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 6);
    ctx.lineTo(cx, cy - 4);
    ctx.lineTo(cx + 8, cy + 6);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draws a glowing roadside neon pylon with a light halo.
   */
  function drawNeonPylon(ctx, x, y, color) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return;
    }

    ctx.save();
    const halo = ctx.createRadialGradient(x, y, 2, x, y, 26);
    halo.addColorStop(0, color);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.fillStyle = "#091330";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws the 3-lane asphalt track, shoulder strips, dashed lane lines, and cyan edges.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {typeof WindRacer.TrackConfig} cfg
   */
  function drawTrack(ctx, cfg, scrollOffset) {
    const { logicalHeight, road, colors } = cfg;

    // Outer shoulder deck
    ctx.fillStyle = colors.shoulderBase;
    ctx.fillRect(
      road.left - road.shoulderWidth,
      0,
      road.width + road.shoulderWidth * 2,
      logicalHeight
    );

    // Subtle alternating purple/dark shoulder curb ticks (seamless wrap)
    const tickHeight = 28;
    const tickPeriod = tickHeight * 2;
    const tickOffset = scrollOffset % tickPeriod;
    for (let y = -tickPeriod + tickOffset; y < logicalHeight; y += tickPeriod) {
      ctx.fillStyle = "rgba(168, 85, 247, 0.28)";
      ctx.fillRect(road.left - road.shoulderWidth, y, road.shoulderWidth - 4, tickHeight);
      ctx.fillRect(road.right + 4, y, road.shoulderWidth - 4, tickHeight);
    }

    // Main dark asphalt road surface
    const roadGrad = ctx.createLinearGradient(road.left, 0, road.right, 0);
    roadGrad.addColorStop(0, colors.asphaltBase);
    roadGrad.addColorStop(0.5, colors.asphaltCenter);
    roadGrad.addColorStop(1, colors.asphaltBase);
    ctx.fillStyle = roadGrad;
    ctx.fillRect(road.left, 0, road.width, logicalHeight);

    // Two dashed lane divider lines (creating 3 equal lanes, seamless scroll)
    ctx.save();
    ctx.strokeStyle = colors.laneDash;
    ctx.lineWidth = 3;
    ctx.setLineDash([24, 22]);
    ctx.lineDashOffset = -(scrollOffset % 46);

    for (let lane = 1; lane < road.laneCount; lane += 1) {
      const dividerX = road.left + lane * road.laneWidth;
      ctx.beginPath();
      ctx.moveTo(dividerX, 0);
      ctx.lineTo(dividerX, logicalHeight);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing cyan road boundaries (left and right)
    ctx.save();
    ctx.strokeStyle = colors.neonCyan;
    ctx.lineWidth = 4;
    ctx.shadowColor = colors.neonCyan;
    ctx.shadowBlur = 16;

    ctx.beginPath();
    ctx.moveTo(road.left, 0);
    ctx.lineTo(road.left, logicalHeight);
    ctx.moveTo(road.right, 0);
    ctx.lineTo(road.right, logicalHeight);
    ctx.stroke();

    // Bright inner core for crisp neon tube look
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#d9fbff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(road.left, 0);
    ctx.lineTo(road.left, logicalHeight);
    ctx.moveTo(road.right, 0);
    ctx.lineTo(road.right, logicalHeight);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draws a checkered strip across the track width at a given Y coordinate.
   */
  function drawCheckeredStrip(ctx, left, width, y, height, squareSize, lightColor, darkColor) {
    const cols = Math.ceil(width / squareSize);
    const rows = 2;
    const rowH = height / rows;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const isLight = (r + c) % 2 === 0;
        const sqX = left + c * squareSize;
        const sqW = Math.min(squareSize, left + width - sqX);
        ctx.fillStyle = isLight ? lightColor : darkColor;
        ctx.fillRect(sqX, y + r * rowH, sqW, rowH);
      }
    }
  }

  /**
   * Draws clearly visible Start and Finish lines plus lane grid markers.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {typeof WindRacer.TrackConfig} cfg
   */
  function drawRaceLines(ctx, cfg, scrollOffset, finishLineY) {
    const { logicalHeight, road, lines, colors } = cfg;

    // 1. Checkered Finish Line when approaching the end of the race
    if (Number.isFinite(finishLineY) && finishLineY > -60 && finishLineY < logicalHeight + 40) {
      drawCheckeredStrip(
        ctx,
        road.left + 2,
        road.width - 4,
        finishLineY - 10,
        20,
        20,
        colors.whiteCrisp,
        "#0b132b"
      );

      ctx.save();
      ctx.strokeStyle = colors.neonPurple;
      ctx.lineWidth = 3;
      ctx.shadowColor = colors.neonPurple;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(road.left - 24, finishLineY - 14);
      ctx.lineTo(road.right + 24, finishLineY - 14);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(9, 17, 43, 0.92)";
      ctx.strokeStyle = colors.neonPurple;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(road.centerX - 66, finishLineY - 46, 132, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = colors.whiteCrisp;
      ctx.font = '700 13px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("FINISH LINE", road.centerX, finishLineY - 33);
      ctx.restore();
    }

    const startLineY = lines.startY + scrollOffset;

    if (startLineY > logicalHeight + 40) {
      return;
    }

    // Checkered Start Line that scrolls away as the race begins
    drawCheckeredStrip(
      ctx,
      road.left + 2,
      road.width - 4,
      startLineY - 8,
      16,
      18,
      colors.whiteCrisp,
      "#0b132b"
    );

    ctx.save();
    ctx.strokeStyle = colors.neonCyan;
    ctx.lineWidth = 2;
    ctx.shadowColor = colors.neonCyan;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(road.left, startLineY - 10);
    ctx.lineTo(road.right, startLineY - 10);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draws glowing green/cyan tailwind boost zones with animated forward arrows.
   */
  function drawTailwindZones(ctx, cfg, windZones, scrollOffset) {
    if (!Array.isArray(windZones) || windZones.length === 0) {
      return;
    }

    const { logicalHeight, road, colors } = cfg;
    const animOffset = (scrollOffset * 1.45) % 44;

    windZones.forEach((zone) => {
      if (!zone || !Number.isFinite(zone.worldY) || !Number.isFinite(zone.height)) {
        return;
      }

      const screenY = zone.worldY + scrollOffset;
      if (screenY > logicalHeight + 40 || screenY + zone.height < -40) {
        return;
      }

      const zoneX = road.left + zone.lane * road.laneWidth + 8;
      const zoneW = road.laneWidth - 16;

      if (!Number.isFinite(zoneX) || !Number.isFinite(screenY)) {
        return;
      }

      const isHeadwind = zone.type === "headwind";
      const isCrosswind = zone.type === "crosswind";
      const borderColor = isHeadwind
        ? "#ff3b5c"
        : isCrosswind
          ? "#a855f7"
          : colors.neonGreen;
      const arrowColor = isHeadwind
        ? "#ff8c1a"
        : isCrosswind
          ? "#facc15"
          : colors.neonCyan;

      ctx.save();
      const zoneGrad = ctx.createLinearGradient(zoneX, screenY, zoneX, screenY + zone.height);
      if (isHeadwind) {
        zoneGrad.addColorStop(0, "rgba(255, 59, 92, 0.08)");
        zoneGrad.addColorStop(0.5, "rgba(255, 140, 26, 0.24)");
        zoneGrad.addColorStop(1, "rgba(255, 59, 92, 0.08)");
      } else if (isCrosswind) {
        zoneGrad.addColorStop(0, "rgba(168, 85, 247, 0.1)");
        zoneGrad.addColorStop(0.5, "rgba(250, 204, 21, 0.22)");
        zoneGrad.addColorStop(1, "rgba(168, 85, 247, 0.1)");
      } else {
        zoneGrad.addColorStop(0, "rgba(0, 240, 255, 0.08)");
        zoneGrad.addColorStop(0.5, "rgba(45, 255, 158, 0.24)");
        zoneGrad.addColorStop(1, "rgba(0, 240, 255, 0.08)");
      }

      ctx.fillStyle = zoneGrad;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 2;
      ctx.shadowColor = borderColor;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.roundRect(zoneX, screenY, zoneW, zone.height, 10);
      ctx.fill();
      ctx.stroke();

      // Clip animated directional wind arrows inside the zone
      ctx.clip();
      ctx.shadowBlur = 8;
      ctx.strokeStyle = arrowColor;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.85;

      const centerX = zoneX + zoneW / 2;
      if (isCrosswind) {
        const dir = zone.direction >= 0 ? 1 : -1;
        const sideOffset = ((scrollOffset * 1.35) % 44) * dir;
        for (let ay = screenY + 32; ay < screenY + zone.height - 16; ay += 46) {
          const ax = ((centerX + sideOffset - zoneX + zoneW) % zoneW) + zoneX;
          ctx.beginPath();
          ctx.moveTo(ax - 10 * dir, ay - 12);
          ctx.lineTo(ax + 8 * dir, ay);
          ctx.lineTo(ax - 10 * dir, ay + 12);
          ctx.stroke();
        }
      } else if (isHeadwind) {
        // Downward-pointing arrows (against driving direction)
        for (let ay = screenY - 24 + animOffset; ay < screenY + zone.height + 24; ay += 44) {
          ctx.beginPath();
          ctx.moveTo(centerX - 18, ay - 10);
          ctx.lineTo(centerX, ay + 6);
          ctx.lineTo(centerX + 18, ay - 10);
          ctx.stroke();
        }
      } else {
        // Upward-pointing arrows (with driving direction)
        for (let ay = screenY + zone.height + 24 - animOffset; ay > screenY - 24; ay -= 44) {
          ctx.beginPath();
          ctx.moveTo(centerX - 18, ay + 10);
          ctx.lineTo(centerX, ay - 6);
          ctx.lineTo(centerX + 18, ay + 10);
          ctx.stroke();
        }
      }
      ctx.restore();
    });
  }

  /**
   * Draws animated wind particles across the track during tailwind boost.
   */
  function drawWindParticles(ctx, cfg, speedRatio, windState, scrollOffset) {
    const isTailwind = Boolean(windState && windState.isTailwindActive);
    const isHeadwind = Boolean(windState && windState.isHeadwindActive);
    const isCrosswind = Boolean(windState && windState.isCrosswindActive);

    if (!isTailwind && !isHeadwind && !isCrosswind && speedRatio <= 1.02) {
      return;
    }

    const { logicalHeight, road, colors } = cfg;
    const count = 14;
    const intensity =
      isTailwind || isHeadwind || isCrosswind ? 0.8 : Math.min(0.6, (speedRatio - 1) * 2);

    ctx.save();
    if (isCrosswind) {
      const dir = windState && windState.crosswindDirection < 0 ? -1 : 1;
      for (let i = 0; i < count; i += 1) {
        const rawX = (i * 83 + scrollOffset * 2.1 * dir) % road.width;
        const px = road.left + ((rawX + road.width) % road.width);
        const py = 40 + ((i * 53) % (logicalHeight - 80));
        if (!Number.isFinite(px) || !Number.isFinite(py)) {
          continue;
        }

        const len = 30 + (i % 3) * 14;
        ctx.strokeStyle = i % 2 === 0 ? "#a855f7" : "#facc15";
        ctx.globalAlpha = intensity * (0.45 + (i % 3) * 0.15);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + len * dir, py);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    for (let i = 0; i < count; i += 1) {
      const px = road.left + ((i * 73 + 29) % road.width);
      const py = ((i * 97 + scrollOffset * 1.9) % (logicalHeight + 80)) - 40;
      if (!Number.isFinite(px) || !Number.isFinite(py)) {
        continue;
      }

      const len = 28 + (i % 3) * 14;
      if (isHeadwind) {
        ctx.strokeStyle = i % 2 === 0 ? "#ff3b5c" : "#ff8c1a";
      } else {
        ctx.strokeStyle = i % 2 === 0 ? colors.neonGreen : colors.neonCyan;
      }
      ctx.globalAlpha = intensity * (0.45 + (i % 3) * 0.15);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Draws futuristic neon obstacles (barriers, cones, debris) on the track.
   */
  function drawObstacles(ctx, cfg, obstacles, scrollOffset) {
    if (!Array.isArray(obstacles) || obstacles.length === 0) {
      return;
    }

    const { logicalHeight, road, colors } = cfg;

    obstacles.forEach((obs) => {
      if (!obs || !Number.isFinite(obs.worldY)) {
        return;
      }

      const screenY = obs.worldY + scrollOffset;
      if (screenY > logicalHeight + 50 || screenY < -50) {
        return;
      }

      const cx = Number.isFinite(obs.renderX)
        ? obs.renderX
        : road.left + obs.lane * road.laneWidth + road.laneWidth / 2;
      if (!Number.isFinite(cx) || !Number.isFinite(screenY)) {
        return;
      }

      ctx.save();
      if (obs.type === "puddle") {
        ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, screenY, 32, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (obs.type === "ice") {
        ctx.fillStyle = "#bae6fd";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 32, screenY - 6);
        ctx.lineTo(cx - 10, screenY - 16);
        ctx.lineTo(cx + 28, screenY - 10);
        ctx.lineTo(cx + 34, screenY + 8);
        ctx.lineTo(cx + 4, screenY + 16);
        ctx.lineTo(cx - 28, screenY + 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (obs.type === "rock") {
        ctx.fillStyle = "#78716c";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx - 18, screenY + 10);
        ctx.lineTo(cx - 14, screenY - 12);
        ctx.lineTo(cx + 4, screenY - 16);
        ctx.lineTo(cx + 20, screenY - 4);
        ctx.lineTo(cx + 16, screenY + 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (obs.type === "laser") {
        ctx.fillStyle = "#ef4444";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.5;
        ctx.fillRect(cx - obs.width / 2, screenY - 4, obs.width, 8);
        ctx.strokeRect(cx - obs.width / 2, screenY - 4, obs.width, 8);
        ctx.fillStyle = "#334155";
        ctx.fillRect(cx - obs.width / 2 - 6, screenY - 8, 8, 16);
        ctx.fillRect(cx + obs.width / 2 - 2, screenY - 8, 8, 16);
      } else if (obs.type === "barrier") {
        const w = obs.width;
        const h = obs.height;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(cx - w / 2, screenY - h / 2, w, h, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f97316";
        for (let sx = -w / 2 + 6; sx < w / 2 - 8; sx += 18) {
          ctx.fillRect(cx + sx, screenY - h / 2 + 2, 10, h - 4);
        }
      } else if (obs.type === "cone") {
        ctx.fillStyle = "#f97316";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, screenY - 14);
        ctx.lineTo(cx + 13, screenY + 12);
        ctx.lineTo(cx - 13, screenY + 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(cx - 5, screenY - 1, 10, 4);
      } else {
        // Red moving vehicle obstacle
        ctx.fillStyle = "#dc2626";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(cx - 16, screenY - 22, 32, 44, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(cx - 11, screenY - 10, 22, 12);
      }
      ctx.restore();
    });
  }

  /**
   * Draws collision spark particles.
   */
  function drawCollisionParticles(ctx, particles) {
    if (!Array.isArray(particles) || particles.length === 0) {
      return;
    }

    ctx.save();
    particles.forEach((p) => {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || p.life <= 0) {
        return;
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  /**
   * Draws animated neon speed trails behind the car when moving.
   */
  function drawSpeedTrails(ctx, carX, carY, speedRatio, scrollOffset) {
    if (
      !Number.isFinite(carX) ||
      !Number.isFinite(carY) ||
      !Number.isFinite(speedRatio) ||
      speedRatio <= 0.04
    ) {
      return;
    }

    const trailLength = 24 + speedRatio * 74;
    const pulse = 0.72 + 0.28 * Math.sin(scrollOffset * 0.14);
    const offsets = [-15, 15];

    ctx.save();
    offsets.forEach((dx, idx) => {
      const x = carX + dx;
      const startY = carY + 26;
      const grad = ctx.createLinearGradient(x, startY, x, startY + trailLength);
      grad.addColorStop(0, idx === 0 ? "rgba(56, 189, 248, 0.85)" : "rgba(168, 85, 247, 0.85)");
      grad.addColorStop(0.55, "rgba(56, 189, 248, 0.32)");
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");

      ctx.globalAlpha = Math.min(1, speedRatio * 1.15) * pulse;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, startY);
      ctx.lineTo(x, startY + trailLength);
      ctx.stroke();
    });
    ctx.restore();
  }

  /**
   * Creates a renderer instance bound to a specific <canvas> element.
   *
   * @param {HTMLCanvasElement | null} canvas
   */
  const LEVEL_THEMES = Object.freeze({
    1: {
      border: "#00f0ff",
      bgTop: "#040817",
      bgMid: "#08122b",
      roadEdge: "#0b132b",
      roadMid: "#111d3d",
      weather: "none",
      sceneryType: "city",
    },
    2: {
      border: "#f97316",
      bgTop: "#2b1606",
      bgMid: "#4a250b",
      roadEdge: "#2e1e12",
      roadMid: "#3f2918",
      weather: "sand",
      sceneryType: "desert",
    },
    3: {
      border: "#38bdf8",
      bgTop: "#030b1a",
      bgMid: "#0a1c3a",
      roadEdge: "#071020",
      roadMid: "#0e1d36",
      weather: "rain",
      sceneryType: "storm",
    },
    4: {
      border: "#7dd3fc",
      bgTop: "#1e293b",
      bgMid: "#334155",
      roadEdge: "#1b2838",
      roadMid: "#293b52",
      weather: "snow",
      sceneryType: "mountain",
    },
    5: {
      border: "#ef4444",
      bgTop: "#090112",
      bgMid: "#180324",
      roadEdge: "#11051a",
      roadMid: "#1d092b",
      weather: "storm",
      sceneryType: "space",
    },
  });

  function drawWeatherEffect(ctx, cfg, weather, scrollOffset) {
    if (weather === "none") return;
    const { logicalWidth, logicalHeight } = cfg;
    ctx.save();
    if (weather === "sand") {
      ctx.fillStyle = "rgba(251, 146, 60, 0.35)";
      for (let i = 0; i < 24; i += 1) {
        const x = ((i * 97 + scrollOffset * 1.4) % logicalWidth + logicalWidth) % logicalWidth;
        const y = (i * 61 + scrollOffset * 0.8) % logicalHeight;
        ctx.fillRect(x, y, 4, 2);
      }
    } else if (weather === "snow") {
      ctx.fillStyle = "rgba(241, 245, 249, 0.78)";
      for (let i = 0; i < 30; i += 1) {
        const x = (i * 67 + Math.sin(scrollOffset * 0.02 + i) * 18 + logicalWidth) % logicalWidth;
        const y = (i * 53 + scrollOffset * 1.1) % logicalHeight;
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (weather === "rain" || weather === "storm") {
      ctx.strokeStyle = weather === "storm" ? "rgba(248, 113, 113, 0.28)" : "rgba(125, 211, 252, 0.32)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 28; i += 1) {
        const x = (i * 53 + scrollOffset * 0.4) % logicalWidth;
        const y = (i * 79 + scrollOffset * 2.2) % logicalHeight;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4, y + 16);
        ctx.stroke();
      }
      if (weather === "rain" && Math.floor(scrollOffset / 240) % 7 === 0 && (scrollOffset % 240) < 18) {
        ctx.fillStyle = "rgba(186, 230, 253, 0.12)";
        ctx.fillRect(0, 0, logicalWidth, logicalHeight);
      }
    }
    ctx.restore();
  }

  function create(canvas) {
    const cfg = WindRacer.TrackConfig;
    let cachedBgGrad = null;
    let cachedRoadGrad = null;
    let activeLevel = 1;

    function setLevelTheme(level) {
      activeLevel = Math.max(1, Math.min(5, Number(level) || 1));
      cachedBgGrad = null;
      const theme = LEVEL_THEMES[activeLevel] || LEVEL_THEMES[1];
      if (typeof console !== "undefined" && console.info) {
        console.info(
          `[WindRacer] setLevelTheme(${activeLevel}) -> ${
            activeLevel === 2 ? "renderLevel2Desert" : `renderLevel${activeLevel}_${theme.sceneryType}`
          }`
        );
      }
    }

  function drawTrackWithTheme(ctx, cfg, scrollOffset, theme) {
    const { logicalHeight, road, colors } = cfg;

    // Outer shoulder deck
    ctx.fillStyle = theme.shoulder || colors.shoulderBase;
    ctx.fillRect(
      road.left - road.shoulderWidth,
      0,
      road.width + road.shoulderWidth * 2,
      logicalHeight
    );

    // Shoulder curb ticks
    const tickHeight = 28;
    const tickPeriod = tickHeight * 2;
    const tickOffset = scrollOffset % tickPeriod;
    for (let y = -tickPeriod + tickOffset; y < logicalHeight; y += tickPeriod) {
      ctx.fillStyle = theme.curb || "rgba(168, 85, 247, 0.28)";
      ctx.fillRect(road.left - road.shoulderWidth, y, road.shoulderWidth - 4, tickHeight);
      ctx.fillRect(road.right + 4, y, road.shoulderWidth - 4, tickHeight);
    }

    // Road surface using level-specific asphalt/sand/ice/metallic colors
    const roadGrad = ctx.createLinearGradient(road.left, 0, road.right, 0);
    roadGrad.addColorStop(0, theme.roadEdge);
    roadGrad.addColorStop(0.5, theme.roadMid);
    roadGrad.addColorStop(1, theme.roadEdge);
    ctx.fillStyle = roadGrad;
    ctx.fillRect(road.left, 0, road.width, logicalHeight);

    // Dashed lane divider lines
    ctx.save();
    ctx.strokeStyle = theme.laneDash || colors.laneDash;
    ctx.lineWidth = 3;
    ctx.setLineDash([24, 22]);
    ctx.lineDashOffset = -(scrollOffset % 46);

    for (let lane = 1; lane < road.laneCount; lane += 1) {
      const dividerX = road.left + lane * road.laneWidth;
      ctx.beginPath();
      ctx.moveTo(dividerX, 0);
      ctx.lineTo(dividerX, logicalHeight);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing road boundaries using level-specific border color
    ctx.save();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 4;
    ctx.shadowColor = theme.border;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(road.left, 0);
    ctx.lineTo(road.left, logicalHeight);
    ctx.moveTo(road.right, 0);
    ctx.lineTo(road.right, logicalHeight);
    ctx.stroke();
    ctx.restore();
  }

  function drawEnvironmentScenery(ctx, cfg, scrollOffset, level) {
    const { logicalWidth, logicalHeight, road } = cfg;
    const period = logicalHeight + 160;

    if (level === 2) {
      // Level 2: Desert dunes, rocks, and cacti
      ctx.save();
      for (let i = 0; i < 6; i += 1) {
        const y = ((i * 130 + scrollOffset * 0.7) % period) - 80;
        const leftX = 75 + (i % 2) * 35;
        const rightX = logicalWidth - 75 - (i % 2) * 35;
        // Desert rocks
        ctx.fillStyle = "#7c2d12";
        ctx.beginPath();
        ctx.arc(leftX, y, 18, 0, Math.PI * 2);
        ctx.arc(rightX, y + 40, 22, 0, Math.PI * 2);
        ctx.fill();
        // Cactus
        ctx.fillStyle = "#15803d";
        ctx.fillRect(leftX + 45, y + 20, 10, 34);
        ctx.fillRect(leftX + 37, y + 28, 8, 6);
        ctx.fillRect(leftX + 55, y + 24, 8, 6);
      }
      ctx.restore();
    } else if (level === 3) {
      // Level 3: Rainy highway water puddles & reflections
      ctx.save();
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      for (let i = 0; i < 5; i += 1) {
        const y = ((i * 150 + scrollOffset) % period) - 60;
        const x = road.left + 40 + ((i * 110) % (road.width - 80));
        ctx.beginPath();
        ctx.ellipse(x, y, 28, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (level === 4) {
      // Level 4: Snowy mountain pine trees & icy patches
      ctx.save();
      for (let i = 0; i < 6; i += 1) {
        const y = ((i * 125 + scrollOffset * 0.85) % period) - 70;
        const lx = 80 + (i % 2) * 30;
        const rx = logicalWidth - 80 - (i % 2) * 30;
        // Snow-covered pine trees
        [lx, rx].forEach((tx) => {
          ctx.fillStyle = "#065f46";
          ctx.beginPath();
          ctx.moveTo(tx, y - 22);
          ctx.lineTo(tx + 18, y + 16);
          ctx.lineTo(tx - 18, y + 16);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#f8fafc";
          ctx.beginPath();
          ctx.moveTo(tx, y - 22);
          ctx.lineTo(tx + 9, y - 4);
          ctx.lineTo(tx - 9, y - 4);
          ctx.closePath();
          ctx.fill();
        });
      }
      // Icy patches on road
      ctx.fillStyle = "rgba(186, 230, 253, 0.22)";
      for (let i = 0; i < 4; i += 1) {
        const iy = ((i * 180 + scrollOffset) % period) - 60;
        const ix = road.left + 60 + ((i * 120) % (road.width - 120));
        ctx.beginPath();
        ctx.ellipse(ix, iy, 32, 16, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (level === 5) {
      // Level 5: Outer space stars & planets
      ctx.save();
      ctx.fillStyle = "#e2e8f0";
      for (let i = 0; i < 26; i += 1) {
        const sx = (i * 89) % logicalWidth;
        const sy = (i * 71 + scrollOffset * 0.3) % logicalHeight;
        if (sx < road.left - 20 || sx > road.right + 20) {
          ctx.fillRect(sx, sy, 2, 2);
        }
      }
      // Distant glowing planet
      ctx.fillStyle = "rgba(168, 85, 247, 0.35)";
      ctx.beginPath();
      ctx.arc(110, 140, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Level 1: Neon City roadside scenery
      drawRoadsideScenery(ctx, cfg, scrollOffset);
    }
  }

  function renderLevel2Desert(ctx, cfg, scrollOffset) {
    const { logicalWidth, logicalHeight, road } = cfg;
    const period = logicalHeight + 160;

    // 1. Golden sandy desert surroundings (replaces dark neon grid)
    const sandGrad = ctx.createLinearGradient(0, 0, 0, logicalHeight);
    sandGrad.addColorStop(0, "#b45309");
    sandGrad.addColorStop(0.5, "#d97706");
    sandGrad.addColorStop(1, "#92400e");
    ctx.fillStyle = sandGrad;
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    // 2. Rolling sand dunes on left and right sides
    ctx.save();
    ctx.fillStyle = "rgba(251, 191, 36, 0.24)";
    for (let i = 0; i < 6; i += 1) {
      const dy = ((i * 140 + scrollOffset * 0.45) % period) - 70;
      ctx.beginPath();
      ctx.ellipse(110, dy, 130, 38, -0.15, 0, Math.PI * 2);
      ctx.ellipse(logicalWidth - 110, dy + 55, 130, 38, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Desert rocks & saguaro cacti
    for (let i = 0; i < 6; i += 1) {
      const y = ((i * 130 + scrollOffset * 0.85) % period) - 80;
      const leftX = 68 + (i % 2) * 42;
      const rightX = logicalWidth - 68 - (i % 2) * 42;

      ctx.fillStyle = "#78350f";
      ctx.beginPath();
      ctx.arc(leftX, y, 18, 0, Math.PI * 2);
      ctx.arc(rightX, y + 36, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#15803d";
      ctx.fillRect(leftX + 52, y + 16, 10, 34);
      ctx.fillRect(leftX + 44, y + 24, 8, 6);
      ctx.fillRect(leftX + 62, y + 20, 8, 6);

      ctx.fillRect(rightX - 58, y - 10, 10, 32);
      ctx.fillRect(rightX - 66, y - 2, 8, 6);
      ctx.fillRect(rightX - 48, y - 6, 8, 6);
    }

    // 4. Sideways animated sandstorm particles
    ctx.fillStyle = "rgba(254, 240, 138, 0.48)";
    for (let i = 0; i < 28; i += 1) {
      const sx = ((i * 89 + scrollOffset * 1.8) % logicalWidth + logicalWidth) % logicalWidth;
      const sy = (i * 57 + scrollOffset * 0.4) % logicalHeight;
      ctx.fillRect(sx, sy, 6, 2);
    }
    ctx.restore();

    // 5. Dark grey asphalt road with yellow/orange boundaries
    drawTrackWithTheme(ctx, cfg, scrollOffset, {
      shoulder: "#78350f",
      curb: "rgba(251, 191, 36, 0.35)",
      roadEdge: "#27272a",
      roadMid: "#3f3f46",
      laneDash: "rgba(253, 224, 71, 0.7)",
      border: "#f59e0b",
    });
  }

  function drawCollectibles(ctx, cfg, items, scrollOffset) {
    if (!Array.isArray(items) || items.length === 0) return;
    const { logicalHeight, road } = cfg;

    items.forEach((item) => {
      if (!item || item.collected || !Number.isFinite(item.worldY)) return;
      const sy = item.worldY + scrollOffset;
      if (sy > logicalHeight + 40 || sy < -40) return;
      const cx = road.left + item.lane * road.laneWidth + road.laneWidth / 2;

      ctx.save();
      if (item.type === "coin" || item.type === "bonus_coin") {
        const isBonus = item.type === "bonus_coin";
        ctx.fillStyle = isBonus ? "#f43f5e" : "#facc15";
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2;
        ctx.shadowColor = isBonus ? "#f43f5e" : "#facc15";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(cx, sy, isBonus ? 13 : 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#78350f";
        ctx.font = '700 11px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(isBonus ? "★" : "$", cx, sy + 1);
      } else if (item.type === "booster") {
        // Green forward arrow with dark outline
        ctx.fillStyle = "#16a34a";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, sy - 14);
        ctx.lineTo(cx + 12, sy + 2);
        ctx.lineTo(cx + 5, sy + 2);
        ctx.lineTo(cx + 5, sy + 14);
        ctx.lineTo(cx - 5, sy + 14);
        ctx.lineTo(cx - 5, sy + 2);
        ctx.lineTo(cx - 12, sy + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (item.type === "shield") {
        // Blue protective shield icon with dark outline
        ctx.fillStyle = "#2563eb";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, sy - 14);
        ctx.lineTo(cx + 12, sy - 8);
        ctx.lineTo(cx + 10, sy + 5);
        ctx.lineTo(cx, sy + 15);
        ctx.lineTo(cx - 10, sy + 5);
        ctx.lineTo(cx - 12, sy - 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function render(
      carState,
      scrollOffset = 0,
      windState = null,
      obstacleState = null,
      finishLineY = null,
      collectibleState = null
    ) {
      if (!canvas || !cfg) {
        return false;
      }

      const safeScrollOffset = Number.isFinite(scrollOffset) ? scrollOffset : 0;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return false;
      }

      if (!cachedBgGrad) {
        const theme = LEVEL_THEMES[activeLevel] || LEVEL_THEMES[1];
        cachedBgGrad = ctx.createLinearGradient(0, 0, 0, cfg.logicalHeight);
        cachedBgGrad.addColorStop(0, theme.bgTop);
        cachedBgGrad.addColorStop(0.55, theme.bgMid);
        cachedBgGrad.addColorStop(1, theme.bgTop);
      }
      if (!cachedRoadGrad) {
        cachedRoadGrad = ctx.createLinearGradient(cfg.road.left, 0, cfg.road.right, 0);
        cachedRoadGrad.addColorStop(0, cfg.colors.asphaltBase);
        cachedRoadGrad.addColorStop(0.5, cfg.colors.asphaltCenter);
        cachedRoadGrad.addColorStop(1, cfg.colors.asphaltBase);
      }

      // Compute rendered CSS size while keeping aspect ratio intact
      const rect = canvas.getBoundingClientRect();
      const cssWidth = rect.width > 0 ? rect.width : cfg.logicalWidth;
      const cssHeight = rect.height > 0 ? rect.height : cfg.logicalHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const targetWidth = Math.round(cssWidth * dpr);
      const targetHeight = Math.round(cssHeight * dpr);

      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }

      // Scale uniformly from logical track space (960x620) to physical pixels
      const scaleX = targetWidth / cfg.logicalWidth;
      const scaleY = targetHeight / cfg.logicalHeight;
      const shakeX =
        obstacleState && Number.isFinite(obstacleState.shakeX) ? obstacleState.shakeX : 0;
      const shakeY =
        obstacleState && Number.isFinite(obstacleState.shakeY) ? obstacleState.shakeY : 0;
      ctx.setTransform(scaleX, 0, 0, scaleY, shakeX * scaleX, shakeY * scaleY);

      const activeTheme = LEVEL_THEMES[activeLevel] || LEVEL_THEMES[1];
      if (activeLevel === 2) {
        renderLevel2Desert(ctx, cfg, safeScrollOffset);
      } else {
        drawBackdrop(ctx, cfg, safeScrollOffset);
        try {
          drawEnvironmentScenery(ctx, cfg, safeScrollOffset, activeLevel);
        } catch (err) {
          drawRoadsideScenery(ctx, cfg, safeScrollOffset);
        }
        drawTrackWithTheme(ctx, cfg, safeScrollOffset, activeTheme);
      }
      drawTailwindZones(ctx, cfg, windState ? windState.zones : null, safeScrollOffset);
      drawRaceLines(ctx, cfg, safeScrollOffset, finishLineY);
      drawCollectibles(ctx, cfg, collectibleState ? collectibleState.items : null, safeScrollOffset);
      drawObstacles(ctx, cfg, obstacleState ? obstacleState.obstacles : null, safeScrollOffset);

      if (WindRacer.VehicleRenderer) {
        const carX =
          carState && typeof carState.x === "number"
            ? carState.x
            : cfg.lines.playerStartX;
        const carY =
          carState && typeof carState.y === "number"
            ? carState.y
            : cfg.lines.playerStartY;
        const tiltAngle =
          carState && typeof carState.tiltAngle === "number"
            ? carState.tiltAngle
            : 0;
        const speedRatio =
          carState && typeof carState.speedRatio === "number"
            ? carState.speedRatio
            : 0;

        drawSpeedTrails(ctx, carX, carY, speedRatio, safeScrollOffset);

        WindRacer.VehicleRenderer.drawPlayerCar(ctx, {
          x: carX,
          y: carY,
          scale: 1,
          tiltAngle,
          speedRatio,
          vehicleId: carState && carState.vehicleId ? carState.vehicleId : "thunder",
        });

        drawWindParticles(ctx, cfg, speedRatio, windState, safeScrollOffset);
        drawCollisionParticles(ctx, obstacleState ? obstacleState.particles : null);

        if (collectibleState && collectibleState.hasShield) {
          ctx.save();
          ctx.strokeStyle = "#00f0ff";
          ctx.lineWidth = 2.5;
          ctx.shadowColor = "#00f0ff";
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(carX, carY, 38, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      try {
        drawWeatherEffect(ctx, cfg, activeTheme.weather, safeScrollOffset);
      } catch (err) {
        // Safe fallback: skip weather if an error occurs
      }

      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      ctx.fillRect(10, 10, 230, 22);
      ctx.fillStyle = "#fde047";
      ctx.font = '700 11px "Cascadia Code", Consolas, monospace';
      ctx.fillText(
        `L${activeLevel} | ${activeLevel === 2 ? "renderLevel2Desert" : `renderLevel${activeLevel}`}`,
        18,
        25
      );
      ctx.restore();

      return true;
    }

    function getDebugInfo() {
      const theme = LEVEL_THEMES[activeLevel] || LEVEL_THEMES[1];
      return {
        levelId: activeLevel,
        environment: theme.sceneryType,
        renderer: `renderLevel${activeLevel}_${theme.sceneryType}`,
      };
    }

    return {
      render,
      setLevelTheme,
      getDebugInfo,
    };
  }

  WindRacer.CanvasRenderer = Object.freeze({
    create,
  });
})(window);
