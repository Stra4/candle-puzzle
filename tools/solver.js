#!/usr/bin/env node
/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   Checks every level and every Sealed Room. None goes in without passing.

     node tools/solver.js            table of all levels, then the verdict
     node tools/solver.js too-tall   every solution of one level
     node tools/solver.js --trial    the rooms on trial, js/trial.js
     node tools/solver.js --md       the table for CLAUDE.md
     node tools/solver.js --plain    counts the solutions again without any shortcut (slower)

   It uses the same js/rules.js as the game, and js/solve.js, which the game uses for hints.
   "Effort" is how many steps a player who tries things at random, but sees at once when
   a position is lost, needs on average before the first solution. It is our difficulty number. */
const R = require('../js/rules.js');
const Solve = require('../js/solve.js');
const { LEVELS, CHAPTERS, ROOMS, ALL } = require('../js/levels.js');
const { TRIALS } = require('../js/trial.js');

// how many solutions a level may have, by chapter: many at first, few at the end
const BAND = [[3, 9], [3, 9], [3, 9], [3, 7], [2, 5], [1, 4]];
// what a Sealed Room may hold besides wax, water and holes, by its place: first the chain, then torches, then braziers
const roomHas = i => i < 2 ? '' : i < 5 ? 'LG' : i < 7 ? 'LGt' : 'LGtb';

