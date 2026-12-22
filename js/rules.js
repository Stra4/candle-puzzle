/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   The rules of the game, and nothing else: no drawing, no sound, no page.
   The game (js/game.js), the hints (js/solve.js) and the level checker (tools/solver.js) all use this
   file, so they can never disagree. */
(function (root) {
  const MAX = 16;   // most wax the candle can hold
  const LUMP = 6;   // wax gained from a lump
  const DRIP = 4;   // wax burned by a water drop, instead of 1

  /* Map letters:  # wall   . floor   @ start   E stairs (exit)
                   o wax lump   d water drop   v low hole   L chain   G gate
                   t torch   b brazier   * ember (optional, never needed to win) */

  const SHORT = 0, MEDIUM = 1, TALL = 2;
  const tier = wax => wax >= 11 ? TALL : wax >= 6 ? MEDIUM : SHORT;

  const cell = (level, x, y) => (level.map[y] || '')[x] || '#';
  const has = (list, x, y) => list.some(t => t[0] === x && t[1] === y);

  function start(level) {
    const s = { wax: level.wax, open: false, torches: 0, ember: false, steps: 0, x: 0, y: 0, trail: [], gone: [], event: '' };
    level.map.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '@') { s.x = x; s.y = y; }
      if (c === 't') s.torches++;
    }));
    return s;
  }
  /* state:  wax, x, y, steps
             trail    tiles covered with hardened wax: no way back over them
             gone     things already used up: lumps, embers, burnt-out braziers, lit torches
             open     the gates are open      torches  how many are still dark      ember  you carry it */

  /* One step. Returns { state } or { blocked: reason }. Never changes the state it is given.
     The hole, the chain and the torch all use the height BEFORE the step: what the player sees is what counts. */
  function step(level, s, dx, dy) {
    const x = s.x + dx, y = s.y + dy, c = cell(level, x, y), height = tier(s.wax);
    if (c === '#') return { blocked: 'wall' };
    if (has(s.trail, x, y)) return { blocked: 'wax' };
    if (c === 'v' && height !== SHORT) return { blocked: 'hole' };
    if (c === 'G' && !s.open) return { blocked: 'gate' };
    if (c === 'E' && s.torches) return { blocked: 'stairs' };

    const n = {
      wax: Math.max(0, s.wax - (c === 'd' ? DRIP : 1)), open: s.open, torches: s.torches, ember: s.ember,
      steps: s.steps + 1, x, y, trail: [...s.trail, [s.x, s.y]], gone: s.gone, event: 'step'
    };
    if (n.wax === 0) { n.dead = true; n.event = 'dead'; return { state: n }; }
    const fresh = !has(s.gone, x, y), use = event => { n.gone = [...s.gone, [x, y]]; n.event = event; };

    if (c === 'E') { n.win = true; n.event = 'win'; }
    else if (c === 'd') n.event = 'drip';
    else if (c === 'o' && fresh) { n.wax = Math.min(MAX, n.wax + LUMP); use('lump'); }
    else if (c === '*' && fresh) { n.ember = true; use('ember'); }
    else if (c === 'b' && fresh) { n.trail = []; use('brazier'); }            // all hardened wax melts away
    else if (c === 't' && fresh) { if (height === MEDIUM) { n.torches--; use('torch'); } else n.event = 'unlit'; }
    else if (c === 'L' && !s.open) { if (height === TALL) { n.open = true; n.event = 'chain'; } else n.event = 'short'; }
    return { state: n };
  }

  const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
  const stuck = (level, s) => !s.win && !s.dead &&
    !Object.values(DIRS).some(d => step(level, s, d[0], d[1]).state);

  const Rules = { MAX, LUMP, DRIP, SHORT, MEDIUM, TALL, DIRS, tier, start, cell, step, stuck };
  if (typeof module !== 'undefined' && module.exports) module.exports = Rules;
  else root.Rules = Rules;
})(typeof self !== 'undefined' ? self : this);
