/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   Swipe, drag, tap, keyboard and on-screen arrows. Calls the handlers it is given, knows nothing about the rules.
     swipe anywhere            one step, always
     drag that starts on the candle    the candle follows the finger, tile by tile
     tap on a tile next to it  one step there */
const Input = (() => {
  const KEYS = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', KeyW: 'U', KeyS: 'D', KeyA: 'L', KeyD: 'R' };
  const SWIPE = 24;  // px before a drag counts as a swipe; the step happens at once, not when the finger lifts
  const FLICK = 300; // ms: a quick flick that starts on the candle is still one step, only a longer drag leads it on
  const dir = (x, y) => Math.abs(x) > Math.abs(y) ? (x > 0 ? 'R' : 'L') : (y > 0 ? 'D' : 'U');

  function init(on) {
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target.matches && e.target.matches('input[type=range]'))) return;
      const d = KEYS[e.code];
      if (d) { if (on.move(d)) e.preventDefault(); }
      else if (e.code === 'KeyZ') on.undo();
      else if (e.repeat) return;
      else if (e.code === 'KeyR') on.restart();
      else if (e.code === 'KeyH') on.help();
      else if (e.code === 'Escape') on.back();
      else if (e.code === 'Enter' || e.code === 'Space') { if (!(e.target.closest && e.target.closest('button,input')) && on.confirm()) e.preventDefault(); }
    });

    // on.tile(x, y) gives [tiles right of the candle, tiles below it, name of the tile], or null when nothing can move
    const area = document.getElementById('play');
    let from = null, timer = 0;
    const drop = () => { from = null; clearTimeout(timer); };
    area.addEventListener('pointerdown', e => {
      drop(); if (!e.isPrimary || e.button > 0 || e.target.closest('button,#end')) return;
      const t = on.tile(e.clientX, e.clientY);
      from = { x: e.clientX, y: e.clientY, nx: e.clientX, ny: e.clientY, at: performance.now(), lead: !!t && !t[0] && !t[1], steps: 0, no: '' };
    });
    addEventListener('pointermove', e => {
      if (!from || !e.isPrimary) return;
      from.nx = e.clientX; from.ny = e.clientY;
      if (from.lead) return lead();
      const x = from.nx - from.x, y = from.ny - from.y;
      if (Math.max(Math.abs(x), Math.abs(y)) >= SWIPE) { drop(); on.move(dir(x, y)); }
    });
    function lead() {
      clearTimeout(timer); if (!from) return;
      const t = on.tile(from.nx, from.ny);
      if (!t || (!t[0] && !t[1]) || t[2] === from.no) return;
      const wait = from.steps ? Math.max(FLICK - (performance.now() - from.at), from.last + 60 - performance.now()) : 0;
      if (wait > 0) { timer = setTimeout(lead, wait); return; }
      if (on.move(dir(t[0], t[1])) === 'far') return drop(); // a draft or a passage took the candle away from the finger
      from.steps++; from.last = performance.now();
      const n = on.tile(from.nx, from.ny);
      if (n && n[0] === t[0] && n[1] === t[1]) from.no = t[2]; // blocked: do not push again until the finger moves to another tile
      else { from.no = ''; timer = setTimeout(lead, 60); }
    }
    addEventListener('pointerup', e => {
      if (!e.isPrimary) return;
      const f = from; drop();
      if (!f || f.steps) return;
      const t = on.tile(f.x, f.y); // a tap
      if (t && Math.abs(t[0]) + Math.abs(t[1]) === 1 && Math.hypot(e.clientX - f.x, e.clientY - f.y) < SWIPE) on.move(dir(t[0], t[1]));
    });
    addEventListener('pointercancel', drop);

    for (const b of document.querySelectorAll('[data-d]')) b.addEventListener('click', () => on.move(b.dataset.d));

    // no page scroll, no pinch zoom, no double-tap zoom
    document.addEventListener('touchmove', e => { if (!e.target.closest('.scroll,.box')) e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('dblclick', e => e.preventDefault());
    document.addEventListener('contextmenu', e => e.preventDefault());
    // iOS lets sound start on touchend/click, not on pointerdown
    for (const n of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(n, () => on.wake(), true);
  }
  return { init };
})();
