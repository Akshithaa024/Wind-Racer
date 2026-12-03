/**
 * WIND RACER — Refined Web Audio API Synthesizer (Phase 17/19 Audio Polish)
 *
 * Generates smooth, non-fatiguing sports car engine audio, filtered-noise
 * wind whooshes, realistic thud collisions, warm UI clicks, and seamless
 * modern electronic instrumental music with zero external dependencies.
 */

"use strict";

(function attachAudioManager(global) {
  const WindRacer = (global.WindRacer = global.WindRacer || {});

  function create() {
    let ctx = null;
    let musicGain = null;
    let sfxGain = null;
    let noiseBuffer = null;

    let engineOscMain = null;
    let engineOscSub = null;
    let engineFilter = null;
    let engineGain = null;

    let musicTimerId = null;
    let activeTrack = null;
    let stepIndex = 0;
    let lastWindSoundTime = 0;

    let muted = false;
    let musicVolume = 0.45;
    let sfxVolume = 0.65;
    let isUnlocked = false;

    function ensureContext() {
      if (!ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) {
          return null;
        }
        ctx = global.__windRacerSharedAudioCtx || new AudioCtx();
        global.__windRacerSharedAudioCtx = ctx;
        musicGain = ctx.createGain();
        sfxGain = ctx.createGain();
        musicGain.connect(ctx.destination);
        sfxGain.connect(ctx.destination);
        noiseBuffer = createNoiseBuffer(ctx);
        applyGains();
      }
      return ctx;
    }

    function unlock() {
      isUnlocked = true;
      const audio = ensureContext();
      if (audio && audio.state === "suspended") {
        audio.resume().catch(() => {});
      }
      return audio;
    }

    function createNoiseBuffer(audio) {
      const length = audio.sampleRate * 1.0;
      const buffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    function ensureContext() {
      if (!ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) {
          return null;
        }
        ctx = new AudioCtx();
        musicGain = ctx.createGain();
        sfxGain = ctx.createGain();
        musicGain.connect(ctx.destination);
        sfxGain.connect(ctx.destination);
        noiseBuffer = createNoiseBuffer(ctx);
        applyGains();
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function applyGains() {
      if (!ctx || !musicGain || !sfxGain) {
        return;
      }
      const now = ctx.currentTime;
      musicGain.gain.setTargetAtTime(muted ? 0 : musicVolume, now, 0.03);
      sfxGain.gain.setTargetAtTime(muted ? 0 : sfxVolume, now, 0.03);
    }

    function setMuted(isMuted) {
      muted = Boolean(isMuted);
      applyGains();
    }

    function setMusicVolume(vol) {
      musicVolume = Math.max(0, Math.min(1, Number(vol) || 0));
      applyGains();
    }

    function setSfxVolume(vol) {
      sfxVolume = Math.max(0, Math.min(1, Number(vol) || 0));
      applyGains();
    }

    function playWarmTone(freq, duration, type, gainVal, targetGainNode, slideToFreq) {
      if (!isUnlocked || !ctx || ctx.state !== "running" || muted) {
        return;
      }
      const audio = ctx;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, now);
      if (slideToFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), now + duration);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(targetGainNode || sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    }

    function playNoiseWhoosh(startFreq, endFreq, duration, gainVal, qVal) {
      if (!isUnlocked || !ctx || ctx.state !== "running" || muted || !noiseBuffer) {
        return;
      }
      const audio = ctx;
      const now = audio.currentTime;
      const src = audio.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = qVal || 1.4;
      filter.frequency.setValueAtTime(startFreq, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

      const g = audio.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + duration * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(sfxGain);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    function stopMusic() {
      if (musicTimerId !== null) {
        global.clearInterval(musicTimerId);
        musicTimerId = null;
      }
      activeTrack = null;
    }

    function startMusic(trackName) {
      if (!isUnlocked || !ctx) {
        return;
      }
      if (activeTrack === trackName && musicTimerId !== null) {
        return;
      }
      stopMusic();
      const audio = ctx;
      activeTrack = trackName;
      stepIndex = 0;

      const menuChords = [220, 261.63, 329.63, 392.0, 329.63, 261.63];
      const raceBass = [98.0, 98.0, 116.54, 130.81, 98.0, 98.0, 146.83, 130.81];
      const intervalMs = trackName === "race" ? 185 : 280;

      musicTimerId = global.setInterval(() => {
        if (muted || !ctx || ctx.state !== "running") {
          return;
        }
        if (trackName === "menu") {
          const note = menuChords[stepIndex % menuChords.length];
          playWarmTone(note, 0.26, "sine", 0.07, musicGain);
          if (stepIndex % 2 === 0) {
            playWarmTone(note / 2, 0.3, "triangle", 0.05, musicGain);
          }
        } else {
          const bass = raceBass[stepIndex % raceBass.length];
          playWarmTone(bass, 0.16, "triangle", 0.08, musicGain);
          if (stepIndex % 2 === 1) {
            playNoiseWhoosh(4500, 6500, 0.045, 0.03, 2.5);
          }
          if (stepIndex % 4 === 0) {
            playWarmTone(bass * 2, 0.14, "sine", 0.04, musicGain);
          }
        }
        stepIndex += 1;
      }, intervalMs);
    }

    function updateEngine(speedRatio, isPaused) {
      if (!isUnlocked || !ctx || ctx.state !== "running" || muted || isPaused || speedRatio <= 0.02) {
        if (engineGain && ctx && ctx.state === "running") {
          engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
        }
        return;
      }

      if (!engineOscMain) {
        engineOscMain = ctx.createOscillator();
        engineOscSub = ctx.createOscillator();
        engineFilter = ctx.createBiquadFilter();
        engineGain = ctx.createGain();

        engineOscMain.type = "triangle";
        engineOscSub.type = "sine";
        engineFilter.type = "lowpass";
        engineFilter.frequency.value = 180;
        engineGain.gain.value = 0;

        engineOscMain.connect(engineFilter);
        engineOscSub.connect(engineFilter);
        engineFilter.connect(engineGain);
        engineGain.connect(sfxGain);

        engineOscMain.start();
        engineOscSub.start();
      }

      const now = ctx.currentTime;
      const clamped = Math.max(0, Math.min(1.4, speedRatio));
      const baseFreq = 48 + clamped * 92;
      engineOscMain.frequency.setTargetAtTime(baseFreq, now, 0.06);
      engineOscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.06);
      engineFilter.frequency.setTargetAtTime(160 + clamped * 260, now, 0.06);
      engineGain.gain.setTargetAtTime(0.03 + clamped * 0.045, now, 0.06);
    }

    function stopEngine() {
      if (engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
      }
    }

    function playButtonHover() {
      playWarmTone(480, 0.035, "sine", 0.03, sfxGain, 540);
    }

    function playButtonClick() {
      playWarmTone(380, 0.06, "sine", 0.07, sfxGain, 520);
    }

    function playCountdownBeep(isGo) {
      playWarmTone(isGo ? 660 : 392, isGo ? 0.22 : 0.12, "triangle", 0.09, sfxGain);
    }

    function playWindSound(type) {
      const nowMs = Date.now();
      if (nowMs - lastWindSoundTime < 450) {
        return;
      }
      lastWindSoundTime = nowMs;

      if (type === "tailwind") {
        playNoiseWhoosh(300, 1100, 0.34, 0.12, 1.4);
      } else if (type === "headwind") {
        playNoiseWhoosh(560, 210, 0.36, 0.11, 1.2);
      } else if (type === "crosswind") {
        playNoiseWhoosh(420, 720, 0.3, 0.1, 1.8);
      }
    }

    function playCollision() {
      playWarmTone(115, 0.18, "sine", 0.18, sfxGain, 38);
      playNoiseWhoosh(320, 90, 0.14, 0.14, 0.9);
    }

    function playVictory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        global.setTimeout(() => playWarmTone(freq, 0.24, "triangle", 0.1, sfxGain), i * 110);
      });
    }

    function playNewHighScore() {
      [659.25, 783.99, 987.77, 1318.5].forEach((freq, i) => {
        global.setTimeout(() => playWarmTone(freq, 0.26, "sine", 0.11, sfxGain), i * 95);
      });
    }

    function playCoin() {
      playWarmTone(880, 0.08, "sine", 0.1, sfxGain, 1320);
    }

    function playPowerup() {
      playWarmTone(440, 0.18, "triangle", 0.12, sfxGain, 880);
    }

    return {
      unlock,
      ensureContext,
      setMuted,
      setMusicVolume,
      setSfxVolume,
      startMusic,
      stopMusic,
      updateEngine,
      stopEngine,
      playButtonHover,
      playButtonClick,
      playCountdownBeep,
      playWindSound,
      playCollision,
      playVictory,
      playNewHighScore,
      playCoin,
      playPowerup,
    };
  }

  WindRacer.AudioManager = Object.freeze({
    create,
  });
})(window);
