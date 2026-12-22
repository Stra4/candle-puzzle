#!/usr/bin/env node
/* Candle Crypt: Melt — level checker.
   node tools/solver.js            check every level (exit code 1 if one fails)
   node tools/solver.js cold-drop  one level, with every solution (max 40) written out as moves
   It walks EVERY possible path with the real rules from js/rules.js, so the counts are exact. */
const Rules = require('../js/rules.js');

function solve(level) {
  const out = { solutions: [], dead: 0, stuck: 0, luck: 0 };
  // luck: the chance that random legal moves win. A rough measure of how forgiving the level is.
  (function walk(s, path, used, chance) {
    const next = [];
    for (const [k, d] of Object.entries(Rules.DIRS)) {
      const r = Rules.step(level, s, d[0], d[1]);
      if (r.state) next.push([k, r.state]);
    }
    if (!next.length) { out.stuck++; return; }
    for (const [k, n] of next) {
      const p = chance / next.length, c = Rules.cell(level, n.x, n.y);
      if (n.dead) { out.dead++; continue; }
      if (n.win) { out.solutions.push({ path: path + k, wax: n.wax, used }); out.luck += p; continue; }
      walk(n, path + k, 'odvLG'.includes(c) ? used + (n.event === 'short' ? '(L)' : c) : used, p);
    }
  })(Rules.start(level), '', '', 1);
  out.solutions.sort((a, b) => a.path.length - b.path.length || b.wax - a.wax);
  return out;
}

function problems(level, r) {
  const bad = [], all = level.map.join(''), count = c => all.split(c).length - 1, w = level.map[0].length;
  if (count('@') !== 1) bad.push('needs exactly one start');
  if (count('E') !== 1) bad.push('needs exactly one exit');
  if (/[^#.@EodvLG]/.test(all)) bad.push('unknown letter in the map');
  if (level.map.some(row => row.length !== w)) bad.push('rows have different widths');
  if (level.map.some((row, y) => row[0] !== '#' || row[w - 1] !== '#' || ((y === 0 || y === level.map.length - 1) && /[^#]/.test(row)))) bad.push('the border is not all wall');
  if (w > 7 || level.map.length > 10) bad.push('bigger than 7x10, too small to read on a phone');
  if (!(level.wax >= 1 && level.wax <= Rules.MAX)) bad.push('start wax out of range');
  level.map.forEach((row, y) => [...row].forEach((c, x) => {
    if ('vG'.includes(c) && (row[x - 1] !== '#' || row[x + 1] !== '#')) bad.push('a hole or gate needs wall left and right (it is drawn facing up/down)');
  }));
  if (count('G') && !count('L')) bad.push('gate without a chain');
  if (!r.solutions.length) bad.push('CANNOT BE SOLVED');
  if (level.easy) {
    if (r.solutions.length < 2) bad.push('easy level with only one solution');
    if (r.solutions.some(s => s.wax < 2) || !r.solutions.some(s => s.wax >= 3)) bad.push('easy level without wax to spare');
  }
  return bad;
}

module.exports = { solve, problems };

if (require.main === module) {
  const LEVELS = require('../js/levels.js'), only = process.argv[2];
  const range = a => { const lo = Math.min(...a), hi = Math.max(...a); return lo === hi ? '' + lo : lo + '-' + hi; };
  let failed = 0;
  if (new Set(LEVELS.map(l => l.id)).size !== LEVELS.length) { console.log('FAIL: two levels share an id'); failed++; }
  if (only && !LEVELS.some(l => l.id === only)) { console.log('No level with id ' + only); process.exit(1); }
  console.log(' #  level             start  solutions  steps   wax left  luck     dead ends');
  LEVELS.forEach((l, i) => {
    if (only && l.id !== only) return;
    const r = solve(l), bad = problems(l, r), S = r.solutions;
    console.log([String(i + 1).padStart(2), (l.name + (l.easy ? ' *' : '')).padEnd(17), String(l.wax).padEnd(6), String(S.length).padEnd(10),
      (S.length ? range(S.map(s => s.path.length)) : '-').padEnd(7), (S.length ? range(S.map(s => s.wax)) : '-').padEnd(9),
      ((r.luck * 100).toFixed(2) + '%').padEnd(8), r.dead + r.stuck].join('  ').replace(/^(..  .{17})  /, '$1 '));
    for (const b of bad) { console.log('    FAIL: ' + b); failed++; }
    if (only) S.slice(0, 40).forEach(s => console.log('    ' + s.path + '  wax ' + s.wax + '  uses ' + (s.used || '-')));
  });
  console.log(failed ? '\nFAILED: ' + failed : '\nALL LEVELS PASSED   (* = easy: more than one solution, wax to spare)');
  process.exit(failed ? 1 : 0);
}
