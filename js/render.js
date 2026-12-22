/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   All drawing. Shapes, colours and the hero's proportions follow Candle Crypt.
   One tile is 48 units; the canvas covers the whole display and the room sits inside it. */
const Draw = (() => {
  const T = 48, cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const still = document.createElement('canvas'), dark = document.createElement('canvas'), dk = dark.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  let c = ctx, W = 0, H = 0, dpr = 1, stillKey = '';

  /* ---- helpers ---- */
  const rect = (x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const circ = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const oval = (x, y, a, b, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
  const shadow = (x, y, r) => oval(x, y, r, r * 0.35, 'rgba(0,0,0,.4)');
  // the same "random" number for the same place, so stones do not change between redraws
  const rnd = (x, y, k = 0) => { const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); };

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (w === W && h === H) return;
    W = cv.width = still.width = w; H = cv.height = still.height = h;
    dark.width = Math.ceil(w / 4); dark.height = Math.ceil(h / 4); stillKey = '';
  }

  /* ---- stone ---- */
  function bricks(x0, y0, x1, y1, lift) {
    c.fillStyle = '#120a16'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let j = Math.floor(y0 / 16); j * 16 < y1; j++) for (let i = Math.floor(x0 / 32) - 1; i * 32 < x1; i++) {
      const bx = i * 32 + (j & 1 ? 16 : 0) + 1, a = Math.max(x0, bx), b = Math.min(x1, bx + 30);
      if (b <= a) continue;
      c.fillStyle = `hsl(${280 + rnd(i, j) * 14},${18 + rnd(i, j, 1) * 8}%,${14 + lift + rnd(i, j, 2) * 6}%)`;
      c.fillRect(a, j * 16 + 1, b - a, 14);
    }
  }

  function buildStill(level, sc, ox, oy) {
    c = still.getContext('2d');
    c.setTransform(sc, 0, 0, sc, ox, oy);
    bricks(-ox / sc, -oy / sc, (W - ox) / sc, (H - oy) / sc, 0);
    if (level) {
      const m = level.map, wallAt = (x, y) => (m[y] || '')[x] === undefined || m[y][x] === '#';
      m.forEach((row, y) => [...row].forEach((k, x) => {
        const X = x * T, Y = y * T;
        if (k === '#') {
          if (x > 0 && y > 0 && x < row.length - 1 && y < m.length - 1) bricks(X, Y, X + T, Y + T, 5);
          return;
        }
        c.fillStyle = `hsl(${312 + rnd(x, y) * 12},16%,${25 + rnd(x, y, 3) * 4}%)`; c.fillRect(X, Y, T, T);
        c.strokeStyle = 'rgba(10,4,12,.5)'; c.lineWidth = 1.5; c.strokeRect(X, Y, T, T);
        for (let i = 0; i < 4; i++) { // worn specks; no lines, they would read as arrows
          c.fillStyle = i % 2 ? 'rgba(10,4,12,.3)' : 'rgba(255,230,210,.05)';
          c.beginPath(); c.ellipse(X + 6 + rnd(x, y, 10 + i) * 36, Y + 6 + rnd(x, y, 20 + i) * 36, 1 + rnd(x, y, 30 + i) * 3, 1 + rnd(x, y, 40 + i) * 1.5, 0, 0, 7); c.fill();
        }
      }));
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
  function thing(k, x, y, s, now) {
    const X = x * T + 24, Y = y * T + 24, height = Rules.tier(s.wax), move = !calm.matches;
    const used = (s.x === x && s.y === y) || s.trail.some(t => t[0] === x && t[1] === y);
    if (k === 'E') { // stairs down
      rect(X - 21, Y - 21, 42, 42, 6, '#b8902f'); rect(X - 17, Y - 17, 34, 34, 3, '#07030a');
      for (let i = 0; i < 4; i++) { c.fillStyle = ['#7d6678', '#655064', '#4c3b4c', '#332634'][i]; c.fillRect(X - 15 + i * 2.5, Y - 13 + i * 7.5, 30 - i * 5, 4.5); }
    }
    if (k === 'v') { // low hole: its edge is warm when you fit
      const fits = height === Rules.SHORT;
      bricks(X - 24, Y - 24, X + 24, Y + 24, 5);
      c.beginPath(); c.moveTo(X - 17, Y + 24); c.lineTo(X - 17, Y + 11); c.arc(X, Y + 11, 17, Math.PI, 0); c.lineTo(X + 17, Y + 24); c.closePath();
      c.fillStyle = '#07030a'; c.fill(); c.strokeStyle = fits ? '#ffb12e' : '#a48cb0'; c.lineWidth = 3; c.stroke();
      c.fillStyle = '#0b060d'; c.fillRect(X - 24, Y - 25, 48, 3);
    }
    if (k === 'G') { // gate
      rect(X - 24, Y - 24, 48, 48, 0, '#5e4a58'); rect(X - 20, Y - 24, 40, 48, 0, '#120b14'); c.fillStyle = '#c79a56';
      const h = s.open ? 9 : 48;
      for (let i = 0; i < 4; i++) c.fillRect(X - 16.5 + i * 9.7, Y - 24, 4, h);
      if (!s.open) { c.fillRect(X - 20, Y - 11, 40, 4); c.fillRect(X - 20, Y + 8, 40, 4); }
    }
    if (k === 'L') { // chain: bright when you can reach it
      const lit = !s.open && height === Rules.TALL, col = s.open ? '#6f6068' : lit ? '#ffcf6a' : '#b08c50', cx = X + 14;
      const sway = lit && move ? Math.sin(now * 2.2) * 1.5 : 0;
      c.strokeStyle = col; c.lineWidth = 2.8;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(cx + sway * i / 4, Y - 23 + i * 8.5, i % 2 ? 1.6 : 3.4, 5.4, 0, 0, 7); c.stroke(); }
      c.beginPath(); c.arc(cx + sway, Y + 14, 6.5, 0, 7); c.stroke();
    }
    if (k === 'o' && !used) { // wax lump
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

  // hardened wax: one poured line with a puddle on every tile you left
  function trail(s, hx, hy) {
    if (!s.trail.length) return;
    c.lineCap = c.lineJoin = 'round';
    for (const [w, col, off] of [[17, '#9a8564', 5], [16, '#dfcca6', 2]]) {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath();
      s.trail.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * T + 24, y * T + 25 + off)); c.lineTo(hx, hy + 5 + off); c.stroke();
    }
    for (const [x, y] of s.trail) {
      const X = x * T + 24, Y = y * T + 26, a = 17 + rnd(x, y, 8) * 3;
      oval(X, Y + 3, a, 14, '#9a8564'); oval(X, Y, a, 14, '#e6d5b2'); oval(X - 5, Y - 4, 7, 3.4, '#fff6e2');
      circ(X + 15, Y + 11, 3 + rnd(x, y, 9) * 2, '#e6d5b2'); circ(X - 16, Y + 9, 2.5, '#e6d5b2');
    }
  }

  // the Candle Crypt hero; its height is the wax it has left
  function hero(x, y, wax, face, now, dead) {
    const h = 7 + wax * 2.1, b = y + 15, t = b - h, k = 0.78 + wax / 45, move = !calm.matches;
    const f = move ? Math.sin(now * 22) * 1.2 + Math.sin(now * 9) * 0.8 : 0;
    shadow(x, b, 15); oval(x, b - 1, 13, 4, '#dcc8a4');
    rect(x - 10, t, 20, h, 5, '#f3e6cc'); rect(x + 3, t, 5, Math.min(h * 0.55, 14), 2.5, '#dcc8a4'); rect(x - 7, t + 3, 3, Math.max(2, h - 9), 1, '#fffaf0');
    const ey = t + Math.min(11, h * 0.5);
    circ(x - 4 + face[0] * 2.5, ey + face[1] * 1.5, 2.4, '#2a1520'); circ(x + 4 + face[0] * 2.5, ey + face[1] * 1.5, 2.4, '#2a1520');
    c.strokeStyle = '#3a2a20'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, t); c.lineTo(x, t - 4); c.stroke();
    if (dead) for (let i = 0; i < 4; i++) circ(x + Math.sin(now * 2 + i) * 4, t - 9 - i * 8, 3 + i, `rgba(180,170,190,${0.4 - i * 0.08})`);
    else { oval(x, t - 11 * k, 5.5 * k, (9 + f) * k, '#ff8a1f'); oval(x, t - 9 * k, 2.8 * k, (5 + f * 0.5) * k, '#ffe9a0'); }
    return t - 9 * k;
  }

  /* ---- light: gets smaller with the candle, but the room always stays faintly visible ---- */
  function light(lx, ly, r, base, glow) {
    const q = dark.width / W;
    dk.setTransform(1, 0, 0, 1, 0, 0); dk.globalCompositeOperation = 'source-over'; dk.clearRect(0, 0, dark.width, dark.height);
    dk.fillStyle = `rgba(7,3,12,${base})`; dk.fillRect(0, 0, dark.width, dark.height);
    dk.globalCompositeOperation = 'destination-out';
    let g = dk.createRadialGradient(lx * q, ly * q, 0, lx * q, ly * q, r * q);
    g.addColorStop(0, '#000'); g.addColorStop(0.55, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    dk.fillStyle = g; dk.fillRect(0, 0, dark.width, dark.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(dark, 0, 0, W, H);
    if (!glow) return;
    g = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
    g.addColorStop(0, `rgba(255,160,60,${glow})`); g.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  function backdrop(key, level, sc, ox, oy) {
    const k = [key, sc, ox, oy].join();
    if (k !== stillKey) { buildStill(level, sc, ox, oy); stillKey = k; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(still, 0, 0); ctx.setTransform(sc, 0, 0, sc, ox, oy);
  }

  /* view: { px, py, wax, face, shake, parts } are the smoothed values, s is the real state */
  function room(level, s, slot, view, now) {
    const w = level.map[0].length, h = level.map.length;
    // the outer wall is only half needed, the stone goes on to the edges of the display
    const sc = Math.min(slot.width * dpr / ((w - 1.6) * T), slot.height * dpr / ((h - 1.5) * T), 2.2 * dpr);
    const ox = Math.round((slot.left + slot.width / 2) * dpr - w * T * sc / 2), oy = Math.round((slot.top + slot.height / 2) * dpr - h * T * sc / 2);
    backdrop(level.id, level, sc, ox, oy);
    level.map.forEach((row, y) => [...row].forEach((k, x) => { if ('vG'.includes(k)) thing(k, x, y, s, now); }));
    const hx = view.px * T + 24 + (calm.matches ? 0 : Math.sin(view.shake * 18) * 4 * view.shake), hy = view.py * T + 24;
    trail(s, hx, hy);
    level.map.forEach((row, y) => [...row].forEach((k, x) => { if ('EdoL'.includes(k)) thing(k, x, y, s, now); }));
    const fy = hero(hx, hy, view.wax, view.face, now, s.dead);
    const r = s.dead ? 30 : (70 + view.wax * 14) * (1 + (calm.matches ? 0 : Math.sin(now * 9) * 0.015));
    light(ox + hx * sc, oy + fy * sc, r * sc, 0.5, s.dead ? 0 : 0.24);
    ctx.setTransform(sc, 0, 0, sc, ox, oy);
    for (const p of view.parts) circ(p.x * T + 24, p.y * T + 10, 1.8, '#ffb12e');
  }

  function title(now) {
    const wide = W > H, sc = wide ? H / 190 : Math.min(H / 330, W / 150);
    const cx = wide ? W * 0.53 : W / 2, fy = wide ? H * 0.72 : H * 0.57;
    backdrop('title', null, sc, cx, fy);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(-cx / sc, 15, W / sc, H);
    for (const [x, r] of [[-15, 9], [14, 7], [3, 15]]) { oval(x, 17, r, 4, '#a08c6c'); oval(x, 15, r, 4, '#e6d5b2'); }
    const top = hero(0, 0, 15, [calm.matches ? 0 : Math.sin(now * 0.7) * 0.8, 0], now);
    light(cx, fy + top * sc, 190 * sc, 0.82, 0.3);
  }

  // level select and anything else without a room
  function wall(now) {
    const sc = 1.5 * dpr;
    backdrop('wall', null, sc, 0, 0);
    light(W / 2, 0, Math.max(W, H) * 0.9 * (1 + (calm.matches ? 0 : Math.sin(now * 9) * 0.01)), 0.6, 0.12);
  }

  return { resize, room, title, wall, calm };
})();
