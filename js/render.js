/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   All drawing. Shapes, colours and the hero's proportions follow Candle Crypt.
   One tile is 48 units; the canvas covers the whole display and the room sits inside it. */
const Draw = (() => {
  const T = 48, cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const still = document.createElement('canvas'), dark = document.createElement('canvas'), dk = dark.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  // one look per chapter: the regions of Candle Crypt. wall and floor are [hue, saturation, lightness]
  const THEMES = {
    crypt: { wall: [280, 18, 14], floor: [312, 16, 25], back: '#120a16', dark: '7,3,12' },
    caverns: { wall: [32, 22, 13], floor: [35, 25, 23], back: '#140c06', dark: '8,5,2', deco: 'roots' },
    crystal: { wall: [203, 26, 14], floor: [201, 32, 25], back: '#071016', dark: '2,6,12', deco: 'crystal' },
    magma: { wall: [352, 30, 12], floor: [356, 34, 22], back: '#110406', dark: '12,2,4', deco: 'lava' },
    hollow: { wall: [158, 15, 12], floor: [150, 12, 22], back: '#07100c', dark: '3,9,7', deco: 'moss' },
    wind: { wall: [226, 13, 17], floor: [224, 12, 28], back: '#0d0f17', dark: '6,7,14', deco: 'cloth' },
    core: { wall: [18, 46, 13], floor: [26, 56, 25], back: '#180802', dark: '14,4,0', deco: 'core' },
    sealed: { wall: [338, 24, 12], floor: [330, 18, 22], back: '#12060d', dark: '10,2,8', deco: 'wax' }
  };
  let c = ctx, W = 0, H = 0, dpr = 1, stillKey = '', th = THEMES.crypt, fire = { o: '#ff8a1f', i: '#ffe9a0' };

  /* ---- helpers ---- */
  // roundRect is missing before Safari 16, so the corners are drawn by hand
  const box = (x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  };
  const rect = (x, y, w, h, r, col) => { c.fillStyle = col; box(x, y, w, h, r); c.fill(); };
  const circ = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const oval = (x, y, a, b, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
  const poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); };
  const line = (pts, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); };
  // a line over the floor; it breaks where a passage takes the candle to another place
  const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1.7 * T;
  const walk = (pts, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => c[i && near(p, pts[i - 1]) ? 'lineTo' : 'moveTo'](p[0], p[1])); c.stroke(); };
  const shadow = (x, y, r) => oval(x, y, r, r * 0.35, 'rgba(0,0,0,.4)');
  const flick = (now, k = 0) => calm.matches ? 0 : Math.sin(now * 22 + k * 5) * 1.2 + Math.sin(now * 9 + k * 3) * 0.8;
  const glow = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  // the same "random" number for the same place, so stones do not change between redraws
  const rnd = (x, y, k = 0) => { const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); };

  /* On a slow device draw fewer pixels instead of fewer frames. If that does not help (a phone that saves
     battery shows 30 frames a second whatever we do), go back one step and leave it there. */
  let thin = 1, sum = 0, n = 0, was = 0, settled = false;
  function pace(dt) {
    if (settled || dt > 0.3) return;
    if (++n > 8) sum += dt; // the first frames after a change do not count
    if (n < 60) return;
    const avg = sum / (n - 8), least = devicePixelRatio > 1.5 ? 0.5 : 0.75; n = sum = 0;
    if (was && avg > was * 0.85) { thin += 0.25; settled = true; }
    else if (avg < 0.024) was = 0;
    else if (thin > least) { was = avg; thin -= 0.25; }
    else settled = true;
  }

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1) * thin;
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (w === W && h === H) return;
    W = cv.width = still.width = w; H = cv.height = still.height = h;
    dark.width = Math.ceil(w / 4); dark.height = Math.ceil(h / 4); stillKey = '';
  }

  /* ---- stone ---- */
  function bricks(x0, y0, x1, y1, lift) {
    const [hu, sa, li] = th.wall;
    c.fillStyle = th.back; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let j = Math.floor(y0 / 16); j * 16 < y1; j++) for (let i = Math.floor(x0 / 32) - 1; i * 32 < x1; i++) {
      const bx = i * 32 + (j & 1 ? 16 : 0) + 1, a = Math.max(x0, bx), b = Math.min(x1, bx + 30), top = Math.max(y0, j * 16 + 1), end = Math.min(y1, j * 16 + 15);
      if (b <= a || end <= top) continue;
      c.fillStyle = `hsl(${hu + rnd(i, j) * 14},${sa + rnd(i, j, 1) * 8}%,${li + lift + rnd(i, j, 2) * 6}%)`;
      c.fillRect(a, top, b - a, end - top);
    }
  }

  // decoration of a region, only ever on wall tiles, so it is never mistaken for something in the puzzle
  // lo..hi is the part of the tile it may use: in the top and bottom row the rest is under the text
  function decorate(x, y, lo, hi) {
    const X = x * T, Y = y * T, r = k => rnd(x, y, 50 + k);
    c.lineCap = c.lineJoin = 'round';
    if (th.deco === 'roots') {
      if (r(0) < 0.4) for (let n = 0; n < 2; n++) {
        let px = X + 8 + r(1 + n) * 30, py = Y + lo; const pts = [[px, py]];
        for (let j = 0; j < 4; j++) { px += (r(5 + n * 5 + j) - 0.5) * 14; py += 7 + r(15 + n * 5 + j) * 5; pts.push([Math.max(X + 3, Math.min(X + 45, px)), Math.min(Y + hi, py)]); }
        line(pts, `rgb(${74 + r(3) * 26},${48 + r(4) * 14},26)`, 4.5 - n * 1.8);
      }
      if (r(9) < 0.3 && hi > 45) oval(X + 24, Y + 42, 15 + r(10) * 8, 4, 'rgba(126,158,70,.34)');
    }
    if (th.deco === 'crystal' && r(0) < 0.3 && hi > 45) {
      const col = ['#5fd3e8', '#7f9cff', '#a87fff'][Math.floor(r(1) * 3)], bx = X + 14 + r(2) * 20, by = Y + 45;
      for (const j of [-1, 1, 0]) {
        const h = 13 + r(4 + j) * 13, a = j * 0.42, tx = bx + j * 7 + Math.sin(a) * h, ty = by - Math.cos(a) * h, w = 4.6;
        poly([[bx + j * 7 - w, by], [tx, ty], [bx + j * 7 + w, by]], col); poly([[bx + j * 7, by], [tx, ty], [bx + j * 7 + w, by]], 'rgba(255,255,255,.35)');
      }
    }
    if (th.deco === 'moss') {
      if (r(0) < 0.34) for (let n = 0; n < 4; n++) { // hanging moss
        const px = X + 6 + n * 10 + r(1 + n) * 6, len = 8 + r(5 + n) * 20, end = Math.min(Y + hi - 3, Y + lo + len);
        line([[px, Y + lo], [px + (r(9 + n) - 0.5) * 5, (Y + lo + end) / 2], [px, end]], `rgb(${62 + r(13) * 20},${88 + r(14) * 18},58)`, 3.4 - n % 2);
      } else if (r(0) < 0.56 && hi > 45) for (let n = 0; n < 3; n++) { // pale mushrooms
        const px = X + 11 + n * 11 + r(20 + n) * 5, s = 3.4 + r(24 + n) * 3.4, py = Y + 44; line([[px, py], [px, py - s * 2]], '#b9ab90', 2.6);
        c.fillStyle = '#d8c7a4'; c.beginPath(); c.arc(px, py - s * 2, s, Math.PI, 0); c.fill(); oval(px - s * 0.3, py - s * 2.4, s * 0.3, s * 0.2, '#fff3d8');
      }
    }
    if (th.deco === 'cloth' && r(0) < 0.4 && hi - lo > 28) { // torn cloth on a nail, always blown to one side
      const px = X + 10 + r(1) * 6, py = Y + lo + 5, w = 9 + r(2) * 5, len = Math.min(28, hi - lo - 8), lean = 7 + r(3) * 9, at = (u, v) => [px + u * w + lean * v * v, py + v * len], col = ['#6f3f4a', '#5a5a78', '#75654a'][Math.floor(r(4) * 3)];
      poly([at(0, 0), at(1, 0), at(1, 0.5), at(1.1, 0.9), at(0.75, 0.72), at(0.55, 1), at(0.3, 0.76), at(0.05, 0.94), at(0, 0.5)], col);
      poly([at(0, 0), at(0.32, 0), at(0.32, 0.5), at(0.3, 0.76), at(0.05, 0.94), at(0, 0.5)], 'rgba(255,255,255,.09)'); line([at(-0.15, 0), at(1.15, 0)], '#2a2530', 2.6);
    }
    if (th.deco === 'wax' && r(0) < 0.42) { // old sealing wax that ran down the stone
      for (let n = 0; n < 3; n++) { const px = X + 9 + n * 12 + r(1 + n) * 6, end = Math.min(Y + hi - 5, Y + lo + 9 + r(5 + n) * 24); line([[px, Y + lo + 2], [px, end]], '#6d1420', 5); circ(px, end, 3.6, '#7e1a26'); circ(px - 1, end - 1, 1.1, '#b8434a'); }
    }
    if (th.deco === 'lava' || th.deco === 'core') {
      const core = th.deco === 'core';
      if (r(0) < (core ? 0.3 : 0.24)) {
        const fit = v => Math.max(Y + lo + 3, Math.min(Y + hi - 3, v)); let px = X + 6 + r(1) * 10, py = fit(Y + 8 + r(2) * 30); const pts = [[px, py]];
        for (let j = 0; j < 4; j++) { px += 5 + r(3 + j) * 6; py += (r(8 + j) - 0.5) * 20; pts.push([Math.min(X + 45, px), py = fit(py)]); }
        line(pts, core ? 'rgba(255,110,20,.25)' : 'rgba(255,80,20,.24)', 7); line(pts, core ? '#ff8a24' : '#ef5a16', 2.2);
      }
    }
  }

  function buildStill(level, sc, ox, oy) {
    c = still.getContext('2d');
    c.setTransform(sc, 0, 0, sc, ox, oy);
    bricks(-ox / sc, -oy / sc, (W - ox) / sc, (H - oy) / sc, 0);
    if (level) {
      const m = level.map, inside = (x, y) => (m[y] || '')[x] !== undefined, wallAt = (x, y) => !inside(x, y) || m[y][x] === '#';
      m.forEach((row, y) => [...row].forEach((k, x) => {
        const X = x * T, Y = y * T;
        if (k === '#') {
          if (x > 0 && y > 0 && x < row.length - 1 && y < m.length - 1) bricks(X, Y, X + T, Y + T, 5);
          return;
        }
        const [hu, sa, li] = th.floor;
        c.fillStyle = `hsl(${hu + rnd(x, y) * 10},${sa}%,${li + rnd(x, y, 3) * 4}%)`; c.fillRect(X, Y, T, T);
        c.strokeStyle = 'rgba(10,4,12,.5)'; c.lineWidth = 1.5; c.strokeRect(X, Y, T, T);
        for (let i = 0; i < 4; i++) // worn specks; no lines, they would read as arrows
          oval(X + 6 + rnd(x, y, 10 + i) * 36, Y + 6 + rnd(x, y, 20 + i) * 36, 1 + rnd(x, y, 30 + i) * 3, 1 + rnd(x, y, 40 + i) * 1.5, i % 2 ? 'rgba(10,4,12,.3)' : 'rgba(255,230,210,.05)');
      }));
      // only on the walls of the room itself: further out are the text and the buttons
      if (th.deco) m.forEach((row, y) => [...row].forEach((k, x) => { if (k === '#') decorate(x, y, y ? 1 : 17, y < m.length - 1 ? 46 : 31); }));
      // edges and shadows where stone meets floor
      m.forEach((row, y) => [...row].forEach((k, x) => {
        if (k === '#') return;
        const X = x * T, Y = y * T;
        if (wallAt(x, y - 1)) { c.fillStyle = 'rgba(0,0,0,.38)'; c.fillRect(X, Y, T, 11); }
        if (wallAt(x - 1, y)) { c.fillStyle = 'rgba(0,0,0,.24)'; c.fillRect(X, Y, 7, T); }
        c.fillStyle = '#0b060d';
        if (wallAt(x, y - 1)) c.fillRect(X - 3, Y - 3, T + 6, 4);
        if (wallAt(x, y + 1)) c.fillRect(X - 3, Y + T - 1, T + 6, 4);
        if (wallAt(x - 1, y)) c.fillRect(X - 3, Y - 3, 4, T + 6);
        if (wallAt(x + 1, y)) c.fillRect(X + T - 1, Y - 3, 4, T + 6);
      }));
    }
    c = ctx;
  }

  /* ---- things in the room ---- */
  const coal = (x, y, k, now) => { // an ember, as in Candle Crypt
    const f = calm.matches ? 0.9 : 0.75 + 0.25 * Math.sin(now * 6 + x);
    poly([[-6, 1], [-3, -5], [4, -5], [6.5, 0], [3, 5], [-4, 5]].map(p => [x + p[0] * k, y + p[1] * k]), '#3a140a');
    poly([[-4.4, 0.6], [-1.6, -3.8], [3.4, -3.2], [4.6, 0], [2, 3.4], [-3, 3.4]].map(p => [x + p[0] * k, y + p[1] * k]), `rgba(255,${100 + Math.round(60 * f)},40,${0.3 + 0.7 * f})`);
    circ(x + 0.5 * k, y - 0.5 * k, 1.7 * k, '#ffe38a');
  };
  const flameAt = (x, y, k, now, o = '#ff8a1f', i = '#ffe9a0') => { const f = flick(now, x); oval(x, y - 7 * k, 5.5 * k, (9 + f) * k, o); oval(x, y - 5 * k, 2.8 * k, (5 + f * 0.5) * k, i); };

  function thing(k, x, y, level, s, view, now) {
    const X = x * T + 24, Y = y * T + 24, height = Rules.tier(s.wax), move = !calm.matches, m = level.map;
    const here = t => t[0] === x && t[1] === y, used = (s.x === x && s.y === y) || s.trail.some(here), gone = s.gone.some(here);
    const side = (k === 'v' || k === 'G') && m[y][x - 1] !== '#'; // the way through goes left and right
    if (k === 'E') { // stairs down, under a stone lid until every torch is lit
      rect(X - 21, Y - 21, 42, 42, 6, '#b8902f'); rect(X - 17, Y - 17, 34, 34, 3, '#07030a');
      for (let i = 0; i < 4; i++) { c.fillStyle = ['#7d6678', '#655064', '#4c3b4c', '#332634'][i]; c.fillRect(X - 15 + i * 2.5, Y - 13 + i * 7.5, 30 - i * 5, 4.5); }
      const all = m.join('').split('t').length - 1;
      if (all && view.lid > 0.01) {
        c.save(); box(X - 17, Y - 17, 34, 34, 3); c.clip();
        const Z = Y + (1 - view.lid) * 36;
        rect(X - 17, Z - 17, 34, 34, 2, '#574856'); rect(X - 14, Z - 14, 28, 28, 2, '#41343f');
        for (let i = 0; i < all; i++) { // one mark per torch
          const mx = X + (i - (all - 1) / 2) * 10.5, k = [1.15, 0.92, 0.8][all - 1], lit = i < all - s.torches;
          if (lit) flameAt(mx, Z + 7, k, now); else { oval(mx, Z, 5.5 * k, 9 * k, '#1a1018'); oval(mx, Z + 2 * k, 2.8 * k, 5 * k, '#5d4d5a'); }
        }
        c.restore();
      }
    }
    if (k === 'v') { // low hole: its edge is warm when you fit
      const edge = height === Rules.SHORT ? '#ffb12e' : '#a48cb0';
      bricks(X - 24, Y - 24, X + 24, Y + 24, 5);
      if (side) {
        c.fillStyle = '#07030a'; c.fillRect(X - 25, Y - 1, 50, 24); c.fillStyle = 'rgba(255,230,210,.05)'; c.fillRect(X - 24, Y + 14, 48, 9);
        c.lineCap = 'round'; line([[X - 24, Y + 21], [X - 24, Y + 6], [X - 17, Y - 1], [X + 17, Y - 1], [X + 24, Y + 6], [X + 24, Y + 21]], edge, 3);
      } else {
        c.beginPath(); c.moveTo(X - 17, Y + 24); c.lineTo(X - 17, Y + 11); c.arc(X, Y + 11, 17, Math.PI, 0); c.lineTo(X + 17, Y + 24); c.closePath();
        c.fillStyle = '#07030a'; c.fill(); c.strokeStyle = edge; c.lineWidth = 3; c.stroke();
        c.fillStyle = '#0b060d'; c.fillRect(X - 24, Y - 25, 48, 3);
      }
    }
    if (k === 'G') { // gate
      c.save(); c.translate(X, Y); if (side) c.rotate(-Math.PI / 2);
      rect(-24, -24, 48, 48, 0, '#5e4a58'); rect(-20, -24, 40, 48, 0, '#120b14'); c.fillStyle = '#c79a56';
      const h = 48 - view.gate * 39;
      for (let i = 0; i < 4; i++) c.fillRect(-16.5 + i * 9.7, -24, 4, h);
      if (view.gate < 0.5) { c.fillRect(-20, -11, 40, 4); c.fillRect(-20, 8, 40, 4); }
      c.restore();
    }
    if (k === 'L') { // chain: bright when you can reach it
      const lit = !s.open && height === Rules.TALL, col = s.open ? '#6f6068' : lit ? '#ffcf6a' : '#b08c50', cx = X + 14;
      const sway = lit && move ? Math.sin(now * 2.2) * 1.5 : 0;
      c.strokeStyle = col; c.lineWidth = 2.8;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(cx + sway * i / 4, Y - 23 + i * 8.5, i % 2 ? 1.6 : 3.4, 5.4, 0, 0, 7); c.stroke(); }
      c.beginPath(); c.arc(cx + sway, Y + 14, 6.5, 0, 7); c.stroke();
    }
    if (k === 't') { // torch: its bowl is warm when you are the right height, and it always smoulders a little
      const near = !gone && height === Rules.MEDIUM, tx = X + 14;
      oval(tx, Y + 20, 9, 3.4, 'rgba(0,0,0,.45)'); rect(tx - 7, Y + 15, 14, 5, 2, '#4a3c47'); rect(tx - 2.7, Y - 7, 5.4, 23, 1, '#7a5230'); rect(tx - 2.7, Y - 7, 2, 23, 0, '#b08048');
      if (gone) flameAt(tx, Y - 9, 1.2, now);
      poly([[tx - 9, Y - 12], [tx + 9, Y - 12], [tx + 5, Y - 2], [tx - 5, Y - 2]], '#54444f');
      c.lineCap = 'round'; line([[tx - 9, Y - 12], [tx + 9, Y - 12]], gone ? '#e09a3a' : near ? '#ffcf6a' : '#a48cb0', 3);
      if (!gone) circ(tx, Y - 16, near ? 3.2 : 2.2, `rgba(255,${near ? 177 : 120},46,${(near ? 0.95 : 0.6) + (move ? Math.sin(now * 3 + x) * (near ? 0.05 : 0.2) : 0)})`);
    }
    if (k === 'b') { // brazier: burning until you use it, then only ash
      oval(X, Y + 15, 19, 7, 'rgba(0,0,0,.45)');
      for (const d of [-1, 1]) line([[X + d * 10, Y + 9], [X + d * 14, Y + 18]], '#2b2128', 3.4);
      oval(X, Y + 7, 19, 10, '#241a22'); oval(X, Y + 4, 19, 9, '#4d3d49'); oval(X, Y + 4, 15.5, 6.6, gone ? '#1c161b' : '#5a1c08');
      if (gone) for (const [a, b, r] of [[-8, 4, 3], [0, 6, 3.6], [7, 3, 3], [-2, 1, 2.6]]) oval(X + a, Y + b, r, r * 0.6, '#6f646c');
      else {
        for (const [a, b, r] of [[-9, 4, 3.4], [-3, 7, 3.6], [5, 6, 3.4], [10, 3, 2.8]]) { oval(X + a, Y + b, r, r * 0.7, '#ff7a1c'); oval(X + a, Y + b - 0.6, r * 0.5, r * 0.35, '#ffd36a'); }
        flameAt(X - 8, Y + 2, 0.8, now); flameAt(X + 8, Y + 1, 0.8, now + 1); flameAt(X, Y + 4, 1.15, now + 2);
      }
    }
    if (k === '*' && !gone) { // the ember you may carry out
      const b = move ? Math.sin(now * 3 + x) * 2 : 0;
      shadow(X, Y + 13, 9); glow(X, Y + b, 22, '255,140,50', 0.55); coal(X, Y + b, 1.35, now);
    }
    if (k === 'o' && !gone) { // wax lump
      const b = move ? Math.sin(now * 3 + x) * 1.5 : 0;
      shadow(X, Y + 14, 13); oval(X, Y + 11, 13, 4, '#cdb88f'); rect(X - 11, Y - 8 + b, 22, 19 - b, 6, '#f3e6cc'); rect(X + 4, Y - 8 + b, 5, 12, 2.5, '#dcc8a4'); rect(X - 8, Y - 5 + b, 3, 10, 1.5, '#fffaf0');
      c.fillStyle = '#7a3f0c'; c.font = '700 13px "Alegreya SC",Georgia,serif'; c.textAlign = 'center'; c.fillText('+6', X, Y + 6 + b);
    }
    if (k === 'd' && !used) { // water drop
      oval(X, Y + 13, 17, 6, '#28587a'); oval(X - 3, Y + 12, 9, 2.6, '#4f93bd');
      const p = move ? (now * 0.8 + x * 0.3) % 1 : 0.55, dy = Y - 20 + p * 30;
      c.fillStyle = '#8fd4f5'; c.beginPath(); c.moveTo(X, dy - 9); c.quadraticCurveTo(X + 8, dy + 3, X, dy + 6); c.quadraticCurveTo(X - 8, dy + 3, X, dy - 9); c.fill();
    }
  }

  /* ---- the secret passage and the draft: both lie in the floor, so hardened wax can cover them ---- */
  function passage(x, y, now) { // a well with a ring of stones; the same light burns in both ends
    const X = x * T + 24, Y = y * T + 24, a = calm.matches ? 0.8 : 0.72 + 0.2 * Math.sin(now * 1.8);
    oval(X, Y + 2, 22, 20, 'rgba(0,0,0,.45)'); oval(X, Y, 21.5, 19.5, '#2a2430');
    for (let i = 0; i < 9; i++) { // ring of stones
      const p = i / 9 * Math.PI * 2, q = (i + 0.84) / 9 * Math.PI * 2, at = (t, k) => [X + Math.cos(t) * 21 * k, Y + Math.sin(t) * 19 * k], m = (p + q) / 2;
      poly([at(p, 1), at(m, 1.04), at(q, 1), at(q, 0.72), at(m, 0.74), at(p, 0.72)], `hsl(165,9%,${36 + rnd(i, 3) * 12}%)`);
    }
    oval(X, Y, 14.6, 13.2, '#03100d'); glow(X, Y + 1, 15, '80,230,175', 0.55 * a);
    c.strokeStyle = `rgba(128,244,196,${a})`; c.lineWidth = 2; c.lineCap = 'round';
    const spin = calm.matches ? 0 : now * 0.7;
    for (const k of [0, 1]) { c.beginPath(); for (let i = 0; i <= 14; i++) { const t = spin + k * Math.PI + i * 0.24, r = 1.5 + i * 0.72; c[i ? 'lineTo' : 'moveTo'](X + Math.cos(t) * r, Y + Math.sin(t) * r * 0.9); } c.stroke(); }
  }
  function link(a, b, now) { // motes on their way from one end to the other: these two belong together
    const p = [a[0] * T + 24, a[1] * T + 24], q = [b[0] * T + 24, b[1] * T + 24], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const bend = Math.min(34, len * 0.22), mx = (p[0] + q[0]) / 2 - (q[1] - p[1]) / len * bend * 2, my = (p[1] + q[1]) / 2 + (q[0] - p[0]) / len * bend * 2, n = Math.round(len / 13);
    for (let i = 0; i < n; i++) {
      const t = ((i + (calm.matches ? 0.5 : now * 0.55)) / n) % 1, u = 1 - t, edge = Math.min(1, Math.min(t, u) * len / 26);
      circ(u * u * p[0] + 2 * u * t * mx + t * t * q[0], u * u * p[1] + 2 * u * t * my + t * t * q[1], 1.9, `rgba(128,244,196,${0.62 * edge})`);
    }
  }
  function draft(k, x, y) { // a grate, with the way it blows cut into the stone
    const X = x * T + 24, Y = y * T + 24, d = Rules.WIND[k];
    rect(X - 21, Y - 21, 42, 42, 5, '#1c2a33'); rect(X - 19, Y - 19, 38, 38, 4, '#33454f'); rect(X - 16, Y - 16, 32, 32, 3, '#0d161c');
    c.save(); c.translate(X, Y); c.rotate(Math.atan2(d[1], d[0])); c.lineJoin = c.lineCap = 'round';
    for (const i of [-1, 0, 1]) line([[i * 9 - 4, -9], [i * 9 + 4.5, 0], [i * 9 - 4, 9]], ['#6f97a8', '#a5cbd9', '#e2f6fc'][i + 1], 3.4);
    c.restore();
  }
  // where a draft takes you from here: moving air along the way, and corners round the tile where you will stand
  function blow(way, now) {
    const pts = way.map(([x, y]) => [x * T + 24, y * T + 24]), end = pts[pts.length - 1], move = !calm.matches;
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]]; if (!near(a, b)) continue;
      const dx = (b[0] - a[0]) / T, dy = (b[1] - a[1]) / T;
      for (let j = 0; j < 3; j++) {
        const t = ((move ? now * 1.5 : 0.4) + j * 0.37 + i * 0.21) % 1, s = (j - 1) * 11, at = v => [a[0] + dx * v * T - dy * s, a[1] + dy * v * T + dx * s];
        c.lineCap = 'round'; line([at(Math.max(0, t - 0.34)), at(t)], `rgba(205,236,246,${0.62 * Math.sin(Math.PI * t) + 0.08})`, 2.2);
      }
    }
    const r = 20 + (move ? Math.sin(now * 3) * 1.2 : 0);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const [w, col] of [[5, 'rgba(6,12,16,.6)'], [2.6, '#cdeaf4']])
      line([[end[0] + sx * r, end[1] + sy * (r - 9)], [end[0] + sx * r, end[1] + sy * r], [end[0] + sx * (r - 9), end[1] + sy * r]], col, w);
  }

  // hardened wax: one poured line with a puddle on every tile you left
  function trail(cells, hx, hy) {
    if (!cells.length) return;
    c.lineCap = c.lineJoin = 'round';
    for (const [w, col, off] of [[17, '#9a8564', 5], [16, '#dfcca6', 2]]) {
      walk([...cells.map(([x, y]) => [x * T + 24, y * T + 25 + off]), [hx, hy + 5 + off]], col, w);
    }
    for (const [x, y] of cells) {
      const X = x * T + 24, Y = y * T + 26, a = 17 + rnd(x, y, 8) * 3;
      oval(X, Y + 3, a, 14, '#9a8564'); oval(X, Y, a, 14, '#e6d5b2'); oval(X - 5, Y - 4, 7, 3.4, '#fff6e2');
      circ(X + 15, Y + 11, 3 + rnd(x, y, 9) * 2, '#e6d5b2'); circ(X - 16, Y + 9, 2.5, '#e6d5b2');
    }
  }

  // a hint: a line of light over the next steps
  function guide(cells, hx, hy, now) {
    const pts = [[hx, hy + 6], ...cells.map(([x, y]) => [x * T + 24, y * T + 28])], end = pts[pts.length - 1];
    c.lineCap = c.lineJoin = 'round'; walk(pts, 'rgba(20,8,4,.55)', 9);
    c.setLineDash([1, 12]); c.lineDashOffset = calm.matches ? 0 : -now * 26; walk(pts, '#ffcf6a', 6.5); c.setLineDash([]);
    circ(end[0], end[1], 10, 'rgba(20,8,4,.55)'); flameAt(end[0], end[1] + 6, 1, now);
  }

  // the Candle Crypt hero; its height is the wax it has left
  function hero(x, y, wax, face, now, dead) {
    const h = 7 + wax * 2.1, b = y + 15, t = b - h, k = 0.78 + wax / 45, f = flick(now);
    const o = fire.o || `hsl(${now * 60 % 360},95%,58%)`, i = fire.i || `hsl(${(now * 60 + 40) % 360},100%,85%)`;
    shadow(x, b, 15); oval(x, b - 1, 13, 4, '#dcc8a4');
    rect(x - 10, t, 20, h, 5, '#f3e6cc'); rect(x + 3, t, 5, Math.min(h * 0.55, 14), 2.5, '#dcc8a4'); rect(x - 7, t + 3, 3, Math.max(2, h - 9), 1, '#fffaf0');
    const ey = t + Math.min(11, h * 0.5);
    circ(x - 4 + face[0] * 2.5, ey + face[1] * 1.5, 2.4, '#2a1520'); circ(x + 4 + face[0] * 2.5, ey + face[1] * 1.5, 2.4, '#2a1520');
    line([[x, t], [x, t - 4]], '#3a2a20', 2);
    if (dead) for (let n = 0; n < 4; n++) circ(x + Math.sin(now * 2 + n) * 4, t - 9 - n * 8, 3 + n, `rgba(180,170,190,${0.4 - n * 0.08})`);
    else { if (fire.halo) oval(x, t - 11 * k, 7.5 * k, (11.5 + f) * k, fire.halo); oval(x, t - 11 * k, 5.5 * k, (9 + f) * k, o); oval(x, t - 9 * k, 2.8 * k, (5 + f * 0.5) * k, i); }
    return t - 9 * k;
  }

  /* ---- light: gets smaller with the candle, but the room always stays faintly visible ---- */
  // spots are { x, y, r, k: how much of the dark they lift, a: warm glow }, in screen pixels
  function light(spots, base) {
    const q = dark.width / W;
    dk.setTransform(1, 0, 0, 1, 0, 0); dk.globalCompositeOperation = 'source-over'; dk.clearRect(0, 0, dark.width, dark.height);
    dk.fillStyle = `rgba(${th.dark},${base})`; dk.fillRect(0, 0, dark.width, dark.height);
    dk.globalCompositeOperation = 'destination-out';
    for (const { x, y, r, k = 1 } of spots) {
      const g = dk.createRadialGradient(x * q, y * q, 0, x * q, y * q, r * q);
      g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(0.55, `rgba(0,0,0,${k * 0.85})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      dk.fillStyle = g; dk.fillRect((x - r) * q, (y - r) * q, 2 * r * q, 2 * r * q);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(dark, 0, 0, W, H);
    for (const { x, y, r, a } of spots) if (a) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,160,60,${a})`); g.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }

  function backdrop(key, level, sc, ox, oy) {
    const k = [key, sc, ox, oy].join();
    if (k !== stillKey) { buildStill(level, sc, ox, oy); stillKey = k; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(still, 0, 0); ctx.setTransform(sc, 0, 0, sc, ox, oy);
  }

  // where a level sits on the display: scale and corner, in canvas pixels
  function place(level, slot) {
    const w = level.map[0].length, h = level.map.length;
    // the outer wall is only half needed, the stone goes on to the edges of the display
    const sc = Math.min(slot.width * dpr / ((w - 1.6) * T), slot.height * dpr / ((h - 1.5) * T), 2.2 * dpr);
    return { sc, ox: Math.round((slot.left + slot.width / 2) * dpr - w * T * sc / 2), oy: Math.round((slot.top + slot.height / 2) * dpr - h * T * sc / 2) };
  }
  // a point of the page, measured in tiles
  function tileAt(level, slot, px, py) { const { sc, ox, oy } = place(level, slot); return [(px * dpr - ox) / sc / T, (py * dpr - oy) / sc / T]; }

  /* view: { px, py, wax, face, shake, parts, gate, lid, ghost } are the smoothed values, s is the real state */
  function room(level, s, slot, view, now, flame, hint) {
    th = THEMES[level.look] || THEMES.crypt; fire = flame || fire;
    const { sc, ox, oy } = place(level, slot), move = !calm.matches;
    backdrop(level.id, level, sc, ox, oy);
    const each = (kinds, fn) => level.map.forEach((row, y) => [...row].forEach((k, x) => { if (kinds.includes(k)) fn(k, x, y); }));
    const put = (k, x, y) => thing(k, x, y, level, s, view, now);
    each('vGb', put);
    const taken = (x, y) => (s.x === x && s.y === y) || s.trail.some(t => t[0] === x && t[1] === y), ends = [], ways = [];
    each('p', (k, x, y) => { passage(x, y, now); if (!taken(x, y)) ends.push([x, y]); });
    each('^_<>', (k, x, y) => { draft(k, x, y); if (!taken(x, y) && !s.win) ways.push(Rules.route(level, s, x, y)); });
    const hx = view.px * T + 24 + (move ? Math.sin(view.shake * 18) * 4 * view.shake : 0), hy = view.py * T + 24;
    if (view.ghost) { c.globalAlpha = view.ghost.a; const l = view.ghost.cells, e = l[l.length - 1]; trail(l, e[0] * T + 24, e[1] * T + 24); c.globalAlpha = 1; for (const [x, y] of l) glow(x * T + 24, y * T + 26, 26, '255,120,30', 0.55 * view.ghost.a); }
    trail(s.trail, view.sink ? -1e4 : hx, hy); // not over the well while the candle goes down
    if (hint) guide(hint, hx, hy, now);
    each('EdoLt*', put);
    if (ends.length === 2) link(ends[0], ends[1], now);
    if (!view.trip) for (const way of ways) blow(way, now);
    // halfway through a passage the candle is out of sight: it sinks into one end and rises from the other
    const sink = view.sink || 0; let fy = hy;
    if (sink) { c.save(); c.beginPath(); c.rect(hx - 40, hy - 90, 80, 106); c.clip(); fy = hero(hx, hy + sink * (18 + view.wax * 2.4 + 24), view.wax, view.face, now, s.dead); c.restore(); }
    else fy = hero(hx, hy, view.wax, view.face, now, s.dead);
    if (s.ember && !s.dead && !sink) { glow(hx + 15, hy + 9, 13, '255,140,50', 0.5); coal(hx + 15, hy + 9, 0.85, now); }
    const at = (x, y, r, k, a) => ({ x: ox + x * sc, y: oy + y * sc, r: r * sc, k, a }), pulse = 1 + (move ? Math.sin(now * 9) * 0.015 : 0);
    const spots = [at(hx, fy, s.dead ? 30 : (70 + view.wax * 14) * pulse, 1, s.dead ? 0 : 0.24)];
    each('tb*p^_<>', (k, x, y) => {
      const gone = s.gone.some(t => t[0] === x && t[1] === y), X = x * T + 24, Y = y * T + 24;
      if (k === 't' && gone) spots.push(at(X + 14, Y - 14, 105 * pulse, 0.85, 0.2));
      if (k === 'b' && !gone) spots.push(at(X, Y, 80 * pulse, 0.8, 0.2));
      if (k === '*' && !gone) spots.push(at(X, Y, 40, 0.6, 0));
      if ('p^_<>'.includes(k) && !taken(x, y)) spots.push(at(X, Y, 46, 0.6, 0));
    });
    light(spots, 0.5);
    ctx.setTransform(sc, 0, 0, sc, ox, oy);
    for (const p of view.parts) circ(p.x * T + 24, p.y * T + 10, p.r || 1.8, p.col || '#ffb12e');
  }

  // gap is the free part of the page between the name and the buttons
  function title(now, flame, gap) {
    th = THEMES.crypt; fire = flame || fire;
    const w = gap.width * dpr, h = gap.height * dpr, sc = Math.max(0.5, Math.min(W > H ? H / 190 : H / 320, h / 96, w / 62)); // never 0: in a tiny window there is no free part
    const cx = Math.round((gap.left + gap.width / 2) * dpr), fy = Math.round((gap.top + gap.height / 2) * dpr + 13 * sc);
    backdrop('title', null, sc, cx, fy);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(-cx / sc, 15, W / sc, H);
    for (const [x, r] of [[-15, 9], [14, 7], [3, 15]]) { oval(x, 17, r, 4, '#a08c6c'); oval(x, 15, r, 4, '#e6d5b2'); }
    const top = hero(0, 0, 15, [calm.matches ? 0 : Math.sin(now * 0.7) * 0.8, 0], now);
    light([{ x: cx, y: fy + top * sc, r: 190 * sc, a: 0.3 }], 0.82);
  }

  // level select and anything else without a room
  function wall(now) {
    th = THEMES.crypt;
    backdrop('wall', null, 1.5 * dpr, 0, 0);
    light([{ x: W / 2, y: 0, r: Math.max(W, H) * 0.9 * (1 + (calm.matches ? 0 : Math.sin(now * 9) * 0.01)), a: 0.12 }], 0.6);
  }

  return { resize, pace, room, title, wall, tileAt, calm };
})();
