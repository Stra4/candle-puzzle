/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   Swipe, keyboard and on-screen arrows. Calls the handlers it is given, knows nothing about the rules. */
const Input = (() => {
  const KEYS = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', KeyW: 'U', KeyS: 'D', KeyA: 'L', KeyD: 'R' };
  const SWIPE = 24; // px before a drag counts as a swipe; the step happens at once, not when the finger lifts

  function init(on) {
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target.matches && e.target.matches('input[type=range]'))) return;
      const d = KEYS[e.code];
      if (d) { if (on.move(d)) e.preventDefault(); }
      else if (e.code === 'KeyZ') on.undo();
      else if (e.repeat) return;
      else if (e.code === 'KeyR') on.restart();
      else if (e.code === 'Escape') on.back();
      else if (e.code === 'Enter' || e.code === 'Space') { if (!(e.target.closest && e.target.closest('button,input')) && on.confirm()) e.preventDefault(); }
    });

    // a swipe can start anywhere on the play screen that is not a button
    const area = document.getElementById('play');
    let from = null;
    area.addEventListener('pointerdown', e => { from = !e.isPrimary || e.target.closest('button,#end') ? null : [e.clientX, e.clientY]; });
    addEventListener('pointermove', e => {
      if (!from || !e.isPrimary) return;
      const x = e.clientX - from[0], y = e.clientY - from[1];
      if (Math.max(Math.abs(x), Math.abs(y)) < SWIPE) return;
      from = null;
      on.move(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'R' : 'L') : (y > 0 ? 'D' : 'U'));
    });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { from = null; });

    for (const b of document.querySelectorAll('[data-d]')) b.addEventListener('click', () => on.move(b.dataset.d));

    // no page scroll, no pinch zoom, no double-tap zoom
    document.addEventListener('touchmove', e => { if (!e.target.closest('#grid,.box')) e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('dblclick', e => e.preventDefault());
    document.addEventListener('contextmenu', e => e.preventDefault());
    // iOS lets sound start on touchend/click, not on pointerdown
    for (const n of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(n, () => on.wake(), true);
  }
  return { init };
})();
