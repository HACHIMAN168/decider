(function () {
  'use strict';

  const OPTIONS_KEY = 'decider.options.v1';
  const HISTORY_KEY = 'decider.history.v1';
  const SETS_KEY = 'decider.sets.v1';
  const HISTORY_LIMIT = 500;
  const SETS_LIMIT = 50;
  const SET_MODES = ['quick', 'wheel', 'coin'];

  function normalizeWeight(raw) {
    const w = Number(raw);
    if (!Number.isSafeInteger(w) || w <= 0) return 1;
    return w;
  }

  function normalizeOption(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id !== 'string' || raw.id === '') return null;
    if (typeof raw.text !== 'string' || raw.text.trim() === '') return null;
    return { id: raw.id, text: raw.text, weight: normalizeWeight(raw.weight) };
  }

  function normalizeHistory(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id !== 'string' || raw.id === '') return null;
    if (typeof raw.time !== 'number' || !Number.isFinite(raw.time)) return null;
    if (typeof raw.optionText !== 'string') return null;
    return { id: raw.id, time: raw.time, optionText: raw.optionText, weight: normalizeWeight(raw.weight) };
  }

  function normalizeSet(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id !== 'string' || raw.id === '') return null;
    if (typeof raw.name !== 'string' || raw.name.trim() === '') return null;
    if (SET_MODES.indexOf(raw.mode) === -1) return null;
    if (!Array.isArray(raw.options)) return null;
    const options = raw.options.map(normalizeOption).filter(Boolean);
    if (options.length === 0) return null;
    return {
      id: raw.id,
      name: raw.name,
      mode: raw.mode,
      options: options,
      createdAt: typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
    };
  }

  function readList(key, normalize) {
    let raw = null;
    try {
      raw = localStorage.getItem(key);
    } catch (e) {
      return [];
    }
    if (!raw) return [];
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      return [];
    }
    if (!Array.isArray(parsed)) return [];
    const list = parsed.map(normalize).filter(Boolean);
    return list;
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  const Storage = {
    loadOptions: function () {
      return readList(OPTIONS_KEY, normalizeOption);
    },
    loadHistory: function () {
      return readList(HISTORY_KEY, normalizeHistory);
    },
    loadSets: function () {
      return readList(SETS_KEY, normalizeSet);
    },
    saveOptions: function (options) {
      return write(OPTIONS_KEY, options);
    },
    saveHistory: function (history) {
      const sorted = history.slice().sort(function (a, b) {
        return b.time - a.time;
      });
      const dropped = sorted.length > HISTORY_LIMIT;
      const list = sorted.slice(0, HISTORY_LIMIT);
      return { ok: write(HISTORY_KEY, list), list: list, dropped: dropped };
    },
    saveSets: function (sets) {
      const list = sets.slice(0, SETS_LIMIT);
      return { ok: write(SETS_KEY, list), list: list };
    }
  };

  window.DeciderStorage = Storage;
})();