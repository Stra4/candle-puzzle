/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   Ties everything together: the current level, undo, messages, hints, the end of a level, full screen. */
{
  const { $, el, icon, button, label, mask, SIGN, clock, time } = UI;
  // for testing: ?unlock=all in the address, or <body data-unlock="all">, opens every level and adds a switch for test ads
  const openAll = new URLSearchParams(location.search).get('unlock') === 'all' || document.body.dataset.unlock === 'all';
  const STORY = {
    crypt: 'The sun is dying. You are the last flame.', caverns: 'Old roots, and rusted chains.', crystal: 'Dark torches wait for a flame.', magma: 'Here the old fires still burn.',
    hollow: 'Someone dug ways under the stone.', wind: 'The deep draws its breath.', core: 'The heart of the world is near.', sealed: 'Someone sealed this room for a reason.'
  };

  let screen = 'title', li = 0 /* place in ALL: the levels, then the Sealed Rooms */, S = null, past = [], flash = '', lag = 0, now = 0;
  let run = null;    // this try:        { time, undone }
  let visit = null;  // since we came in: { tries, total }
  let gain = null;   // what the last win brought
  let ended = null;  // the state the end panel was built for
  let freeAt = 0;    // with ads: when the next hint for an ad is ready, in seconds
  let live = false;  // what the ad platform was last told
  const guides = new WeakMap(); // state -> the steps of light still ahead of it
  const view = { px: 0, py: 0, wax: 0, face: [0, 1], shake: 0, parts: [], gate: 0, lid: 0, ghost: null, trip: null, sink: 0 };
  const level = () => ALL[li];

  /* ---- screens ---- */
  function show(name) {
    screen = name; document.body.dataset.screen = name; $('sheet').hidden = $('help').hidden = true;
    if (name === 'title') {
      $('tPlay').textContent = Store.get('last') ? 'Continue' : 'Play';
      const n = Ach.total(); $('tFlames').replaceChildren(...(n ? [icon('flame', 'lit'), `${n} of ${LEVELS.length * 3} flames`] : []));
    }
    if (name === 'levels') Menus.levels();
    if (name === 'awards') { UI.quiet(); Menus.awards(); } // everything that was still to be announced is in the list
    if (name !== 'play') Music.theme('crypt');
  }
  const todo = l => !Menus.isDone(l) && Menus.isOpen(l), first = () => LEVELS.find(l => todo(l) && !Store.get('skipped')[l.id]) || LEVELS.find(todo);
  function resume() { // the last level played, or the first unsolved one if that is already done
    const last = ALL.find(l => l.id === Store.get('last')), l = last && todo(last) ? last : first() || last || ALL[0];
    play(ALL.indexOf(l));
  }
  const title = l => (l.room ? 'Sealed Room ' : 'Level ') + l.no;
  function play(i) {
    li = i; S = Rules.start(level()); past = []; flash = ''; lag = 0; gain = ended = null;
    run = { time: 0, undone: false }; visit = { tries: 0, total: 0 };
    Object.assign(view, { px: S.x, py: S.y, wax: S.wax, face: [0, 1], shake: 0, parts: [], gate: 0, lid: S.torches ? 1 : 0, ghost: null, trip: null, sink: 0 });
    Store.set('last', level().id); Music.theme(level().look);
    $('lvname').textContent = level().name; $('lvno').textContent = title(level());
    show('play'); update(); banner((level().room || level() === CHAPTERS[level().chapter].levels[0]) && !Menus.isDone(level()));
  }
  let bannerT = 0;
  function banner(yes) {
    clearTimeout(bannerT); $('banner').classList.toggle('show', yes); if (!yes) return;
    const l = level(), c = l.chapter, [a, b, d] = $('banner').children;
    a.textContent = l.room ? title(l) : 'Chapter ' + (c + 1); b.textContent = l.room ? l.name : CHAPTERS[c].name; d.textContent = STORY[l.look];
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
    if (S.route.length > 1) return Rules.cell(level(), ...S.route[0]) === 'p' ? 'The passage closes behind you.' : 'The draft carries you.';
    return '';
  }
  const playing = () => screen === 'play' && $('sheet').hidden && $('help').hidden && !Ads.busy;
  const over = () => S.win || S.dead || Rules.stuck(level(), S);
  const sparks = (x, y, n, col) => { if (!Draw.calm.matches) for (let i = 0; i < n; i++) view.parts.push({ x: x + (Math.random() - 0.5) * 0.4, y, vx: (Math.random() - 0.5) * 1.4, vy: -0.6 - Math.random() * 1.2, l: 0.4 + Math.random() * 0.4, col }); };

  function move(k) {
    if (!playing()) return false;
    if (over()) return true;
    land(); // the last draft or passage first, if it is still under way
    const d = Rules.DIRS[k], r = Rules.step(level(), S, d[0], d[1]);
    view.face = d; banner(false);
    if (!r.state) { view.shake = 1; flash = NO[r.blocked] || flash; Sound.play('blocked'); update(); return true; }
    const before = S, ahead = guides.get(S);
    past.push([S]); S = r.state; flash = say(before); Store.count('steps');
    if (ahead && ahead[0] === k && ahead.length > 1) guides.set(S, ahead.slice(1));
    const melted = Rules.tier(S.wax) < Rules.tier(before.wax), e = S.event;
    const arrive = () => { // what happens where the step ends
      Sound.play({ step: melted ? 'melt' : 'step', short: 'blocked', unlit: 'blocked', torch: S.torches ? 'torch' : 'stairs' }[e] || e);
      sparks(S.x, S.y, { torch: 16, ember: 14, win: 20 }[e] || 6);
      if (e === 'brazier') { view.ghost = { cells: S.route.length > 1 ? [...before.trail, [before.x, before.y], ...S.route.slice(0, -1)] : [...before.trail, [before.x, before.y]], a: 1 }; for (const [x, y] of view.ghost.cells) sparks(x, y + 0.4, 4); }
    };
    if (e === 'torch') Store.count('torch');
    if (S.route.length > 1 && !Draw.calm.matches) { view.trip = { from: before, cells: [[before.x, before.y], ...S.route], i: 0, t: 0, arrive }; view.sink = 0; }
    else { if (S.route.length > 1) Sound.play(Rules.cell(level(), ...S.route[0]) === 'p' ? 'passage' : 'draft'); arrive(); }
    if (over()) {
      lag = Draw.calm.matches ? 0.01 : 0.55 + (view.trip ? tripTime(view.trip.cells) : 0); // let the last step be seen before the panel opens
      if (S.win) won(); else { visit.tries++; if (S.dead) Store.count('burnt'); Store.save(); }
    }
    update(); return S.route.length > 1 ? 'far' : true; // 'far': the candle is no longer under the finger that leads it
  }

  /* ---- a draft or a passage: the candle is shown tile by tile, the state is already the one at the end ---- */
  const AIR = 0.055, DIVE = 0.36; // seconds for a tile in a draft, and for going through a passage
  const jump = (a, b) => Rules.cell(level(), ...a) === 'p' && Rules.cell(level(), ...b) === 'p';
  const tripTime = cells => cells.reduce((n, p, i) => n + (i ? jump(cells[i - 1], p) ? DIVE : AIR : 0), 0);
  function land() { const t = view.trip; if (!t) return; view.trip = null; view.sink = 0; view.px = S.x; view.py = S.y; t.arrive(); }
  function travel(dt) {
    const t = view.trip, a = t.cells[t.i], b = t.cells[t.i + 1], deep = jump(a, b);
    if (!t.t) { if (deep) Sound.play('passage'); else if (Rules.WIND[Rules.cell(level(), ...a)]) Sound.play('draft'); }
    t.t += dt / (deep ? DIVE : AIR); const f = Math.min(1, t.t);
    if (deep) { const out = f > 0.5; view.sink = out ? (1 - f) * 2 : f * 2; [view.px, view.py] = out ? b : a; }
    else { view.sink = 0; view.px = a[0] + (b[0] - a[0]) * f; view.py = a[1] + (b[1] - a[1]) * f; }
    if (Math.random() < 0.5) view.parts.push({ x: view.px, y: view.py + 0.2, vx: (a[0] - b[0]) * (deep ? 0 : 1), vy: deep ? -0.8 : a[1] - b[1], l: 0.4, r: 1.6, col: deep ? '#80f4c4' : '#cdeaf4' });
    if (t.t >= 1) { t.t = 0; if (++t.i >= t.cells.length - 1) land(); }
  }
  // on the way the room still looks as before, only the tiles already passed have wax on them
  const seen = () => { const t = view.trip; return t ? Object.assign({}, t.from, { trail: [...t.from.trail, ...t.cells.slice(0, t.i + (jump(t.cells[t.i], t.cells[t.i + 1]) ? 0 : 1))], x: -1, y: -1 }) : S; };

  function undo() {
    if (!playing() || !past.length || S.win) return;
    const [s, r] = past.pop(); S = s; if (r) { r.time += run.time; run = r; } // it was a restart: the clock goes on from there
    run.undone = true; flash = ''; lag = 0; view.ghost = view.trip = null; view.sink = 0; Sound.play('undo'); update();
  }
  function restart() { // a restart can be undone too, so a wrong tap costs nothing
    if (!playing() || !S.steps) return;
    if (S.win) past = []; else { past.push([S, run]); if (!over()) visit.tries++; }
    S = Rules.start(level()); run = { time: 0, undone: false }; gain = null; flash = ''; lag = 0; view.face = [0, 1]; view.ghost = view.trip = null; view.sink = 0; Sound.play('undo'); update();
  }

  /* ---- a level is solved; what the numbers in Store.flames mean is explained in js/storage.js ---- */
  function won() {
    const l = level(), F = Store.get('flames'), T = Store.get('time'), D = Store.get('done'), old = mask(l), t = Math.max(0.1, Math.round(run.time * 10) / 10);
    const all = l.room ? 1 : 1 | (S.ember ? 2 : 0) | (S.steps <= l.par ? 4 : 0); // a Sealed Room has one flame only
    const m = old | all | (run.undone ? 0 : 8) | (old & 48 ? 0 : 16);
    gain = { fresh: all & ~old, ember: !!(all & ~old & 2), time: t, best: !T[l.id] || t < T[l.id] };
    gain.offer = Ads.on && gain.ember && !(breaks(li + 1) && Ads.due); // never an offer and an ad break between the same two levels
    F[l.id] = m; if (gain.best) T[l.id] = t; D[l.id] = Math.max(S.wax, D[l.id] || 0);
    if (gain.ember) { // every STEP embers bring a hint, and open the next Sealed Room as long as there is one
      gain.count = Ach.embers();
      if (gain.count % STEP === 0) { gain.room = sealedAt(gain.count / STEP - 1); Store.set('hints', Store.get('hints') + 1); }
    }
    if (all === 7) Store.count('triple');
    if (S.wax === 1) Store.count('thread');
    if (S.wax >= 8) Store.count('spare');
    Store.save();
    if (!(old & 1) && closes(l)) Ads.happy();
  }
  const sealedAt = i => ROOMS[i] && !Store.get('open')[ROOMS[i].id] ? ROOMS[i] : null; // the room a fifth ember opens, unless it was open before the rooms were put in a new order
  const closes = l => !l.room && l === CHAPTERS[l.chapter].levels[CHAPTERS[l.chapter].levels.length - 1]; // the last level of its chapter
  const breaks = i => i >= 4 && i < LEVELS.length; // the first four levels are never interrupted
  function next() {
    if (level().room) { const l = first(); return l ? play(ALL.indexOf(l)) : show('levels'); } // back to where the levels go on
    const i = li + 1;
    if (i >= LEVELS.length) show('levels'); else if (gain && gain.offer || !breaks(i)) play(i); else Ads.between(() => play(i));
  }
  const award = () => { for (const d of Ach.check()) UI.toast(d.name, d.flame ? `New flame: ${Ach.flame(d.flame).name}` : 'Achievement earned', d.flame && Ach.flame(d.flame)); };

  /* ---- hints: they aim at the first flame that is still missing ---- */
  const AIM = { stairs: 'Light up your next steps to the stairs.', ember: 'Light up your next steps to the ember, and out with it.', steps: 'Light up your next steps on the shortest way.' };
  const aim = () => { const m = mask(level()); return level().room || !(m & 1) ? 'stairs' : !(m & 2) ? 'ember' : 'steps'; };
  const lost = () => !level().room && !Menus.isDone(level()) && (visit.tries >= 3 || visit.total >= 180); // stuck here for a while
  const canSkip = () => lost() && li < LEVELS.length - 1 && !Store.get('skipped')[level().id];
  const canFree = () => !level().room && (Ads.on || lost() && !Store.get('freed')[level().id]); // with ads: for an ad. Without: once in every unsolved level
  function help() {
    if (screen !== 'play' || S.win || Ads.busy || !$('sheet').hidden || !$('help').hidden) return;
    const n = Store.get('hints'), skip = canSkip(), free = canFree(), l = level();
    $('helpP').textContent = AIM[aim()] + ' If this way is lost, the light takes you back first.';
    $('hUse').replaceChildren(icon('lamp'), el('span', '', n ? `Use a hint (${n})` : 'No hints left')); $('hUse').disabled = !n;
    $('hNote').textContent = !n && l.room ? `Every ${STEP} embers bring a hint.` : !free && !l.room && !Menus.isDone(l) && !Store.get('freed')[l.id] ? 'Still stuck after 3 tries or 3 minutes? Then one hint here is free.' : '';
    $('hNote').hidden = !$('hNote').textContent; $('hFree').hidden = !free;
    $('hSkip').hidden = !skip; if (skip) $('hSkip').replaceChildren(...label('Skip level'));
    freeButton(); $('help').hidden = false;
  }
  function freeButton() { // for an ad: one a minute
    const wait = Ads.on ? Math.ceil(freeAt - performance.now() / 1000) : 0, b = $('hFree'), key = wait > 0 ? wait : 0;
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
      Store.save(); flash = back ? 'That way was lost. Start again from here.' : 'Follow the light.'; lag = 0; view.ghost = view.trip = null; view.sink = 0; Sound.play('hint'); update();
      return;
    }
  }
  const noAd = () => { $('help').hidden = true; UI.toast('No ad right now', 'Please try again later.', null); };
  $('hUse').onclick = () => { Store.set('hints', Store.get('hints') - 1); light(); };
  $('hFree').onclick = () => {
    if (Ads.on) Ads.reward(() => { freeAt = performance.now() / 1000 + 60; light(); }, noAd);
    else { Store.get('freed')[level().id] = 1; light(); } // light() saves it
  };
  $('hSkip').onclick = () => { const go = () => { Store.get('skipped')[level().id] = 1; Store.save(); play(li + 1); }; if (Ads.on) Ads.reward(go, noAd); else go(); };
  $('hClose').onclick = () => { $('help').hidden = true; };

  /* ---- what the player reads ---- */
  function update() {
    const h = Rules.tier(S.wax), names = ['Short', 'Medium', 'Tall'], l = level();
    $('fill').style.setProperty('--w', S.wax); $('fill').hidden = !S.wax; $('waxn').textContent = S.wax;
    $('meter').setAttribute('aria-label', 'Wax ' + S.wax + ' of ' + Rules.MAX + ', ' + names[h]);
    [...$('tiers').children].forEach((e, i) => e.classList.toggle('on', i === h));
    // the fewest steps are shown only after the level is solved: before that they would look like a limit
    $('stepn').textContent = S.steps + (Menus.isDone(l) && !l.room ? ' / ' + l.par : '') + (S.steps === 1 && !Menus.isDone(l) ? ' step' : ' steps');
    $('emb').setAttribute('class', S.ember ? 'lit' : ''); $('emb').style.display = l.room ? 'none' : ''; $('lampn').textContent = Store.get('hints');
    const first = !li && !S.steps && !past.length && !Menus.isDone(l); // the very first thing a new player reads
    $('hint').textContent = flash || (first ? HOW : l.hint); $('hint').classList.toggle('flash', !!flash);
    $('undo').disabled = !past.length || !!S.win; $('restart').disabled = !S.steps; $('lamp').disabled = !!S.win;
    const end = over() && lag <= 0; $('end').hidden = !end;
    if (end && ended !== S) { ended = S; endPanel(l); award(); }
  }
  function endPanel(l) {
    const last = li === LEVELS.length - 1, c = CHAPTERS[l.chapter];
    $('endT').textContent = S.win ? (l.room ? 'Unsealed' : last ? 'The heart burns again' : closes(l) ? 'Out of ' + c.name : 'Onward') : S.dead ? 'Burnt out' : 'Sealed in';
    $('endF').replaceChildren(...(S.win && l.room ? [el('div', gain.fresh ? 'new' : '', icon('flame', 'lit wine'), el('span', '', title(l)))] : S.win ? [[1, 'Stairs reached'], [2, 'Ember carried out'], [4, 'Fewest steps:\u00a0' + l.par]].map(([b, text]) =>
      el('div', gain.fresh & b ? 'new' : '', icon(SIGN[b], mask(l) & b ? 'lit' : ''), el('span', '', text))) : []));
    $('endP').replaceChildren(...(!S.win ? [S.dead ? 'Your wax ran out before the stairs.' : 'There is no way on from here.']
      : [last ? el('span', '', 'The last flame reached the heart of the world. The sun will rise.') : '', el('small', '', `${S.steps} steps, ${S.wax} wax left, ${time(gain.time)}` + (gain.best ? '' : `. Best time ${time(Store.get('time')[l.id])}`))]));
    $('endF').classList.toggle('one', !!l.room); emberRow();
    const extra = $('endX'); extra.replaceChildren();
    if (S.win && gain.offer) {
      const b = button(label('+1 hint'), () => Ads.reward(() => { Store.set('hints', Store.get('hints') + 1); b.replaceChildren(icon('lamp'), '+1 hint'); b.disabled = true; $('lampn').textContent = Store.get('hints'); }, () => { b.replaceChildren('No ad right now'); b.disabled = true; }), 'small');
      extra.append(b);
    }
    if (!S.win && visit.tries >= 2) extra.append(button([icon('lamp'), 'Need a light?'], help, 'small'));
    $('endB').replaceChildren(...(S.win
      ? [gain.room ? button(`Enter Room ${gain.room.no}`, () => play(ALL.indexOf(gain.room)), 'warm') : button('Again', restart), button(last ? 'Levels' : l.room ? 'Continue' : 'Next level', next, 'main')]
      : [button('Restart', restart), button('Undo', undo, 'main')]));
  }

  // a new ember fills one of five places; the fifth brings a hint and melts the seal of the next room
  function emberRow() {
    const box = $('endE'); box.replaceChildren(); if (!S.win || !gain.ember) return;
    const n = (gain.count - 1) % STEP + 1, full = n === STEP, room = gain.room, coming = sealedAt(Math.ceil(gain.count / STEP) - 1), left = STEP - n;
    const row = el('div', 'five', ...Array.from({ length: STEP }, (x, i) => icon('ember', (i < n ? 'lit' : '') + (i === n - 1 ? ' in' : ''))));
    row.setAttribute('role', 'img'); row.setAttribute('aria-label', `${n} of ${STEP} embers`);
    if (full && room) row.append(el('span', 'door', el('b', room.no.length > 3 ? 'long' : '', room.no), icon('seal', 'melt')));
    box.append(row, el('p', '', full ? el('b', '', '+1 hint') : '', full ? (room ? `. The seal of Room ${room.no} melts.` : '.') : `${left} more for a hint` + (coming ? ` and Sealed Room ${coming.no}.` : '.')));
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
      if (view.trip) travel(dt); else { view.px += (S.x - view.px) * k; view.py += (S.y - view.py) * k; }
      view.wax += (S.wax - view.wax) * k; view.shake = Math.max(0, view.shake - dt * 5);
      const s = seen(); view.gate += ((s.open ? 1 : 0) - view.gate) * slow; view.lid += ((s.torches ? 1 : 0) - view.lid) * slow;
      if (view.ghost && (view.ghost.a -= Draw.calm.matches ? 1 : dt / 0.9) <= 0) view.ghost = null;
      view.parts = view.parts.filter(p => (p.l -= dt) > 0); for (const p of view.parts) { p.x += p.vx * dt; p.y += p.vy * dt; }
      const ahead = view.trip ? null : guides.get(S), lit = []; let g = S;
      if (ahead) for (const k of ahead) { g = Rules.step(level(), g, ...Rules.DIRS[k]).state; lit.push(...g.route); } // a hint shows the drafts and passages on its way too
      Draw.room(level(), s, $('slot').getBoundingClientRect(), view, now, Menus.flame(), ahead && lit);
    }
    requestAnimationFrame(frame);
  }
  // with everything open, #level-12 or #room-2 in the address opens it: tools/book.html links here
  const asked = () => { const m = openAll && /^#(level|room)-(\d+)$/.exec(location.hash), l = m && (m[1] === 'room' ? ROOMS : LEVELS)[m[2] - 1]; if (l) play(ALL.indexOf(l)); };
  addEventListener('hashchange', asked);
  $('version').textContent = 'Build ' + $('version').dataset.build + ' · © 2026 Zengrove Games';
  Ads.init({ pause: hush, resume: hush }).then(() => {
    if (!canFull || standalone || Ads.own) document.body.classList.add('nofs');
    show('title'); asked(); requestAnimationFrame(frame);
  });
}
