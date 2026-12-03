/**
 * WIND RACER — Player Profile & Progress Manager (Phase 21)
 *
 * Manages multiple player profiles, mandatory name validation, returning
 * player recognition, per-level attempt/completion/abandoned tracking,
 * and persistent localStorage storage.
 */

"use strict";

(function attachProfileManager(global) {
  const WindRacer = (global.WindRacer = global.WindRacer || {});
  const STORAGE_KEY = "windRacer_profiles";

  function createEmptyLevels() {
    const levels = {};
    for (let lvl = 1; lvl <= 5; lvl += 1) {
      levels[lvl] = {
        attempts: 0,
        completed: 0,
        abandoned: 0,
        bestScore: 0,
        bestTimeSec: null,
        maxSpeedKmh: 0,
        coinsCollected: 0,
        collisions: 0,
        boostersCollected: 0,
        vehicleUsed: "Thunder GT",
      };
    }
    return levels;
  }

  function loadStore() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.players) {
          return parsed;
        }
      }
    } catch (e) {
      // Fallback to empty store
    }
    return { activePlayerId: null, players: {} };
  }

  function saveStore(store) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  function create() {
    let store = loadStore();

    function getActivePlayer() {
      if (!store.activePlayerId || !store.players[store.activePlayerId]) {
        return null;
      }
      return store.players[store.activePlayerId];
    }

    function getPlayerList() {
      return Object.values(store.players);
    }

    function registerOrSelectPlayer(rawName) {
      const name = String(rawName || "").trim();
      if (!name) {
        return { ok: false, error: "Please enter your racer name to continue." };
      }

      const lower = name.toLowerCase();
      const existing = Object.values(store.players).find(
        (p) => p.name.toLowerCase() === lower
      );

      if (existing) {
        store.activePlayerId = existing.id;
        saveStore(store);
        return { ok: true, player: existing, isReturning: true };
      }

      const id = `player_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const newPlayer = {
        id,
        name,
        bestOverallScore: 0,
        levels: createEmptyLevels(),
      };
      store.players[id] = newPlayer;
      store.activePlayerId = id;
      saveStore(store);
      return { ok: true, player: newPlayer, isReturning: false };
    }

    function selectPlayerById(id) {
      if (store.players[id]) {
        store.activePlayerId = id;
        saveStore(store);
        return store.players[id];
      }
      return null;
    }

    function renameActivePlayer(rawName) {
      const name = String(rawName || "").trim();
      if (!name) {
        return { ok: false, error: "Name cannot be empty." };
      }
      const player = getActivePlayer();
      if (!player) {
        return { ok: false, error: "No active player." };
      }
      player.name = name;
      saveStore(store);
      return { ok: true, player };
    }

    function recordAttemptStart(level) {
      const player = getActivePlayer();
      if (!player || !player.levels[level]) {
        return 0;
      }
      player.levels[level].attempts += 1;
      saveStore(store);
      return player.levels[level].attempts;
    }

    function recordAttemptComplete(level, stats) {
      const player = getActivePlayer();
      if (!player || !player.levels[level]) {
        return;
      }
      const lvl = player.levels[level];
      lvl.completed += 1;
      if (stats.score >= lvl.bestScore) {
        lvl.bestScore = stats.score;
        lvl.bestTimeSec =
          lvl.bestTimeSec === null ? stats.timeSec : Math.min(lvl.bestTimeSec, stats.timeSec);
        lvl.coinsCollected = Number(stats.coins) || 0;
        lvl.collisions = Number(stats.collisions) || 0;
        lvl.boostersCollected = Number(stats.boosters) || 0;
        lvl.vehicleUsed = stats.vehicleName || "Thunder GT";
      }
      if (stats.maxSpeedKmh > lvl.maxSpeedKmh) {
        lvl.maxSpeedKmh = stats.maxSpeedKmh;
      }

      let overall = 0;
      for (let i = 1; i <= 5; i += 1) {
        overall += player.levels[i] ? player.levels[i].bestScore : 0;
      }
      if (overall > (player.bestOverallScore || 0)) {
        player.bestOverallScore = overall;
      }
      saveStore(store);
    }

    function getConsolidatedSummary() {
      const player = getActivePlayer();
      if (!player) return null;
      let totalLevelsCompleted = 0;
      let overallScore = 0;
      let totalCoins = 0;
      let totalTimeSec = 0;
      let totalAttempts = 0;
      let totalCollisions = 0;
      let totalBoosters = 0;
      const incompleteLevels = [];

      for (let i = 1; i <= 5; i += 1) {
        const l = player.levels[i] || createEmptyLevels()[i];
        totalAttempts += l.attempts || 0;
        if (l.completed > 0) {
          totalLevelsCompleted += 1;
          overallScore += l.bestScore || 0;
          totalCoins += l.coinsCollected || 0;
          totalTimeSec += l.bestTimeSec || 0;
          totalCollisions += l.collisions || 0;
          totalBoosters += l.boostersCollected || 0;
        } else {
          incompleteLevels.push(i);
        }
      }

      return {
        playerName: player.name,
        totalLevelsCompleted,
        overallScore,
        totalCoins,
        totalTimeSec,
        totalAttempts,
        totalCollisions,
        totalBoosters,
        bestOverallScore: Math.max(overallScore, player.bestOverallScore || 0),
        incompleteLevels,
        levels: player.levels,
      };
    }

    function startNewJourney() {
      const player = getActivePlayer();
      if (!player) return;
      player.levels = createEmptyLevels();
      saveStore(store);
    }

    function recordAttemptAbandoned(level) {
      const player = getActivePlayer();
      if (!player || !player.levels[level]) {
        return;
      }
      player.levels[level].abandoned += 1;
      saveStore(store);
    }

    return {
      getActivePlayer,
      getPlayerList,
      registerOrSelectPlayer,
      selectPlayerById,
      renameActivePlayer,
      recordAttemptStart,
      recordAttemptComplete,
      recordAttemptAbandoned,
      getConsolidatedSummary,
      startNewJourney,
    };
  }

  WindRacer.ProfileManager = Object.freeze({
    create,
  });
})(window);
