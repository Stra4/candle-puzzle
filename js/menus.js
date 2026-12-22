/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   The screens around the game: level select, achievements with flame colours, settings. */
const Menus = (() => {
  const { $, el, icon, button, label, mask, lit, flames, paint } = UI;
  let on = {}, looking = null, trial = null; // trial: a locked flame colour borrowed for this visit

  const isDone = l => !!(mask(l) & 1);
  const isOpen = i => on.openAll || i === 0 || isDone(LEVELS[i]) || isDone(LEVELS[i - 1]) || !!Store.get('skipped')[LEVELS[i - 1].id];
  const mine = () => trial || Ach.flame(Ach.has(Store.get('flame')) ? Store.get('flame') : 'orange');

  /* ---- level select ---- */
  function tile(l) {
    const i = LEVELS.indexOf(l), m = mask(l), open = isOpen(i), b = button(el('b', '', '' + (i + 1)), () => on.play(i), 'lv');
    b.title = open ? l.name : ''; b.disabled = !open;
    b.setAttribute('aria-label', `Level ${i + 1}, ` + (open ? `${l.name}, ${lit(m)} of 3 flames` : 'locked'));
    if (isDone(l)) b.classList.add('done');
    b.append(open ? isDone(l) || !Store.get('skipped')[l.id] ? flames(m) : icon('skip') : icon('lock'));
    return b;
  }
  function levels() {
    const last = LEVELS.find(l => l.id === Store.get('last')) || LEVELS[0];
    $('lSum').replaceChildren(icon('flame', 'lit'), `${Ach.total()} / ${LEVELS.length * 3}`);
    $('grid').replaceChildren(...CHAPTERS.map((c, i) => {
      const n = c.levels.reduce((n, l) => n + lit(mask(l)), 0), t = Ach.clock(c.levels); // best times together, once every level has one
      return el('section', 'chap c' + i, el('h3', '', c.name, el('small', '', t ? el('span', 'tm', UI.clock(t)) : '', icon('flame', n ? 'lit' : ''), `${n} / ${c.levels.length * 3}`)), el('div', 'tiles', ...c.levels.map(tile)));
    }));
    const now = $('grid').children[last.chapter]; $('grid').scrollTop = last.chapter ? now.offsetTop - $('grid').offsetTop : 0;
  }

  /* ---- achievements ---- */
  function colours() {
    looking = looking || mine();
    $('colours').replaceChildren(...Ach.FLAMES.map(f => {
      const has = Ach.has(f.id), b = button(paint(icon('flame'), f), () => { looking = f; if (has) { trial = null; Store.set('flame', f.id); Sound.play('flame'); } colours(); }, 'swatch');
      if (!has) b.append(icon('lock', 'lk'));
      if (f === mine()) b.classList.add('on'); if (f === looking) b.classList.add('look');
      b.setAttribute('aria-label', f.name + ' flame' + (has ? '' : ', locked')); b.setAttribute('aria-pressed', f === mine());
      return b;
    }));
    const f = looking, from = Ach.source(f.id), has = Ach.has(f.id);
    $('colourP').replaceChildren(el('p', '', el('b', '', f.name), has ? (from ? ': ' + from.name : '') : ': ' + from.text));
    if (!has && f === trial) $('colourP').append(el('p', 'note', 'Yours until you close the game.'));
    else if (!has && Ads.on) $('colourP').append(button(label('Try it for this visit'), () => Ads.reward(() => { trial = f; Sound.play('flame'); colours(); }, () => UI.toast('No ad right now', 'Please try again later.', null)), 'small'));
  }
  function awards() {
    const got = Store.get('got'), done = Ach.DEFS.filter(d => got[d.id]).length;
    looking = null; colours(); $('aSum').textContent = `${done} / ${Ach.DEFS.length}`;
    $('achs').replaceChildren(...Ach.DEFS.map(d => {
      const have = !!got[d.id], n = have ? d.goal : Math.min(d.goal, d.value()), f = d.flame && Ach.flame(d.flame);
      const row = el('div', 'ach' + (have ? ' done' : ''), have ? paint(icon('flame'), f || Ach.flame('orange')) : icon('flame'),
        el('div', '', el('b', '', d.name), el('span', '', d.text + (f ? `. Gives the ${f.name} flame` : '') + '.')));
      if (d.goal > 1 && !have) { const bar = el('i', 'prog'); bar.style.setProperty('--p', n / d.goal); row.lastChild.append(bar); row.append(el('em', '', `${n.toLocaleString('en')} / ${d.goal.toLocaleString('en')}`)); }
      return row;
    }));
    $('achs').parentElement.scrollTop = 0;
  }

  /* ---- settings, also the pause menu ---- */
  let sure = 0;
  function sheet(playing) {
    $('sheetT').textContent = playing ? 'Paused' : 'Settings'; $('pauseB').hidden = !playing; $('sErase').hidden = playing; $('sErase').textContent = 'Erase progress'; sure = 0;
    for (const [id, key] of [['oSound', 'sound'], ['oMusic', 'music'], ['oArrows', 'arrows'], ['oClock', 'clock']]) $(id).checked = Store.get(key);
    $('oVol').value = Store.get('volume'); $('oAds').checked = Ads.on; $('adsRow').hidden = !on.openAll || Ads.own;
    $('sheet').hidden = false;
  }
  const classes = () => { document.body.classList.toggle('arrows', Store.get('arrows')); document.body.classList.toggle('clock', Store.get('clock')); };
  function init(handlers) {
    on = handlers; classes();
    for (const [id, key] of [['oSound', 'sound'], ['oMusic', 'music'], ['oArrows', 'arrows'], ['oClock', 'clock']])
      $(id).onchange = e => { Store.set(key, e.target.checked); classes(); Sound.refresh(); if (key === 'sound') Sound.play('lump'); };
    $('oVol').oninput = e => { Store.set('volume', +e.target.value); Sound.refresh(); };
    $('oVol').onchange = () => Sound.play('lump');
    $('oAds').onchange = e => { Ads.kind = e.target.checked ? 'test' : 'none'; };
    $('sErase').onclick = () => { if (!sure) { sure = 1; $('sErase').textContent = 'Tap again to erase everything'; } else { Store.erase(); location.reload(); } };
    $('sClose').onclick = () => { $('sheet').hidden = true; };
  }
  return { init, levels, awards, sheet, isOpen, isDone, flame: mine };
})();
