/**
 * WIND RACER — Vehicle Renderer & Specifications (Phase 21 Corrected)
 *
 * Defines 5 distinct selectable vehicles with unique body shapes, wheels,
 * neon accents, and physics profiles, plus a garage preview helper.
 */

"use strict";

(function attachVehicleRenderer(global) {
  const WindRacer = (global.WindRacer = global.WindRacer || {});

  const VEHICLES = Object.freeze({
    thunder: {
      id: "thunder",
      name: "Thunder GT",
      role: "Balanced Sports Car",
      color: "#38bdf8",
      accent: "#e0f2fe",
      stats: { speed: 80, accel: 80, handling: 80, braking: 80, windRes: 75 },
      physics: { maxSpeedPx: 320, accelRate: 260, brakeRate: 460, steerSpeedPx: 270, windRes: 1.0 },
    },
    phantom: {
      id: "phantom",
      name: "Red Phantom",
      role: "High-Speed Formula Racer",
      color: "#ef4444",
      accent: "#fca5a5",
      stats: { speed: 98, accel: 84, handling: 76, braking: 78, windRes: 65 },
      physics: { maxSpeedPx: 365, accelRate: 275, brakeRate: 440, steerSpeedPx: 255, windRes: 1.1 },
    },
    beast: {
      id: "beast",
      name: "Desert Beast",
      role: "Off-Road Wind-Resistant Truck",
      color: "#f97316",
      accent: "#fde047",
      stats: { speed: 74, accel: 76, handling: 72, braking: 86, windRes: 98 },
      physics: { maxSpeedPx: 300, accelRate: 245, brakeRate: 500, steerSpeedPx: 245, windRes: 0.45 },
    },
    shadow: {
      id: "shadow",
      name: "Shadow X",
      role: "Precision Drift Car",
      color: "#a855f7",
      accent: "#e9d5ff",
      stats: { speed: 82, accel: 82, handling: 98, braking: 90, windRes: 80 },
      physics: { maxSpeedPx: 325, accelRate: 268, brakeRate: 520, steerSpeedPx: 340, windRes: 0.85 },
    },
    volt: {
      id: "volt",
      name: "Cyber Volt",
      role: "Electric Hypercar",
      color: "#2dff9e",
      accent: "#00f0ff",
      stats: { speed: 88, accel: 98, handling: 84, braking: 84, windRes: 78 },
      physics: { maxSpeedPx: 340, accelRate: 345, brakeRate: 480, steerSpeedPx: 285, windRes: 0.9 },
    },
  });

  function drawWheels(ctx, w, h, wideTires) {
    const ww = wideTires ? 9 : 6;
    const wh = wideTires ? 15 : 12;
    ctx.fillStyle = "#090d16";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1;
    [
      [-w / 2 - ww + 2, -h / 2 + 8],
      [w / 2 - 2, -h / 2 + 8],
      [-w / 2 - ww + 2, h / 2 - wh - 8],
      [w / 2 - 2, h / 2 - wh - 8],
    ].forEach(([wx, wy]) => {
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeRect(wx, wy, ww, wh);
    });
  }

  function drawPlayerCar(ctx, opts) {
    const x = opts && Number.isFinite(opts.x) ? opts.x : 480;
    const y = opts && Number.isFinite(opts.y) ? opts.y : 520;
    const scale = opts && Number.isFinite(opts.scale) ? opts.scale : 1;
    const tiltAngle = opts && Number.isFinite(opts.tiltAngle) ? opts.tiltAngle : 0;
    const id = opts && opts.vehicleId && VEHICLES[opts.vehicleId] ? opts.vehicleId : "thunder";
    const spec = VEHICLES[id];

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tiltAngle);
    ctx.scale(scale, scale);

    ctx.shadowColor = spec.color;
    ctx.shadowBlur = 14;

    if (id === "phantom") {
      // Formula open-wheel racer
      drawWheels(ctx, 36, 56, false);
      ctx.fillStyle = spec.color;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(10, -10);
      ctx.lineTo(14, 18);
      ctx.lineTo(8, 30);
      ctx.lineTo(-8, 30);
      ctx.lineTo(-14, 18);
      ctx.lineTo(-10, -10);
      ctx.closePath();
      ctx.fill();
      // Front & rear wings
      ctx.fillStyle = spec.accent;
      ctx.fillRect(-18, -32, 36, 5);
      ctx.fillRect(-18, 26, 36, 6);
      // Cockpit
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.ellipse(0, 2, 5, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === "beast") {
      // Wide off-road truck with oversized tires & roof lightbar
      drawWheels(ctx, 44, 58, true);
      ctx.fillStyle = spec.color;
      ctx.beginPath();
      ctx.roundRect(-22, -30, 44, 60, 6);
      ctx.fill();
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-16, -16, 32, 20);
      // Roof lightbar
      ctx.fillStyle = spec.accent;
      ctx.fillRect(-14, -4, 28, 4);
    } else if (id === "shadow") {
      // Widebody drift coupe with angled rear spoiler
      drawWheels(ctx, 40, 56, false);
      ctx.fillStyle = spec.color;
      ctx.beginPath();
      ctx.roundRect(-20, -30, 40, 60, 8);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.roundRect(-14, -14, 28, 22, 4);
      ctx.fill();
      ctx.fillStyle = spec.accent;
      ctx.fillRect(-20, 22, 40, 5);
    } else if (id === "volt") {
      // Angular electric hypercar with glowing core
      drawWheels(ctx, 38, 58, false);
      ctx.fillStyle = "#064e3b";
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(19, -8);
      ctx.lineTo(16, 28);
      ctx.lineTo(-16, 28);
      ctx.lineTo(-19, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing energy core
      ctx.fillStyle = spec.accent;
      ctx.fillRect(-4, -12, 8, 28);
    } else {
      // Thunder GT balanced sports car
      drawWheels(ctx, 38, 56, false);
      ctx.fillStyle = spec.color;
      ctx.beginPath();
      ctx.roundRect(-18, -30, 36, 60, 10);
      ctx.fill();
      // Twin racing stripes
      ctx.fillStyle = spec.accent;
      ctx.fillRect(-5, -28, 3, 56);
      ctx.fillRect(2, -28, 3, 56);
      // Windshield
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.roundRect(-12, -14, 24, 18, 4);
      ctx.fill();
    }

    // Headlights
    ctx.shadowBlur = 8;
    ctx.shadowColor = "#ffffff";
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(-13, -30, 6, 4);
    ctx.fillRect(7, -30, 6, 4);

    ctx.restore();
  }

  function drawPreview(canvas, vehicleId) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawPlayerCar(ctx, {
      x: canvas.width / 2,
      y: canvas.height / 2,
      scale: 1.35,
      tiltAngle: 0,
      vehicleId,
    });
  }

  WindRacer.VehicleRenderer = Object.freeze({
    VEHICLES,
    drawPlayerCar,
    drawPreview,
  });
})(window);
