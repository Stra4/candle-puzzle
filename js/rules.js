/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   The rules of the game, and nothing else: no drawing, no sound, no page.
   The game (js/game.js) and the solver (tools/solver.js) both use this file, so they can never disagree. */
(function (root) {
  const MAX = 16;   // most wax the candle can hold
  const LUMP = 6;   // wax gained from a lump
  const DRIP = 4;   // wax burned by a water drop, instead of 1

  /* Map letters:  # wall   . floor   @ start   E exit
                   o wax lump   d water drop   v low hole   L chain   G gate */

  const SHORT = 0, MEDIUM = 1, TALL = 2;
  const tier = wax => wax >= 11 ? TALL : wax >= 6 ? MEDIUM : SHORT;

  function start(level) {
    const s = { wax: level.wax, open: false, x: 0, y: 0, trail: [], event: '' };
    level.map.forEach((row, y) => {
      const x = row.indexOf('@');
      if (x >= 0) { s.x = x; s.y = y; }
    });
    return s;
  }

  const cell = (level, x, y) => (level.map[y] || '')[x] || '#';

  /* One step. Returns { state } or { blocked: reason }. Never changes the state it is given.
     The hole AND the chain both use the height BEFORE the step: what the player sees is what counts. */
  function step(level, s, dx, dy) {
    const x = s.x + dx, y = s.y + dy, c = cell(level, x, y), height = tier(s.wax);
    if (c === '#') return { blocked: 'wall' };
    if (s.trail.some(t => t[0] === x && t[1] === y)) return { blocked: 'wax' };
    if (c === 'v' && height !== SHORT) return { blocked: 'hole' };
    if (c === 'G' && !s.open) return { blocked: 'gate' };

    const n = {
      wax: Math.max(0, s.wax - (c === 'd' ? DRIP : 1)),
      open: s.open, x, y, trail: [...s.trail, [s.x, s.y]], event: 'step'
    };
    if (n.wax === 0) { n.dead = true; n.event = 'dead'; return { state: n }; }
    if (c === 'E') { n.win = true; n.event = 'win'; }
    else if (c === 'o') { n.wax = Math.min(MAX, n.wax + LUMP); n.event = 'lump'; }
    else if (c === 'd') n.event = 'drip';
    else if (c === 'L' && height === TALL) { n.open = true; n.event = 'chain'; }
    else if (c === 'L') n.event = 'short';
    return { state: n };
  }

  const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
  const stuck = (level, s) => !s.win && !s.dead &&
    !Object.values(DIRS).some(d => step(level, s, d[0], d[1]).state);

  const Rules = { MAX, LUMP, DRIP, SHORT, MEDIUM, TALL, DIRS, tier, start, cell, step, stuck };
  if (typeof module !== 'undefined' && module.exports) module.exports = Rules;
  else root.Rules = Rules;
})(typeof self !== 'undefined' ? self : this);
