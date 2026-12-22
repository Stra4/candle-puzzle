/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   Saved progress and settings. The key is separate from the one Candle Crypt uses. */
const Store = (() => {
  const KEY = 'candlecrypt.melt.v1';
  const data = { done: {}, last: null, sound: true, volume: 70, arrows: false };
  try {
    const old = JSON.parse(localStorage.getItem(KEY));
    if (old && typeof old === 'object') for (const k in data) if (typeof old[k] === typeof data[k] || k === 'last') data[k] = old[k] ?? data[k];
  } catch (e) { /* private window or broken save: start clean */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* play on without saving */ } };
  return {
    get: k => data[k],
    set(k, v) { data[k] = v; save(); },
    // done[id] = most wax left at the exit
    finish(id, wax) { data.done[id] = Math.max(wax, data.done[id] || 0); save(); }
  };
})();
