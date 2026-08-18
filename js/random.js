(function () {
  'use strict';

  const MAX_WEIGHT = Number.MAX_SAFE_INTEGER;

  function normalizeWeight(raw) {
    let w = Number(raw);
    if (!Number.isFinite(w)) return 1;
    w = Math.floor(w);
    if (w <= 0) return 1;
    return Math.min(w, MAX_WEIGHT);
  }

  function weightedPick(options) {
    let total = 0;
    for (const o of options) {
      total += normalizeWeight(o.weight);
    }
    if (total <= 0) return null;
    let r = Math.random() * total;
    for (const o of options) {
      r -= normalizeWeight(o.weight);
      if (r < 0) return o;
    }
    return options[options.length - 1];
  }

  window.DeciderRandom = { normalizeWeight: normalizeWeight, weightedPick: weightedPick };
})();