/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   Looks for solutions. The game uses it for hints, tools/solver.js uses it to check the levels.
   Every step goes through the same checks as js/rules.js; it only skips positions that are plainly lost
   (the stairs or a dark torch walled off, or not enough wax left to walk there). */
(function (root) {
  const Rules = typeof module !== 'undefined' && module.exports ? require('./rules.js') : root.Rules;
  const { MAX, LUMP, DRIP } = Rules, KEYS = Object.keys(Rules.DIRS);

  // the map as a list of numbered floor tiles, each with its four neighbours (-1 = wall)
  const cache = new Map();
  function compile(level) {
    if (cache.has(level)) return cache.get(level);
    const at = new Map(), kind = [], xy = [];
    level.map.forEach((row, y) => [...row].forEach((c, x) => {
      if (c !== '#') { at.set(x + ',' + y, kind.length); kind.push(c === '@' ? '.' : c); xy.push([x, y]); }
    }));
    const next = xy.map(([x, y]) => KEYS.map(k => at.get((x + Rules.DIRS[k][0]) + ',' + (y + Rules.DIRS[k][1])) ?? -1));
    const ends = kind.flatMap((c, i) => c === 'p' ? [i] : []);
    const g = { at, kind, xy, next, exit: kind.indexOf('E'), n: kind.length,
      mate: kind.map((c, i) => c === 'p' ? ends.find(e => e !== i) ?? -1 : -1),   // the other end of a passage
      wind: kind.map(c => Rules.WIND[c] ? KEYS.findIndex(k => '' + Rules.DIRS[k] === '' + Rules.WIND[c]) : -1) }; // where a draft blows
    cache.set(level, g);
    return g;
  }

  /* Walks every path from a state. onWin(path, { wax, steps, ember, used }) is called for each solution.
     Returns  wins    how many solutions
              size    how many steps there are to try before everything is known
              effort  the steps an average player tries before the first solution, when they pick directions at
                      random, notice a plainly lost position at once and undo. This is our difficulty number.
              luck    the chance that random steps win without a single undo
              full    false if the limit was reached before the end */
  function walk(level, from, onWin, limit = 5e6) {
    const g = compile(level), { kind, next, mate, wind, n } = g;
    let covered = new Uint8Array(n);                 // hardened wax
    const gone = new Uint8Array(n), seen = new Int32Array(n), queue = new Int32Array(n), path = [];
    const chains = [], id = p => g.at.get(p[0] + ',' + p[1]);
    let stamp = 0, nodes = 0, full = true, used = '';
    from.trail.forEach(p => { covered[id(p)] = 1; });
    from.gone.forEach(p => { gone[id(p)] = 1; });
    kind.forEach((c, i) => { if (c === 'L') chains.push(i); });

    // plainly lost? flood the floor that is still free and look at what can be reached
    function lost(pos, wax, open, torches) {
      let gates = open, melt = false;
      for (;;) {
        stamp++; const free = q => q >= 0 && (melt || !covered[q]) && (kind[q] !== 'G' || gates); let head = 0, tail = 0, far = 0, edge = 1, dist = -1, lumps = 0, lights = 0, chain = false, hot = false;
        const reach = q => { // everything a draft or a passage may bring within the same step counts as equally near
          if (seen[q] === stamp) return;
          seen[q] = stamp; queue[tail++] = q;
          if (q === pos && !melt) return; // the one underfoot was used already, only a brazier makes it work again
          if (mate[q] >= 0 && free(mate[q])) reach(mate[q]);
          if (wind[q] >= 0) for (let r = next[q][wind[q]]; free(r) && kind[r] !== 'v'; r = next[r][wind[q]]) { reach(r); if (r === g.exit) break; }
        };
        reach(pos); edge = tail;
        while (head < tail) {
          if (head === edge) { far++; edge = tail; }
          const p = queue[head++], c = kind[p];
          if (p === g.exit) { if (dist < 0) dist = far; continue; }
          if (p !== pos || melt) { // the tile underfoot counts again only if the wax on it can melt
            if (c === 'L') chain = true;
            if (!gone[p]) { if (c === 'o') lumps++; else if (c === 't') lights++; else if (c === 'b') hot = true; }
          }
          for (const q of next[p]) if (free(q)) reach(q);
        }
        if (dist >= 0 && lights >= torches && dist <= wax - 1 + LUMP * lumps) return false;
        if (hot && !melt) { melt = true; continue; }     // a brazier can still open the old path
        if (chain && !gates) { gates = true; continue; } // so can the chain
        return true;
      }
    }

    // the same as Rules.route, on numbered tiles: the last one is where you stand
    function route(q, open, torches) {
      const way = [q], shut = r => covered[r] || way.includes(r);
      for (;;) {
        const at = way[way.length - 1], k = wind[at];
        if (mate[at] >= 0 && !shut(mate[at])) way.push(mate[at]);
        if (k < 0) return way;
        for (let r = next[at][k]; ; r = next[r][k]) {
          const c = kind[r];
          if (r < 0 || c === 'v' || (c === 'G' && !open) || (c === 'E' && torches) || shut(r)) return way;
          way.push(r);
          if (c !== '.' && c !== 'G' && !gone[r] && !(c === 'L' && open)) break;
        }
      }
    }

    function go(pos, wax, open, torches, ember, out) {
      let wins = 0, size = 0, effort = 0, luck = 0, legal = 0, good = 0, failed = 0;
      covered[pos] = 1;
      const tall = wax >= 11, mid = wax >= 6 && !tall;
      for (let k = 0; k < 4; k++) {
        let q = next[pos][k], c = kind[q];
        if (q < 0 || covered[q] || (c === 'v' && (tall || mid)) || (c === 'G' && !open) || (c === 'E' && torches)) continue;
        legal++;
        let way = null; // the tiles passed on a draft or a passage; the wax hardens on them too
        if (wind[q] >= 0 || mate[q] >= 0) { way = route(q, open, torches); q = way.pop(); c = kind[q]; }
        let w = wax - (c === 'd' ? DRIP : 1), o = open, t = torches, e = ember, took = false, old = null;
        const mark = used.length;
        if (w <= 0) continue;
        if (!full) break;
        if (++nodes > limit) { full = false; break; }
        path.push(k);
        if (way) for (const r of way) { covered[r] = 1; if (kind[r] !== '.') used += kind[r]; }
        if (c === 'E') {
          wins++; good++; effort += 1; size += 1; luck += 1;
          if (onWin) onWin(path.map(i => KEYS[i]).join(''), { wax: w, steps: from.steps + path.length, ember: e, used });
        } else {
          if (!gone[q]) {
            if (c === 'o') { w = Math.min(MAX, w + LUMP); took = true; }
            else if (c === '*') { e = took = true; }
            else if (c === 'b') { took = true; old = covered; covered = new Uint8Array(n); }
            else if (c === 't' && mid) { t--; took = true; }
          }
          if (c === 'L' && !open && tall) { o = true; used += 'L'; }
          if (took) { gone[q] = 1; used += c; } else if ('dvG'.includes(c)) used += c;
          if (lost(q, w, o, t)) { size += 1; failed += 1; }
          else {
            const r = {}; go(q, w, o, t, e, r);
            wins += r.wins; size += 1 + r.size; luck += r.luck;
            if (r.wins) { good++; effort += 1 + r.effort; } else failed += 1 + r.size;
          }
          if (took) gone[q] = 0;
          if (old) covered = old;
        }
        if (way) for (const r of way) covered[r] = 0;
        used = used.slice(0, mark);
        path.pop();
      }
      covered[pos] = 0;
      out.wins = wins; out.size = size; out.luck = legal ? luck / legal : 0;
      out.effort = good ? effort / good + failed / (good + 1) : size;
    }

    const out = {};
    if (from.win || from.dead || lost(g.at.get(from.x + ',' + from.y), from.wax, from.open, from.torches)) return { wins: 0, size: 0, effort: 0, luck: 0, full };
    go(g.at.get(from.x + ',' + from.y), from.wax, from.open, from.torches, from.ember, out);
    out.full = full; return out;
  }

  // every solution from a state, shortest first
  function all(level, from = Rules.start(level), limit) {
    const list = [], info = walk(level, from, (path, s) => { list.push(Object.assign({ path }, s)); }, limit);
    list.sort((a, b) => a.steps - b.steps || b.wax - a.wax);
    return Object.assign(info, { list });
  }

  /* A way to the stairs from here, or null if there is none.
     aim  'stairs'  avoids the ember and the shortest route when there is another way, so a hint helps you out
                    but does not hand you the extra flames
          'ember'   carries the ember out          'steps'  takes the fewest steps */
  function way(level, from, aim = 'stairs') {
    const { list } = all(level, from, 4e5), first = f => (list.find(f) || { path: null }).path;
    if (aim === 'ember') return first(s => s.ember);
    if (aim === 'steps') return first(s => s.steps <= level.par);
    const plain = s => s.ember === from.ember;
    return first(s => plain(s) && s.steps > level.par) || first(plain) || first(() => true);
  }

  const Solve = { compile, walk, all, way };
  if (typeof module !== 'undefined' && module.exports) module.exports = Solve;
  else root.Solve = Solve;
})(typeof self !== 'undefined' ? self : this);
