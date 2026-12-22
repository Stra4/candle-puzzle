/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   Ties everything together: screens, current level, undo, messages, full screen. */
{
  const $ = id => document.getElementById(id);
  // for testing: ?unlock=all in the address, or <body data-unlock="all">, opens every level
  const openAll = new URLSearchParams(location.search).get('unlock') === 'all' || document.body.dataset.unlock === 'all';

  let screen = 'title', li = 0, S = null, past = [], flash = '', lag = 0, now = 0;
  const view = { px: 0, py: 0, wax: 0, face: [0, 1], shake: 0, parts: [] };
  const level = () => LEVELS[li];
  const isDone = l => l.id in Store.get('done');
  const isOpen = i => openAll || i === 0 || isDone(LEVELS[i]) || isDone(LEVELS[i - 1]);
  const button = (label, fn, main) => { const b = document.createElement('button'); b.className = main ? 'btn main' : 'btn'; b.textContent = label; b.onclick = fn; return b; };

  /* ---- screens ---- */
  function show(name) {
    screen = name; document.body.dataset.screen = name; $('sheet').hidden = true;
    if (name === 'title') $('tPlay').textContent = Object.keys(Store.get('done')).length || Store.get('last') ? 'Continue' : 'Play';
    if (name === 'levels') fillGrid();
  }
  function fillGrid() {
    $('grid').replaceChildren(...LEVELS.map((l, i) => {
      const b = button('', () => play(i)), done = Store.get('done')[l.id], n = document.createElement('b'), t = document.createElement('span'), e = document.createElement('em');
      b.classList.add('lv'); n.textContent = i + 1; t.textContent = l.name; e.textContent = done ? 'Best: ' + done + ' wax left' : isOpen(i) ? 'Not solved' : '';
      if (done) b.classList.add('done');
      if (isOpen(i)) b.append(n, t, e);
      else { b.disabled = true; b.setAttribute('aria-label', 'Level ' + (i + 1) + ', locked'); b.innerHTML = '<svg><use href="#i-lock"/></svg>'; b.prepend(n); }
      return b;
    }));
  }
  function resume() { // the last level played, or the first unsolved one if that is already done
    let i = LEVELS.findIndex(l => l.id === Store.get('last'));
    if (i < 0 || !isOpen(i) || isDone(LEVELS[i])) { const j = LEVELS.findIndex((l, k) => !isDone(l) && isOpen(k)); if (j >= 0) i = j; }
    play(Math.max(0, i));
  }
  function play(i) {
    li = i; S = Rules.start(level()); past = []; flash = ''; lag = 0; Store.set('last', level().id);
    Object.assign(view, { px: S.x, py: S.y, wax: S.wax, face: [0, 1], shake: 0, parts: [] });
    const n = document.createElement('small'); n.textContent = 'Level ' + (i + 1); $('lname').replaceChildren(level().name, n);
    show('play'); update();
  }

  /* ---- playing ---- */
  const SAY = {
    hole: 'You are too tall for the hole. Melt down to Short.',
    gate: 'The gate is shut. Pull the chain first.',
    wax: 'Your wax has hardened there. No way back.',
    short: 'Out of reach! Only a Tall candle can pull the chain.',
    chain: 'The gate is open!', lump: '+6 wax', drip: 'Water! −4 wax'
  };
  const playing = () => screen === 'play' && $('sheet').hidden;
  const over = () => S.win || S.dead || Rules.stuck(level(), S);

  function move(k) {
    if (!playing()) return false;
    if (over()) return true;
    const d = Rules.DIRS[k], r = Rules.step(level(), S, d[0], d[1]);
    view.face = d;
    if (!r.state) { view.shake = 1; flash = SAY[r.blocked] || flash; Sound.play('blocked'); update(); return true; }
    const before = S; past.push(S); S = r.state; flash = SAY[S.event] || '';
    const melted = Rules.tier(S.wax) < Rules.tier(before.wax);
    Sound.play({ step: melted ? 'melt' : 'step', short: 'blocked' }[S.event] || S.event);
    if (!Draw.calm.matches) for (let i = 0; i < 6; i++) view.parts.push({ x: S.x, y: S.y, vx: (Math.random() - 0.5) * 1.2, vy: -0.6 - Math.random(), l: 0.6 });
    if (S.win) Store.finish(level().id, S.wax);
    if (over()) lag = Draw.calm.matches ? 0.01 : 0.55; // let the last step be seen before the panel opens
    update(); return true;
  }
  function undo() {
    if (!playing() || !past.length || S.win) return;
    S = past.pop(); flash = ''; lag = 0; Sound.play('undo'); update();
  }
  function restart() { // a restart can be undone too, so a wrong tap costs nothing
    if (!playing() || !S.trail.length) return;
    const won = S.win;
    past.push(S); if (won) past = [];
    S = Rules.start(level()); flash = ''; lag = 0; view.face = [0, 1]; Sound.play('undo'); update();
  }

  function update() {
    const h = Rules.tier(S.wax), names = ['Short', 'Medium', 'Tall'];
    $('fill').style.setProperty('--w', S.wax); $('fill').hidden = !S.wax; $('waxn').textContent = S.wax;
    $('meter').setAttribute('aria-label', 'Wax ' + S.wax + ' of ' + Rules.MAX + ', ' + names[h]);
    [...$('tiers').children].forEach((e, i) => e.classList.toggle('on', i === h));
    $('hint').textContent = flash || level().hint; $('hint').classList.toggle('flash', !!flash);
    $('undo').disabled = !past.length; $('restart').disabled = !S.trail.length;
    const end = over() && lag <= 0;
    $('end').hidden = !end; if (!end) return;
    const last = li === LEVELS.length - 1;
    $('endT').textContent = S.win ? (last ? 'The flame lives on' : 'Onward') : S.dead ? 'Burnt out' : 'Sealed in';
    $('endP').textContent = S.win ? `${S.trail.length} steps, ${S.wax} wax left.` : S.dead ? 'Your wax ran out before the stairs.' : 'Your own wax blocks every way out.';
    $('endB').replaceChildren(...(S.win
      ? [button('Again', restart), last ? button('Levels', () => show('levels'), true) : button('Next level', () => play(li + 1), true)]
      : [button('Restart', restart), button('Undo', undo, true)]));
  }

  /* ---- settings ---- */
  function openSheet() {
    $('sheetT').textContent = screen === 'play' ? 'Paused' : 'Settings'; $('pauseB').hidden = screen !== 'play';
    $('oSound').checked = Store.get('sound'); $('oVol').value = Store.get('volume'); $('oVol').disabled = !Store.get('sound'); $('oArrows').checked = Store.get('arrows');
    $('sheet').hidden = false;
  }
  const applyArrows = () => document.body.classList.toggle('arrows', Store.get('arrows'));
  $('oSound').onchange = e => { Store.set('sound', e.target.checked); $('oVol').disabled = !e.target.checked; Sound.refresh(); Sound.play('lump'); };
  $('oVol').oninput = e => { Store.set('volume', +e.target.value); Sound.refresh(); };
  $('oVol').onchange = () => Sound.play('lump');
  $('oArrows').onchange = e => { Store.set('arrows', e.target.checked); applyArrows(); };

  /* ---- full screen ---- */
  const root = document.documentElement, go = root.requestFullscreen || root.webkitRequestFullscreen;
  const standalone = matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches || navigator.standalone;
  const canFull = go && (document.fullscreenEnabled || document.webkitFullscreenEnabled);
  if (!canFull || standalone) document.body.classList.add('nofs');
  $('iosNote').hidden = !(!canFull && !standalone && /iP(hone|od)/.test(navigator.userAgent));
  function toggleFull() {
    const p = document.fullscreenElement || document.webkitFullscreenElement ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : go.call(root);
    if (p && p.catch) p.catch(() => {});
  }

  /* ---- buttons and keys ---- */
  $('tPlay').onclick = resume; $('tLevels').onclick = $('sLevels').onclick = () => show('levels'); $('sTitle').onclick = $('lBack').onclick = () => show('title');
  $('tSettings').onclick = $('menu').onclick = openSheet; $('sClose').onclick = () => { $('sheet').hidden = true; };
  $('tFull').onclick = $('full').onclick = toggleFull; $('undo').onclick = undo; $('restart').onclick = restart;
  Input.init({
    move, undo, restart, wake: Sound.wake,
    back() { if (!$('sheet').hidden) $('sheet').hidden = true; else if (screen === 'play') openSheet(); else if (screen === 'levels') show('title'); },
    confirm() {
      if (!$('sheet').hidden) return false;
      if (screen === 'title') { resume(); return true; }
      if (screen === 'play' && !$('end').hidden) { $('endB').querySelector('.main').click(); return true; }
      return false;
    }
  });

  /* ---- loop ---- */
  function frame(ms) {
    const t = ms / 1000, dt = Math.min(0.05, Math.max(0, t - now)); now = t;
    if (lag > 0 && (lag -= dt) <= 0) update();
    Draw.resize();
    if (screen === 'title') Draw.title(now);
    else if (screen === 'levels') Draw.wall(now);
    else {
      const k = Draw.calm.matches ? 1 : 1 - Math.exp(-dt * 16);
      view.px += (S.x - view.px) * k; view.py += (S.y - view.py) * k; view.wax += (S.wax - view.wax) * k; view.shake = Math.max(0, view.shake - dt * 5);
      view.parts = view.parts.filter(p => (p.l -= dt) > 0); for (const p of view.parts) { p.x += p.vx * dt; p.y += p.vy * dt; }
      Draw.room(level(), S, $('slot').getBoundingClientRect(), view, now);
    }
    requestAnimationFrame(frame);
  }
  $('version').textContent = 'Build ' + $('version').dataset.build + ' · © 2026 Zengrove Games';
  applyArrows(); show('title'); requestAnimationFrame(frame);
}
