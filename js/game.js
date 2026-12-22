/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   Ties everything together: the current level, undo, messages, hints, the end of a level, full screen. */
{
  const { $, el, icon, button, label, mask, lit, clock, time } = UI;
  // for testing: ?unlock=all in the address, or <body data-unlock="all">, opens every level and adds a switch for test ads
  const openAll = new URLSearchParams(location.search).get('unlock') === 'all' || document.body.dataset.unlock === 'all';
  const STORY = ['The sun is dying. You are the last flame.', 'Old roots, and rusted chains.', 'Dark torches wait for a flame.', 'Here the old fires still burn.', 'The heart of the world is near.'];

  let screen = 'title', li = 0, S = null, past = [], flash = '', lag = 0, now = 0;
  let run = null;    // this try:        { time, undone }
  let visit = null;  // since we came in: { tries, total }
  let gain = null;   // what the last win brought
  let ended = null;  // the state the end panel was built for
  let freeAt = 0;    // when the next free hint is ready, in seconds
  let live = false;  // what the ad platform was last told
  const guides = new WeakMap(); // state -> the steps of light still ahead of it
  const view = { px: 0, py: 0, wax: 0, face: [0, 1], shake: 0, parts: [], gate: 0, lid: 0, ghost: null };
  const level = () => LEVELS[li];

  /* ---- screens ---- */
  function show(name) {
    screen = name; document.body.dataset.screen = name; $('sheet').hidden = $('help').hidden = true;
    if (name === 'title') {
      $('tPlay').textContent = Store.get('last') ? 'Continue' : 'Play';
      const n = Ach.total(); $('tFlames').replaceChildren(...(n ? [icon('flame', 'lit'), `${n} of ${LEVELS.length * 3} flames`] : []));
    }
    if (name === 'levels') Menus.levels();
    if (name === 'awards') { UI.quiet(); Menus.awards(); } // everything that was still to be announced is in the list
    if (name !== 'play') Music.theme(0);
  }
  function resume() { // the last level played, or the first unsolved one if that is already done
    const todo = i => !Menus.isDone(LEVELS[i]) && Menus.isOpen(i), all = LEVELS.map((l, i) => i);
    let i = LEVELS.findIndex(l => l.id === Store.get('last'));
    if (i < 0 || !todo(i)) { const j = all.find(k => todo(k) && !Store.get('skipped')[LEVELS[k].id]) ?? all.find(todo); if (j !== undefined) i = j; }
    play(Math.max(0, i));
  }
  function play(i) {
    li = i; S = Rules.start(level()); past = []; flash = ''; lag = 0; gain = ended = null;
    run = { time: 0, undone: false }; visit = { tries: 0, total: 0 };
    Object.assign(view, { px: S.x, py: S.y, wax: S.wax, face: [0, 1], shake: 0, parts: [], gate: 0, lid: S.torches ? 1 : 0, ghost: null });
    Store.set('last', level().id); Music.theme(level().chapter);
    $('lvname').textContent = level().name; $('lvno').textContent = 'Level ' + (i + 1);
    show('play'); update(); banner(i % 8 === 0 && !Menus.isDone(level()));
  }
  let bannerT = 0;
  function banner(yes) {
    clearTimeout(bannerT); $('banner').classList.toggle('show', yes); if (!yes) return;
    const c = level().chapter, [a, b, d] = $('banner').children;
    a.textContent = 'Chapter ' + (c + 1); b.textContent = CHAPTERS[c].name; d.textContent = STORY[c];
    bannerT = setTimeout(() => banner(false), 3200);
  }

  /* ---- playing ---- */
  const HOW = matchMedia('(pointer:coarse)').matches ? 'Swipe to move, one step at a time. Or take the candle and lead it.' : 'Move with the arrow keys or WASD, or click the next tile.';
  const NO = {
    hole: 'You are too tall for the hole. Melt down to Short.',
    gate: 'The gate is shut. Pull the chain first.',
    stairs: 'The stairs are sealed. Light every torch first.',
    wax: 'Your wax has hardened there. No way back.'
  };
  function say(before) {
    const got = S.wax - before.wax + 1;
    switch (S.event) {
      case 'lump': return got < Rules.LUMP ? `+${got} wax. You cannot hold more.` : `+${got} wax`;
      case 'drip': return `Water! −${Rules.DRIP} wax`;
      case 'chain': return 'The gate is open!';
      case 'short': return 'Out of reach! Only a Tall candle can pull the chain.';
      case 'unlit': return `Too ${Rules.tier(before.wax) === Rules.TALL ? 'tall' : 'short'} to light it. Only a Medium candle can.`;
      case 'torch': return S.torches ? `Lit! ${S.torches} more to go.` : 'The stairs are open!';
      case 'brazier': return 'Your hardened wax melts away. The floor is free again.';
      case 'ember': return 'You carry the ember. Bring it to the stairs.';
    }
    return '';
  }
  const playing = () => screen === 'play' && $('sheet').hidden && $('help').hidden && !Ads.busy;
  const over = () => S.win || S.dead || Rules.stuck(level(), S);
  const sparks = (x, y, n, col) => { if (!Draw.calm.matches) for (let i = 0; i < n; i++) view.parts.push({ x: x + (Math.random() - 0.5) * 0.4, y, vx: (Math.random() - 0.5) * 1.4, vy: -0.6 - Math.random() * 1.2, l: 0.4 + Math.random() * 0.4, col }); };

  function move(k) {
    if (!playing()) return false;
    if (over()) return true;
    const d = Rules.DIRS[k], r = Rules.step(level(), S, d[0], d[1]);
    view.face = d; banner(false);
    if (!r.state) { view.shake = 1; flash = NO[r.blocked] || flash; Sound.play('blocked'); update(); return true; }
    const before = S, ahead = guides.get(S);
    past.push([S]); S = r.state; flash = say(before); Store.count('steps');
    if (ahead && ahead[0] === k && ahead.length > 1) guides.set(S, ahead.slice(1));
    const melted = Rules.tier(S.wax) < Rules.tier(before.wax), e = S.event;
    Sound.play({ step: melted ? 'melt' : 'step', short: 'blocked', unlit: 'blocked', torch: S.torches ? 'torch' : 'stairs' }[e] || e);
    sparks(S.x, S.y, { torch: 16, ember: 14, win: 20 }[e] || 6);
    if (e === 'torch') Store.count('torch');
    if (e === 'brazier') { view.ghost = { cells: [...before.trail, [before.x, before.y]], a: 1 }; for (const [x, y] of view.ghost.cells) sparks(x, y + 0.4, 4); }
    if (over()) {
      lag = Draw.calm.matches ? 0.01 : 0.55; // let the last step be seen before the panel opens
      if (S.win) won(); else { visit.tries++; if (S.dead) Store.count('burnt'); Store.save(); }
    }
    update(); return true;
  }
  function undo() {
    if (!playing() || !past.length || S.win) return;
    const [s, r] = past.pop(); S = s; if (r) { r.time += run.time; run = r; } // it was a restart: the clock goes on from there
    run.undone = true; flash = ''; lag = 0; view.ghost = null; Sound.play('undo'); update();
  }
  function restart() { // a restart can be undone too, so a wrong tap costs nothing
    if (!playing() || !S.steps) return;
    if (S.win) past = []; else { past.push([S, run]); if (!over()) visit.tries++; }
    S = Rules.start(level()); run = { time: 0, undone: false }; gain = null; flash = ''; lag = 0; view.face = [0, 1]; view.ghost = null; Sound.play('undo'); update();
  }

  /* ---- a level is solved; what the numbers in Store.flames mean is explained in js/storage.js ---- */
  function won() {
    const l = level(), F = Store.get('flames'), T = Store.get('time'), D = Store.get('done'), old = mask(l), t = Math.max(0.1, Math.round(run.time * 10) / 10);
    const all = 1 | (S.ember ? 2 : 0) | (S.steps <= l.par ? 4 : 0);
    const m = old | all | (run.undone ? 0 : 8) | (old & 48 ? 0 : 16);
    gain = { fresh: all & ~old, ember: !!(all & ~old & 2), time: t, best: !T[l.id] || t < T[l.id] };
    gain.offer = Ads.on && gain.ember && !(breaks(li + 1) && Ads.due); // never an offer and an ad break between the same two levels
    F[l.id] = m; if (gain.best) T[l.id] = t; D[l.id] = Math.max(S.wax, D[l.id] || 0);
    if (gain.ember) Store.set('embers', Store.get('embers') + 1);
    if (all === 7) Store.count('triple');
    if (S.wax === 1) Store.count('thread');
    if (S.wax >= 8) Store.count('spare');
    Store.save();
    if (!(old & 1) && l === CHAPTERS[l.chapter].levels[7]) Ads.happy();
  }
  const breaks = i => i >= 4 && i < LEVELS.length; // the first four levels are never interrupted
  function next() {
    const i = li + 1;
    if (i >= LEVELS.length) show('levels'); else if (gain && gain.offer || !breaks(i)) play(i); else Ads.between(() => play(i));
  }
  const award = () => { for (const d of Ach.check()) UI.toast(d.name, d.flame ? `New flame: ${Ach.flame(d.flame).name}` : 'Achievement earned', d.flame && Ach.flame(d.flame)); };

  /* ---- hints: they aim at the first flame that is still missing ---- */
  const AIM = { stairs: 'Light up your next steps to the stairs.', ember: 'Light up your next steps to the ember, and out with it.', steps: 'Light up your next steps on the shortest way.' };
  const aim = () => { const m = mask(level()); return !(m & 1) ? 'stairs' : !(m & 2) ? 'ember' : 'steps'; };
  const canSkip = () => li < LEVELS.length - 1 && !Menus.isDone(level()) && !Store.get('skipped')[level().id] && (visit.tries >= 3 || visit.total >= 180);
  function help() {
    if (screen !== 'play' || S.win || Ads.busy || !$('sheet').hidden || !$('help').hidden) return;
    const n = Store.get('embers'), skip = canSkip();
    $('helpP').textContent = AIM[aim()] + ' If this way is lost, the light takes you back first.';
    $('hEmber').replaceChildren(icon('ember', 'lit'), el('span', '', n ? `Use an ember (${n})` : 'No embers left')); $('hEmber').disabled = !n;
    $('hSkip').hidden = !skip; if (skip) $('hSkip').replaceChildren(...label('Skip level'));
    freeButton(); $('help').hidden = false;
  }
  function freeButton() { // one free hint a minute
    const wait = Math.ceil(freeAt - performance.now() / 1000), b = $('hFree'), key = wait > 0 ? wait : 0;
    b.disabled = wait > 0; b.replaceChildren(...(wait > 0 ? [el('span', '', 'Next free hint in ' + clock(wait))] : label('Free hint')));
    b.dataset.wait = key;
  }
  function light() { // takes back as many steps as needed, then shows the way
    const l = level(), a = aim();
    $('help').hidden = true;
    for (let back = 0; back <= past.length; back++) {
      const s = back ? past[past.length - back][0] : S, path = Solve.way(l, s, a);
      if (!path) continue;
      for (let i = 0; i < back; i++) { const [p, r] = past.pop(); S = p; if (r) { r.time += run.time; run = r; } run.undone = true; }
      guides.set(S, path.slice(0, Math.max(3, Math.round(l.par / 4))));
      if (!(mask(l) & 1)) { Store.get('flames')[l.id] = mask(l) | 32; }
      Store.save(); flash = back ? 'That way was lost. Start again from here.' : 'Follow the light.'; lag = 0; view.ghost = null; Sound.play('hint'); update();
      return;
    }
  }
  const noAd = () => { $('help').hidden = true; UI.toast('No ad right now', 'Please try again later.', null); };
  $('hEmber').onclick = () => { Store.set('embers', Store.get('embers') - 1); light(); };
  $('hFree').onclick = () => { const go = () => { freeAt = performance.now() / 1000 + 60; light(); }; if (Ads.on) Ads.reward(go, noAd); else go(); };
  $('hSkip').onclick = () => { const go = () => { Store.get('skipped')[level().id] = 1; Store.save(); play(li + 1); }; if (Ads.on) Ads.reward(go, noAd); else go(); };
  $('hClose').onclick = () => { $('help').hidden = true; };

  /* ---- what the player reads ---- */
  function update() {
    const h = Rules.tier(S.wax), names = ['Short', 'Medium', 'Tall'], l = level();
    $('fill').style.setProperty('--w', S.wax); $('fill').hidden = !S.wax; $('waxn').textContent = S.wax;
    $('meter').setAttribute('aria-label', 'Wax ' + S.wax + ' of ' + Rules.MAX + ', ' + names[h]);
    [...$('tiers').children].forEach((e, i) => e.classList.toggle('on', i === h));
    // the fewest steps are shown only after the level is solved: before that they would look like a limit
    $('stepn').textContent = S.steps + (Menus.isDone(l) ? ' / ' + l.par : '') + (S.steps === 1 && !Menus.isDone(l) ? ' step' : ' steps');
    $('emb').setAttribute('class', S.ember ? 'lit' : ''); $('lampn').textContent = Store.get('embers');
    const first = !li && !S.steps && !past.length && !Menus.isDone(l); // the very first thing a new player reads
    $('hint').textContent = flash || (first ? HOW : l.hint); $('hint').classList.toggle('flash', !!flash);
    $('undo').disabled = !past.length || !!S.win; $('restart').disabled = !S.steps; $('lamp').disabled = !!S.win;
    const end = over() && lag <= 0; $('end').hidden = !end;
    if (end && ended !== S) { ended = S; endPanel(l); award(); }
  }
  function endPanel(l) {
    const last = li === LEVELS.length - 1, closing = S.win && li % 8 === 7, c = CHAPTERS[l.chapter];
    $('endT').textContent = S.win ? (last ? 'The heart burns again' : closing ? 'Out of ' + c.name : 'Onward') : S.dead ? 'Burnt out' : 'Sealed in';
    $('endF').replaceChildren(...(S.win ? [[1, 'Stairs reached'], [2, 'Ember carried out'], [4, 'Fewest steps:\u00a0' + l.par]].map(([b, text]) =>
      el('div', gain.fresh & b ? 'new' : '', icon('flame', mask(l) & b ? 'lit' : ''), el('span', '', text))) : []));
    $('endP').replaceChildren(...(!S.win ? [S.dead ? 'Your wax ran out before the stairs.' : 'There is no way on from here.']
      : [last ? el('span', '', 'The last flame reached the heart of the world. The sun will rise.') : '', el('small', '', `${S.steps} steps, ${S.wax} wax left, ${time(gain.time)}` + (gain.best ? '' : `. Best time ${time(Store.get('time')[l.id])}`))]));
    const extra = $('endX'); extra.replaceChildren();
    if (S.win && gain.offer) {
      const b = button(label('+1 ember'), () => Ads.reward(() => { Store.set('embers', Store.get('embers') + 1); b.replaceChildren(icon('ember', 'lit'), '+1 ember'); b.disabled = true; $('lampn').textContent = Store.get('embers'); }, () => { b.replaceChildren('No ad right now'); b.disabled = true; }), 'small');
      extra.append(b);
    }
    if (!S.win && visit.tries >= 2) extra.append(button([icon('lamp'), 'Need a light?'], help, 'small'));
    $('endB').replaceChildren(...(S.win
      ? [button('Again', restart), button(last ? 'Levels' : 'Next level', next, 'main')]
      : [button('Restart', restart), button('Undo', undo, 'main')]));
  }

  /* ---- full screen ---- */
  const root = document.documentElement, go = root.requestFullscreen || root.webkitRequestFullscreen;
  const standalone = matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches || navigator.standalone;
  const canFull = go && (document.fullscreenEnabled || document.webkitFullscreenEnabled);
  $('iosNote').hidden = !(!canFull && !standalone && /iP(hone|od)/.test(navigator.userAgent));
  function toggleFull() {
    const p = document.fullscreenElement || document.webkitFullscreenElement ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : go.call(root);
    if (p && p.catch) p.catch(() => {});
  }

  /* ---- buttons and keys ---- */
  const pause = () => { if (!Ads.busy) Menus.sheet(screen === 'play'); };
  $('tPlay').onclick = resume; $('tLevels').onclick = $('sLevels').onclick = () => show('levels'); $('tAwards').onclick = () => show('awards'); $('sTitle').onclick = () => show('title');
  for (const b of document.querySelectorAll('.back')) b.onclick = () => show('title');
  $('tSettings').onclick = $('menu').onclick = pause; $('lamp').onclick = help;
  $('tFull').onclick = $('full').onclick = toggleFull; $('undo').onclick = undo; $('restart').onclick = restart;
  Menus.init({ play, openAll });
  Input.init({
    move, undo, restart, help, wake: Sound.wake,
    tile(x, y) {
      if (!playing() || over()) return null;
      const [a, b] = Draw.tileAt(level(), $('slot').getBoundingClientRect(), x, y), tx = Math.floor(a), ty = Math.floor(b);
      const dx = tx - S.x, dy = ty - S.y;
      return [dx, !dx && dy === -1 && b - ty > 0.6 ? 0 : dy, tx + ',' + ty]; // the flame of a tall candle stands in the tile above it
    },
    back() {
      if (Ads.busy) return;
      if (!$('help').hidden) $('help').hidden = true; else if (!$('sheet').hidden) $('sheet').hidden = true;
      else if (screen === 'play') pause(); else show('title');
    },
    confirm() {
      if (!$('sheet').hidden || !$('help').hidden || Ads.busy) return false;
      if (screen === 'title') { resume(); return true; }
      if (screen === 'play' && !$('end').hidden) { $('endB').querySelector('.main').click(); return true; }
      return false;
    }
  });
  const hush = () => { Sound.hush(document.hidden || Ads.busy); if (document.hidden) Store.save(); };
  document.addEventListener('visibilitychange', hush); addEventListener('pagehide', Store.save);

  if (openAll) { window.__guide = () => guides.get(S); window.__won = () => !!S.win; } // tests/play.js follows the hints with these

  /* ---- loop ---- */
  let last = performance.now();
  function frame() {
    const ms = performance.now(), real = Math.max(0, (ms - last) / 1000), dt = Math.min(0.05, real); last = ms; now += dt;
    if (lag > 0 && (lag -= dt) <= 0) update();
    Draw.pace(real); Draw.resize();
    const active = playing() && !over();
    if (active !== live) { live = active; Ads.playing(live); }
    if (screen === 'title') {
      const a = document.querySelector('#title h1').getBoundingClientRect(), b = document.querySelector('.stack').getBoundingClientRect(), wide = b.left >= a.right;
      Draw.title(now, Menus.flame(), wide ? { left: a.right, width: b.left - a.right, top: 0, height: innerHeight } : { left: 0, width: innerWidth, top: a.bottom, height: b.top - a.bottom });
    }
    else if (screen !== 'play') Draw.wall(now);
    else {
      if (active) { const t = Math.min(real, 0.5); visit.total += t; if (S.steps) run.time += t; // the clock starts with the first step
        $('clock').textContent = clock(run.time); }
      if (!$('help').hidden && $('hFree').dataset.wait !== '0') freeButton();
      const k = Draw.calm.matches ? 1 : 1 - Math.exp(-dt * 16), slow = Draw.calm.matches ? 1 : 1 - Math.exp(-dt * 7);
      view.px += (S.x - view.px) * k; view.py += (S.y - view.py) * k; view.wax += (S.wax - view.wax) * k; view.shake = Math.max(0, view.shake - dt * 5);
      view.gate += ((S.open ? 1 : 0) - view.gate) * slow; view.lid += ((S.torches ? 1 : 0) - view.lid) * slow;
      if (view.ghost && (view.ghost.a -= Draw.calm.matches ? 1 : dt / 0.9) <= 0) view.ghost = null;
      view.parts = view.parts.filter(p => (p.l -= dt) > 0); for (const p of view.parts) { p.x += p.vx * dt; p.y += p.vy * dt; }
      let x = S.x, y = S.y; const ahead = guides.get(S);
      Draw.room(level(), S, $('slot').getBoundingClientRect(), view, now, Menus.flame(), ahead && [...ahead].map(c => [x += Rules.DIRS[c][0], y += Rules.DIRS[c][1]]));
    }
    requestAnimationFrame(frame);
  }
  // with everything open, #level-12 in the address opens that level: tools/book.html links here
  const asked = () => { const m = openAll && /^#level-(\d+)$/.exec(location.hash); if (m && LEVELS[m[1] - 1]) play(m[1] - 1); };
  addEventListener('hashchange', asked);
  $('version').textContent = 'Build ' + $('version').dataset.build + ' · © 2026 Zengrove Games';
  Ads.init({ pause: hush, resume: hush }).then(() => {
    if (!canFull || standalone || Ads.own) document.body.classList.add('nofs');
    show('title'); asked(); requestAnimationFrame(frame);
  });
}
