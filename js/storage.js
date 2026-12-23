/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   Saved progress and settings. The key is separate from the one Candle Crypt uses.
   New fields may be added here; a field that is already here never changes its meaning, so old saves keep loading. */
const Store = (() => {
  const KEY = 'candlecrypt.melt.v1';
  const data = {
    done: {},          // level id: most wax left at the stairs
    last: null, sound: true, volume: 70, arrows: false,
    flames: {},        // level id: 1 stairs + 2 ember carried out + 4 fewest steps + 8 without undo + 16 without a hint + 32 a hint was used
    time: {},          // level id: best time in seconds
    skipped: {},       // level id: 1
    embers: 3,         // until build 3: in the pocket, to spend on hints. Only read now, for saves from that time
    hints: 3,          // hints left to use
    freed: {},         // level id: 1 once its free hint was given
    open: {},          // level id: 1 if it was already open when build 4 put new levels before it
    stats: {},         // counters for the achievements
    got: {},           // achievement id: 1
    kept: {},          // flame colour: 1 if it was earned when something else still gave it
    flame: 'orange', music: true, clock: false
  };
  // the playing order until build 3
  const BEFORE = ('first-steps mind-your-head cold-water shrink-to-fit too-tall two-doorways long-drip down-to-the-wick the-chain reach-higher damp-walls pull-and-duck ' +
    'reach-and-crawl roots-and-rust long-way-down rekindled first-light not-too-small twin-torches light-then-crawl crystal-gate middle-way glass-corridors so-close the-brazier ' +
    'there-and-back burn-a-way-back red-iron two-fires soft-wax furnace-door magma-heart the-descent near-the-door warm-stone the-last-chain burning-low by-a-thread heart-of-the-world the-last-flame').split(' ');
  let box = null;
  const plain = v => v && typeof v === 'object' && !Array.isArray(v);
  function read(from) {
    box = from;
    let old = null;
    try {
      old = JSON.parse(box.getItem(KEY));
      if (plain(old)) for (const k in data) {
        if (k === 'last') data.last = typeof old.last === 'string' ? old.last : data.last;
        else if (plain(data[k]) ? plain(old[k]) : typeof old[k] === typeof data[k]) data[k] = old[k];
      }
    } catch (e) { /* private window or broken save: start clean */ }
    for (const id in data.done) data.flames[id] |= 1; // saves from build 1 know only that a level was solved
    if (plain(old) && typeof old.hints !== 'number') { // a save from before build 4
      data.hints = Math.max(0, Math.min(data.embers, 3 + Math.floor(LEVELS.filter(l => data.flames[l.id] & 2).length / STEP)));
      BEFORE.forEach((id, i) => { if (i && (data.flames[BEFORE[i - 1]] & 1 || data.skipped[BEFORE[i - 1]])) data.open[id] = 1; });
    }
    if (plain(old) && !plain(old.kept) && data.got.sunset) data.kept.black = 1; // until build 4 the black flame was for speed
  }
  const save = () => { try { box.setItem(KEY, JSON.stringify(data)); } catch (e) { /* play on without saving */ } };
  try { read(window.localStorage); } catch (e) { /* storage blocked */ }
  return {
    read, save,
    get: k => data[k],
    set(k, v) { data[k] = v; save(); },
    count(name, n = 1) { data.stats[name] = (data.stats[name] || 0) + n; }, // saved together with the next save
    erase() { try { box.removeItem(KEY); } catch (e) { /* nothing was saved */ } box = null; } // no box: the page saves nothing more while it closes
  };
})();