function lint(l) {
  const bad = [], m = l.map, h = m.length, flat = m.join(''), count = c => flat.split(c).length - 1;
  const at = (x, y) => (m[y] || '')[x] || '#', wall = (x, y) => at(x, y) === '#';
  if (/[^#.@EodvLGtbp^_<>*]/.test(flat)) bad.push('unknown letter');
  if (m.some(r => r.length !== 7) || h > 10) bad.push('size over 7x10');
  if (m.some((r, y) => r[0] !== '#' || r[6] !== '#' || ((!y || y === h - 1) && r !== '#######'))) bad.push('open border');
  if (count('@') !== 1 || count('E') !== 1) bad.push('needs one start and one exit');
  if (count('*') !== (l.room ? 0 : 1)) bad.push(l.room ? 'a sealed room has no ember' : 'needs one ember');
  if (l.room && !l.trial && [...'LGtb'].some(c => count(c) && !roomHas(ROOMS.indexOf(l)).includes(c))) bad.push('something this sealed room should not have');
  if (count('p') && count('p') !== 2) bad.push('a passage has two ends');
  m.forEach((r, y) => [...r].forEach((c, x) => { // a draft must lead somewhere, and never over water
    const d = R.WIND[c]; if (!d) return;
    let n = 0; for (let a = x + d[0], b = y + d[1]; !wall(a, b) && at(a, b) !== 'v'; a += d[0], b += d[1], n++) if (at(a, b) === 'd') bad.push('water in the way of a draft');
    if (n < 2) bad.push('a draft that leads nowhere');
  }));
  if (count('G') && !count('L')) bad.push('gate without chain');
  m.forEach((r, y) => [...r].forEach((c, x) => {
    if (c !== 'v' && c !== 'G') return;
    const across = wall(x - 1, y) && wall(x + 1, y) && !wall(x, y - 1) && !wall(x, y + 1);
    const along = wall(x, y - 1) && wall(x, y + 1) && !wall(x - 1, y) && !wall(x + 1, y);
    if (!across && !along) bad.push('a hole or gate needs a wall on both sides');
  }));
  if (!l.hint || !l.name) bad.push('needs a name and a hint');
  return bad;
}

// plays a solution step by step with the real rules
function replay(l, s) {
  let st = R.start(l);
  for (const k of s.path) { const r = R.step(l, st, ...R.DIRS[k]); if (!r.state) return false; st = r.state; }
  return !!st.win && st.wax === s.wax && st.steps === s.steps && st.ember === s.ember;
}

// wax, water, chains, torches and braziers that no solution touches: they would only be decoration
function idle(l, list) {
  const left = new Set();
  l.map.forEach((row, y) => [...row].forEach((c, x) => { if ('odvLGtbp^_<>'.includes(c)) left.add(x + ',' + y); }));
  for (const s of list) { let st = R.start(l); for (const k of s.path) { st = R.step(l, st, ...R.DIRS[k]).state; for (const [x, y] of ['short', 'unlit'].includes(st.event) ? st.route.slice(0, -1) : st.route) left.delete(x + ',' + y); } }
  return [...left].map(p => { const [x, y] = p.split(','); return l.map[y][x] + ' at ' + p; });
}

// a room about a passage or a draft must need it: with plain floor in its place there is no solution
const without = l => Solve.all(Object.assign({}, l, { map: l.map.map(r => r.replace(/[p^_<>]/g, '.')) })).wins;

// the same count with no shortcuts at all
function plain(l) {
  let wins = 0;
  (function go(s) {
    for (const d of Object.values(R.DIRS)) { const n = R.step(l, s, d[0], d[1]).state; if (!n || n.dead) continue; if (n.win) wins++; else go(n); }
  })(R.start(l));
  return wins;
}

function check(l) {
  const bad = lint(l), r = Solve.all(l), out = { l, r, bad };
  if (!r.wins) { bad.push('NO SOLUTION'); return out; }
  const steps = r.list.map(s => s.steps), left = r.list.map(s => s.wax), [lo, hi] = l.trial ? [2, 6] : BAND[l.chapter];
  Object.assign(out, { steps, left, embers: r.list.filter(s => s.ember).length });
  if (!r.full) bad.push('too many positions');
  if (r.size > 3000) bad.push('too big for hints on a phone');
  if (!r.list.every(s => replay(l, s))) bad.push('a solution does not play back');
  if (r.wins < lo || r.wins > hi) bad.push(`${r.wins} solutions, chapter ${l.chapter + 1} wants ${lo}-${hi}`);
  if (Math.min(...steps) !== l.par) bad.push(`par is ${l.par}, fewest steps ${Math.min(...steps)}`);
  if (!out.embers && !l.room) bad.push('no solution takes the ember');
  const spare = idle(l, r.list); if (spare.length && !l.trap) bad.push('never used: ' + spare.join('; '));
  if (l.trial && (without(l) || !r.list.every(s => /[p^_<>]/.test(s.used)))) bad.push('can be solved without the new thing');
  if (l.easy && (Math.min(...left) < 2 || r.wins < 2)) bad.push('easy level without wax to spare');
  return out;
}

const range = a => { const lo = Math.min(...a), hi = Math.max(...a); return lo === hi ? '' + lo : lo + '-' + hi; };
const args = process.argv.slice(2), trial = args.includes('--trial'), one = [...ALL, ...TRIALS].find(l => l.id === args[0]);

if (one) {
  const { r, bad } = check(one);
  console.log(`${one.name}, wax ${one.wax}\n${one.map.join('\n')}`);
  for (const s of r.list) console.log(`${s.path.padEnd(32)} ${s.steps} steps, ${s.wax} wax left${s.ember ? ', with the ember' : ''}`);
  console.log(bad.length ? 'FAILED: ' + bad.join(', ') : 'PASSED');
  process.exit(bad.length ? 1 : 0);
}

const rows = (trial ? TRIALS : ALL).map(check), ids = new Set(), names = new Set();
for (const o of rows) {
  if (ids.has(o.l.id)) o.bad.push('id used twice'); ids.add(o.l.id);
  if (names.has(o.l.name)) o.bad.push('name used twice'); names.add(o.l.name);
}
// a chapter may start easy again, but inside it the effort must not drop by much
for (let i = 1; i < rows.length && !trial; i++) {
  const a = rows[i - 1], b = rows[i];
  if (a.l.chapter !== b.l.chapter) continue;
  if (b.r.effort < a.r.effort * .55) b.bad.push('much easier than the level before it');
  // the first six levels teach one thing each, and The Last Flame is the end of the story: they keep their places
  if (i > 6 && a.l !== CHAPTERS[a.l.chapter]?.levels[0] && i !== LEVELS.length - 1 && b.r.effort < a.r.effort - .5) b.bad.push('easier than the level before it');
}
if (args.includes('--plain')) for (const o of rows) { const n = plain(o.l); if (n !== o.r.wins) o.bad.push(`plain count says ${n}`); }

const md = args.includes('--md');
if (md) console.log('| # | Πίστα | Αρχή | Λύσεις | Βήματα | Κερί στο τέλος | Δυσκολία |\n|---|---|---|---|---|---|---|');
rows.forEach((o, i) => {
  const { l, r, bad } = o;
  if (md) return console.log(`| ${l.no} | ${l.name} | ${l.wax} | ${r.wins} | ${range(o.steps)} | ${range(o.left)} | ${Math.round(r.effort)} |`);
  if (!i || rows[i - 1].l.chapter !== l.chapter) console.log(`\n${l.trial ? 'On trial' : l.room ? 'Sealed Rooms' : CHAPTERS[l.chapter].name}\n` + '  #  level                  start  solutions  steps  wax left  with ember  effort');
  console.log([String(l.short || l.no).padStart(4) + ' ' + l.name.padEnd(22), String(l.wax).padStart(5), String(r.wins).padStart(9),
    (o.steps ? range(o.steps) : '-').padStart(7), (o.left ? range(o.left) : '-').padStart(8), String(o.embers || 0).padStart(10), r.effort.toFixed(0).padStart(9)].join(' ') + (bad.length ? '   FAILED: ' + bad.join(', ') : ''));
});
const failed = rows.filter(o => o.bad.length);
if (!md) console.log(failed.length ? `\n${failed.length} LEVELS FAILED` : trial ? `\nALL ${rows.length} ROOMS ON TRIAL PASSED` : `\nALL ${LEVELS.length} LEVELS AND ${ROOMS.length} SEALED ROOMS PASSED`);
process.exit(failed.length ? 1 : 0);
