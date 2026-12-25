#!/usr/bin/env node
/* Candle Crypt: Melt — browser test. Needs Playwright (npm i -g playwright).
     node tests/play.js [folder for screenshots]
     ONLY=ads,phone node tests/play.js     only some parts
   Plays every level to the end with real input, and checks undo, restart, saving, flames, achievements,
   hints, skipping, the ad flow (with a test ad and with a stand-in for the CrazyGames SDK), touch,
   and the layout on several displays, with and without a notch. */
const path = require('path'), http = require('http'), fs = require('fs'), os = require('os'), { chromium } = require('playwright');
const Solve = require('../js/solve.js'), { LEVELS, CHAPTERS, ROOMS, ALL, STEP } = require('../js/levels.js');
const Rules = require('../js/rules.js');
const N = LEVELS.length, index = id => LEVELS.findIndex(l => l.id === id), card = id => `.lv >> nth=${ALL.findIndex(l => l.id === id)}`;
const ROOT = path.join(__dirname, '..'), shots = process.argv[2], KEY = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };
let bad = 0, URL = ''; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL: ' + m); } };
const best = l => { const r = Solve.all(l).list; return { quick: r[0], ember: r.find(s => s.ember), both: r.find(s => s.ember && s.steps === l.par) }; };
const keys = async (p, s) => { for (const k of s) await p.keyboard.press(KEY[k]); };
const text = (p, q) => p.textContent(q), wax = p => text(p, '#waxn').then(Number), store = (p, k) => p.evaluate(k => Store.get(k), k);
const ended = p => p.waitForSelector('#end:not([hidden])', { timeout: 4000 });

// the game is served over http, as it will be online
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f.startsWith(ROOT) ? f : '', (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[f.split('.').pop()] || 'text/plain' }); r.end(e ? '' : b); });
});

async function page(browser, name, opt = {}, query = '') {
  const c = await browser.newContext({ viewport: { width: 640, height: 400 }, ...opt }), p = await c.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => ok(false, name + ': page error: ' + e)); p.on('console', m => m.type() === 'error' && ok(false, name + ': ' + m.text()));
  if (opt.before) await opt.before(p, c);
  await p.goto(URL + query); await p.waitForFunction(() => document.querySelector('#version').textContent && document.body.dataset.screen === 'title');
  await p.evaluate(() => { Draw.pace = () => {}; }); // drawing without a graphics card is slow: keep the pictures sharp
  return p;
}

// all levels in order as a new player, always along the way that carries the ember out
async function progress(browser) {
  const p = await page(browser, 'progress', { reducedMotion: 'reduce' }); await p.click('#tPlay'); // reduced motion: no pause before the panel opens
  for (const [i, l] of LEVELS.entries()) {
    ok((await text(p, '#lvname')) === l.name, 'level ' + (i + 1) + ' should be ' + l.name);
    const s = best(l).ember; await keys(p, s.path);
    await ended(p).catch(() => ok(false, l.name + ' did not end'));
    ok((await text(p, '#endP')).includes(`${s.steps} steps, ${s.wax} wax left`), l.name + ': steps or wax differ from the solver');
    ok(await p.locator('#endF .lit').count() === (s.steps === l.par ? 3 : 2), l.name + ': wrong number of flames');
    const n = i + 1, room = n % STEP ? null : ROOMS[n / STEP - 1]; // every level brings a new ember here
    ok(await p.locator('#endE .five>.lit').count() === (n - 1) % STEP + 1, l.name + ': places filled with embers');
    ok(await store(p, 'hints') === 3 + Math.floor(n / STEP), l.name + ': a hint for every ' + STEP + ' embers');
    ok(await p.locator('#endB .warm').count() === (room ? 1 : 0), l.name + ': the way to a room only at the fifth ember');
    await p.keyboard.press('Enter');
  }
  ok(await p.getAttribute('body', 'data-screen') === 'levels', 'after the last level comes the level list');
  ok(await p.locator('.lv.done').count() === N, 'all levels are solved');
  await p.reload(); await p.click('#tLevels'); ok(await p.locator('.lv.done').count() === N, 'progress is kept after a reload');
  const got = await store(p, 'got');
  for (const id of ['crypt', 'caverns', 'crystal', 'magma', 'hollow', 'wind', 'core', 'flames30', 'flames60', 'ember1', 'ember20', 'ember40', 'sure', 'own', 'quick', 'race', 'sunset', 'thread']) ok(got[id], 'achievement ' + id);
  ok(await store(p, 'embers') === 3, 'the old field for embers is left alone');
  ok(await p.locator('.seal:not([disabled])').count() === ROOMS.length, 'all rooms are open');
  // the fewest steps everywhere completes the collection
  for (const [i, l] of LEVELS.entries()) { const b = best(l); if (b.ember.steps !== l.par) { await p.click(`.lv >> nth=${i}`); await keys(p, b.quick.path); await ended(p); await p.click('#menu', { force: true, timeout: 500 }).catch(() => {}); await p.evaluate(() => { document.querySelector('#sTitle').click(); document.querySelector('#tLevels').click(); }); } }
  ok((await text(p, '#lSum')) === `${3 * N} / ${3 * N}`, 'all flames'); ok(await p.locator('.chap:not(.sealed) .tm').count() === CHAPTERS.length, 'a time for every finished chapter'); ok((await store(p, 'got')).flames120, 'achievement for all flames');
  await p.keyboard.press('Escape'); await p.click('#tAwards');
  await p.click('[aria-label="Rainbow flame"]'); ok(await store(p, 'flame') === 'rainbow', 'the rainbow flame can be chosen');
  if (shots) await p.screenshot({ path: path.join(shots, 'awards.png') });
  await p.context().close();
}

async function controls(browser) {
  const p = await page(browser, 'controls'); await p.click('#tLevels');
  ok(await p.locator('.lv:not([disabled])').count() === 1, 'a new player has only level 1 open');
  await p.click('.lv >> nth=0'); ok(/arrow keys/.test(await text(p, '#hint')), 'the first text explains the controls');
  await p.keyboard.press('d'); ok((await text(p, '#hint')) === LEVELS[0].hint, 'then comes the hint of the level'); await p.keyboard.press('ArrowRight'); ok(await wax(p) === 6, 'two steps burn 2');
  await p.keyboard.press('a'); ok(await wax(p) === 6, 'no way back over the trail');
  await p.keyboard.press('r'); ok(await wax(p) === 8, 'R restarts');
  await p.keyboard.press('z'); ok(await wax(p) === 6, 'undo brings back a restart');
  await p.click('#undo'); await p.click('#undo'); ok(await wax(p) === 8, 'undo button'); ok(await p.isDisabled('#undo'), 'nothing left to undo');
  await keys(p, 'RRRRDDDD'); await ended(p); ok((await text(p, '#endT')) === 'Burnt out', 'wax 0 ends the try');
  await p.keyboard.press('z'); ok(await p.isHidden('#end') && await wax(p) === 1, 'undo after burning out');
  await p.keyboard.press('Escape'); for (const o of ['#oArrows', '#oSound', '#oMusic', '#oClock']) await p.click(o); await p.click('#sClose');
  ok(await p.isVisible('#pad'), 'arrows on'); ok(await p.isVisible('#clock'), 'clock on');
  await p.click('#restart'); await p.click('[data-d=R]'); ok(await wax(p) === 7, 'on-screen arrow');
  await p.reload(); ok(await p.evaluate(() => document.body.classList.contains('arrows') && document.body.classList.contains('clock') && !Store.get('sound') && !Store.get('music')), 'settings are kept');
  await p.click('#tSettings'); await p.click('#sErase'); await p.click('#sErase'); await p.waitForFunction(() => typeof Store !== 'undefined' && !Store.get('last') && document.body.dataset.screen === 'title'); ok(!Object.keys(await store(p, 'flames')).length && await store(p, 'sound'), 'erase progress');
  // the links of the level book open a level, but only where every level is open
  for (const [query, want] of [['?unlock=all#level-24', 'play'], ['?unlock=all#room-2', 'play'], ['#level-24', 'title'], ['#room-2', 'title']]) {
    await p.goto('about:blank'); await p.goto(URL + query); await p.waitForFunction(() => document.querySelector('#version').textContent);
    ok(await p.waitForFunction(w => document.body.dataset.screen === w, want, { timeout: 2000 }).catch(() => 0), query + ' should show: ' + want);
  }
  await p.context().close();
}

// swipe, drag and tap, with a real tile size
async function touch(browser) {
  const p = await page(browser, 'touch', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, '?unlock=all'); await p.click('#tLevels'); await p.click(card('the-chain'));
  const at = (x, y) => p.evaluate(([x, y]) => { const l = LEVELS.find(l => l.id === 'the-chain'), s = document.querySelector('#slot').getBoundingClientRect(), a = Draw.tileAt(l, s, 0, 0), b = Draw.tileAt(l, s, 1, 0), t = 1 / (b[0] - a[0]); return [(x + 0.5 - a[0]) * t, (y + 0.5 - a[1]) * t]; }, [x, y]);
  const cdp = await p.context().newCDPSession(p), send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
  await send('touchStart', 200, 700); await send('touchMove', 260, 702); await send('touchMove', 340, 702); await send('touchEnd'); ok(await wax(p) === 14, 'a long swipe is one step: ' + await wax(p));
  await p.keyboard.press('r');
  const [x1, y1] = await at(1, 2), [x2] = await at(4, 2), [, y2] = await at(4, 3);
  await Promise.all([send('touchStart', x1, y1), send('touchMove', x2, y1), send('touchEnd')]); ok(await wax(p) === 14, 'a quick flick from the candle is one step: ' + await wax(p));
  await p.keyboard.press('r'); await send('touchStart', x1, y1);
  for (let i = 1; i <= 12; i++) { await send('touchMove', x1 + (x2 - x1) * i / 12, y1); await p.waitForTimeout(35); } await p.waitForTimeout(250); ok(await wax(p) === 12, 'a slow drag leads the candle 3 tiles: ' + await wax(p));
  for (let i = 1; i <= 8; i++) { await send('touchMove', x2, y1 + (y2 - y1) * i / 8); await p.waitForTimeout(35); } await p.waitForTimeout(200); await send('touchEnd'); ok(await wax(p) === 11, 'and around the corner: ' + await wax(p));
  await p.keyboard.press('r'); await p.touchscreen.tap(...await at(2, 2)); ok(await wax(p) === 14, 'a tap on the next tile is a step');
  await p.touchscreen.tap(...await at(5, 1)); ok(await wax(p) === 14, 'a tap further away does nothing');
  await p.touchscreen.tap(...await at(2, 2)); ok(await wax(p) === 14, 'a tap on the candle does nothing');
  await p.context().close();
}

// hints, skipping, and a save from build 1; no ads, so everything is free
async function hints(browser) {
  const old = JSON.stringify({ done: { 'first-steps': 5, 'mind-your-head': 3, 'slow-burn': 1 }, last: 'cold-water', sound: false, volume: 40, arrows: false });
  const p = await page(browser, 'hints', { before: p => p.addInitScript(s => { if (!localStorage.length) localStorage.setItem('candlecrypt.melt.v1', s); }, old) });
  ok((await store(p, 'flames'))['mind-your-head'] === 1 && await store(p, 'volume') === 40, 'a save from build 1 still loads');
  await p.click('#tPlay'); ok((await text(p, '#lvname')) === 'Cold Water', 'and goes on where it stopped');
  ok(await p.isHidden('#adsRow'), 'no test switch for players');
  const l = LEVELS[2], from = await wax(p);
  await p.click('#lamp'); ok(await p.isHidden('#hFree') && await p.isHidden('#hSkip'), 'nothing is free at first'); ok(/one hint here is free/.test(await text(p, '#hNote')), 'but it says when');
  ok((await text(p, '#hUse')) === 'Use a hint (3)' && (await text(p, '#lampn')) === '3', 'three hints at the start');
  await p.click('#hUse'); ok((await text(p, '#hint')) === 'Follow the light.' && await store(p, 'hints') === 2 && (await text(p, '#lampn')) === '2', 'a hint is used');
  // walk into a lost position on purpose: a hint must lead back to one that can be won
  const lost = (() => { const R = require('../js/rules.js'); let s = R.start(l), way = ''; for (const k of 'LULLDRRUD') { const n = R.step(l, s, ...R.DIRS[k]).state; if (!n || n.dead) continue; s = n; way += k; if (!Solve.way(l, s)) return way; } return way; })();
  await keys(p, lost); await p.click('#lamp', { force: true }).catch(() => {}); if (await p.isHidden('#help')) await p.keyboard.press('h');
  await p.click('#hUse'); ok((await text(p, '#hint')).startsWith('That way was lost'), 'a hint leads out of a lost position (after ' + lost + ')');
  await p.click('#lamp'); await p.click('#hUse'); await p.click('#lamp'); ok(await store(p, 'hints') === 0 && await p.isDisabled('#hUse'), 'no hints left'); await p.click('#hClose');
  await p.keyboard.press('r');
  // three failed tries bring one free hint, once for this level, also after leaving it; and the skip button
  for (let i = 0; i < 3; i++) { await keys(p, 'LL'); await p.keyboard.press('r'); }
  await p.click('#lamp'); ok((await text(p, '#hFree')) === 'Free hint' && await p.isVisible('#hFree'), 'a free hint after three tries'); await p.click('#hFree'); ok((await text(p, '#hint')) === 'Follow the light.' && await store(p, 'hints') === 0, 'and it costs nothing');
  await p.click('#lamp'); ok(await p.isHidden('#hFree'), 'only one'); await p.click('#hClose');
  await p.reload(); await p.click('#tPlay'); for (let i = 0; i < 3; i++) { await keys(p, 'LL'); await p.keyboard.press('r'); }
  await p.click('#lamp'); ok(await p.isHidden('#hFree'), 'not again after coming back'); await p.click('#hClose');
  await p.click('#lamp'); ok(await p.isVisible('#hSkip'), 'skip after three tries'); await p.click('#hSkip'); ok((await text(p, '#lvname')) === 'Shrink to Fit', 'skip opens the next level');
  ok(from === l.wax && !((await store(p, 'flames'))['cold-water'] & 7), 'a skipped level gives no flame');
  await p.keyboard.press('Escape'); await p.click('#sLevels'); ok(await p.locator('.lv:not([disabled])').count() === 4, 'four levels open');
  await p.context().close();
}

// a save from build 3, in the middle of the game: nothing is lost, and what was open stays open
async function moved(browser) {
  const OLD = 'first-steps mind-your-head cold-water shrink-to-fit too-tall two-doorways long-drip down-to-the-wick the-chain reach-higher damp-walls pull-and-duck reach-and-crawl roots-and-rust long-way-down rekindled first-light'.split(' ');
  const save = (n, embers, pocket, more = {}) => JSON.stringify({ done: Object.fromEntries(OLD.slice(0, n).map(i => [i, 2])), last: OLD[n - 1], sound: false, music: false, volume: 40, flames: Object.fromEntries(OLD.slice(0, n).map((i, k) => [i, k < embers ? 31 : 29])), time: { 'first-steps': 4.2 }, skipped: {}, embers: pocket, stats: { steps: 900 }, got: { sunset: 1, flames120: 1, flames30: 1 }, flame: 'black', ...more });
  const load = async s => { const p = await page(browser, 'moved', { before: p => p.addInitScript(s => { if (!localStorage.length) localStorage.setItem('candlecrypt.melt.v1', s); }, s) }); await p.click('#tLevels'); return p; };
  let p = await load(save(16, 12, 14));
  ok(await store(p, 'hints') === 5, 'hints: 3 and one for every five embers, not all 14'); ok(await store(p, 'embers') === 14, 'the old field keeps its value');
  ok((await text(p, '#lSum')).startsWith(String(12 * 3 + 4 * 2)), 'all flames are there'); ok((await store(p, 'time'))['first-steps'] === 4.2 && await store(p, 'flame') === 'black', 'times and the black flame are kept');
  ok(await p.locator('.seal:not([disabled])').count() === 2, '12 embers open two rooms at once'); ok(await p.locator('.seal .need').first().textContent() === '15', 'the third says what it needs');
  ok(await p.isEnabled(card('first-light')), 'the level that was next is still open, though new ones came before it'); ok(await p.isEnabled(card('both-sides')) && await p.isEnabled(card('under-the-gate')), 'and so are the new ones on the way');
  ok(await p.isDisabled(card('light-then-crawl')), 'but not what comes later'); ok(await p.locator('.lv.done').count() === 16, 'solved levels stay solved');
  // into a room: no ember, no free hint, no skip, a flame outside the total
  const r = ROOMS[0], sum = await text(p, '#lSum'); await p.click(card(r.id)); ok((await text(p, '#lvno')) === 'Sealed Room I' && await p.isHidden('#emb'), 'a room has a Roman number and no ember');
  const s = Solve.all(r).list[0].path; for (let i = 0; i < 3; i++) { await keys(p, s.slice(0, 2)); await p.keyboard.press('r'); }
  await p.click('#lamp'); ok(await p.isHidden('#hFree') && await p.isHidden('#hSkip') && await p.isEnabled('#hUse'), 'only your own hints in a room'); await p.click('#hUse'); ok((await text(p, '#hint')) === 'Follow the light.' && await store(p, 'hints') === 4, 'a hint works in a room');
  await p.keyboard.press('r'); await keys(p, s); await ended(p); ok((await text(p, '#endT')) === 'Unsealed' && await p.locator('#endF svg').count() === 1 && await p.locator('#endE *').count() === 0, 'a room gives one flame');
  await p.click('#endB .main'); ok((await text(p, '#lvname')) === 'Both Sides', 'after a room the levels go on'); await p.keyboard.press('Escape'); await p.click('#sLevels');
  ok((await text(p, '#lSum')) === sum && new RegExp('1 / ' + ROOMS.length + '$').test(await text(p, '.sealed h3')), 'the flame of a room is counted on its own'); await p.context().close();
  p = await load(save(16, 12, 1)); ok(await store(p, 'hints') === 1, 'someone who had one ember left has one hint'); await p.context().close();
  // the fifth ember: a hint, the seal, and the way into the room
  p = await load(save(9, 4, 5, { got: {} })); ok(await store(p, 'hints') === 3, 'four embers bring nothing extra'); ok(await p.isDisabled(card(ROOMS[0].id)), 'the first room is sealed');
  await p.click(card('too-tall')); await keys(p, best(LEVELS[4]).ember.path); await ended(p);
  ok(/\+1 hint.*Room I melts/.test(await text(p, '#endE')) && await store(p, 'hints') === 4, 'the fifth ember'); await p.click('#endB .warm'); ok((await text(p, '#lvname')) === ROOMS[0].name, 'the button leads into the room');
  await p.keyboard.press('Escape'); await p.click('#sLevels'); await p.click(card('too-tall')); await keys(p, best(LEVELS[4]).ember.path); await ended(p); ok(await store(p, 'hints') === 4 && await p.locator('#endE *').count() === 0, 'the same ember counts once');
  await p.context().close();
}

// a save from build 5: chapters grew, the rooms are in a new order, and still nothing is lost
async function moved5(browser) {
  const OLD = ('first-steps mind-your-head cold-water shrink-to-fit too-tall two-doorways long-drip down-to-the-wick both-sides in-and-out soaked long-way-round the-chain pull-and-duck reach-and-crawl ' +
    'reach-higher roots-and-rust damp-walls long-way-down rekindled under-the-gate easy-reach one-chain-two-gates crawlspace first-light light-then-crawl not-too-small crystal-gate ' +
    'twin-torches middle-way glass-corridors so-close cold-flame close-quarters ring-of-torches deep-crossing the-brazier burn-a-way-back red-iron there-and-back two-fires soft-wax ' +
    'furnace-door magma-heart fire-and-water boiling-point double-burn through-the-water the-descent near-the-door warm-stone the-last-chain burning-low by-a-thread heart-of-the-world ' +
    'one-size-smaller iron-throat twice-through-fire everything-at-once the-last-flame').trim().split(' ');
  const save = (n, embers, rooms, more = {}) => JSON.stringify({ done: {}, last: OLD[Math.min(n, OLD.length - 1)], sound: false, music: false, volume: 40, hints: 7, embers: 3, freed: { 'first-steps': 1 }, open: {}, skipped: {}, kept: {}, stats: { steps: 900, torch: 12 },
    flames: Object.fromEntries([...OLD.slice(0, n).map((i, k) => [i, k < embers ? 31 : 29]), ...rooms.map(i => ['sealed-' + i, 1])]), time: Object.fromEntries(OLD.slice(0, n).map(i => [i, 9])), got: {}, flame: 'orange', ...more });
  const load = async s => { const p = await page(browser, 'moved5', { before: p => p.addInitScript(s => { if (!localStorage.length) localStorage.setItem('candlecrypt.melt.v1', s); }, s) }); await p.click('#tLevels'); return p; };
  const open = p => p.evaluate(() => ALL.filter(Menus.isOpen).map(l => l.id)), all = (list, has) => list.filter(i => !has.includes(i)).join();
  // in the middle: 30 levels, 22 embers, rooms 1 to 4 were open and number 2 is solved
  let p = await load(save(30, 22, [2], { got: { crypt: 1, flames30: 1, ember20: 1 }, flame: 'white' })), o = await open(p);
  ok(!all(OLD.slice(0, 31), o), 'levels that were open are closed: ' + all(OLD.slice(0, 31), o)); ok(!all(['sealed-1', 'sealed-2', 'sealed-3', 'sealed-4'], o), 'rooms that were open are closed: ' + all(['sealed-1', 'sealed-2', 'sealed-3', 'sealed-4'], o));
  ok(!all(ROOMS.filter(r => r.need <= 22).map(r => r.id), o), '22 embers open the first four rooms too'); ok(!o.includes('the-last-flame') && !o.includes('sealed-12') && !o.includes(OLD[31]), 'but nothing that was closed');
  ok(await p.locator('.seal.done').count() === 1 && await p.locator('.lv.done:not(.seal)').count() === 30, 'solved stays solved'); ok((await text(p, '#lSum')).startsWith(22 * 3 + 8 * 2 + ' / '), 'all flames are there');
  ok(await store(p, 'hints') === 7 && await store(p, 'flame') === 'white' && (await store(p, 'got')).ember20 === 1 && (await store(p, 'time'))[OLD[3]] === 9 && (await store(p, 'freed'))['first-steps'] === 1, 'hints, colour, achievements, times');
  ok(await p.evaluate(() => Menus.flame().id) === 'white', 'the colour is still worn');
  await p.click(card('first-steps')); await keys(p, best(LEVELS[0]).quick.path); await ended(p); await p.reload(); await p.click('#tLevels'); ok((await open(p)).join() === o.join(), 'and the same after saving in this build'); await p.context().close();
  // the 20th ember: its room was open already, so it brings the hint and says nothing of a seal
  const same = ROOMS.findIndex((r, i) => /^sealed-[123]$/.test(r.id) && i > 2), n = (same + 1) * 5;
  p = await load(save(Math.max(20, n), n - 1, [])); const l = LEVELS.find(l => l.id === OLD[n - 1]); if (n <= 20) { await p.click(card(l.id)); await keys(p, best(l).ember.path); await ended(p); ok((await text(p, '#endE')) === '+1 hint.' && await p.locator('#endB .warm').count() === 0 && await store(p, 'hints') === 8, 'a room that was open is not opened again: ' + await text(p, '#endE')); } await p.context().close();
  // everything solved in build 5
  p = await load(save(60, 60, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], { got: { sealed: 1, flames120: 1, core: 1 }, flame: 'black' })); o = await open(p);
  ok(!all([...OLD, ...LEVELS.map(l => l.id)], o), 'after the last level everything new is open'); ok(!all(Array.from({ length: 12 }, (x, i) => 'sealed-' + (i + 1)), o), 'all twelve rooms stay open'); ok(await p.locator('.seal.done').count() === 12, 'and solved');
  ok(await p.evaluate(() => Ach.has('black') && Ach.has('rainbow') && Ach.has('gold')), 'the colours that were earned stay'); ok(await p.evaluate(() => Menus.flame().id) === 'black', 'the black flame is still worn');
  await p.context().close();
}

// the black flame: for every Sealed Room, and still there for whoever earned it by being fast before build 5
async function sealed(browser) {
  const save = (rooms, more) => JSON.stringify({ done: {}, sound: false, music: false, hints: 3, flames: Object.fromEntries([...LEVELS.map(l => [l.id, 3]), ...ROOMS.slice(0, rooms).map(l => [l.id, 1])]), got: {}, ...more });
  const load = async s => { const p = await page(browser, 'sealed', { before: p => p.addInitScript(s => { if (!localStorage.length) localStorage.setItem('candlecrypt.melt.v1', s); }, s) }); return p; };
  const black = p => p.evaluate(() => Ach.has('black'));
  let p = await load(save(ROOMS.length - 1, {})), l = ROOMS[ROOMS.length - 1];
  ok(!await black(p), 'one room is missing, no black flame'); await p.click('#tLevels'); ok(await p.locator('.seal:not([disabled])').count() === ROOMS.length, 'all embers open all rooms');
  await p.click(card(l.id)); await keys(p, Solve.all(l).list[0].path); await ended(p); ok(await black(p) && (await store(p, 'got')).sealed === 1, 'the last room brings the black flame'); await p.context().close();
  p = await load(save(0, { got: { sunset: 1 }, flame: 'black' })); ok(await black(p) && (await store(p, 'flame')) === 'black', 'earned before build 5: kept');
  await p.click('#tLevels'); await p.click('.lv >> nth=0'); await keys(p, Solve.all(LEVELS[0]).list[0].path); await ended(p); await p.reload(); ok(await black(p), 'and still there after saving'); await p.context().close();
  p = await load(save(0, { kept: {}, got: { sunset: 1 } })); ok(!await black(p), 'from now on speed does not bring it'); await p.context().close();
}

// every hint on every level, from the start to the end, for each of the three flames
async function guided(browser, half) { // in two halves, side by side
  const p = await page(browser, 'guided', { reducedMotion: 'reduce' }, '?unlock=all'); await p.evaluate(() => { Store.set('hints', 999); Store.set('sound', false); Store.set('music', false); }); await p.click('#tLevels');
  let slow = 0;
  for (const [i, l] of ALL.entries()) {
    if (i % 2 !== half) continue;
    await p.click(`.lv >> nth=${i}`);
    for (const want of l.room ? [1] : [1, 2, 4]) {
      const m = (await store(p, 'flames'))[l.id] || 0;
      if ((want === 1 && m & 1) || (want === 2 && m & 2) || (want === 4 && (m & 4 || !(m & 2)))) continue;
      for (let n = 0; n < 14 && await p.isHidden('#end'); n++) {
        slow = Math.max(slow, await p.evaluate(() => { const t = performance.now(); document.querySelector('#lamp').click(); document.querySelector('#hUse').click(); return performance.now() - t; }));
        ok((await text(p, '#hint')) === 'Follow the light.', `${l.name}: following a hint must never lead into a lost position`);
        const path = await p.evaluate(() => window.__guide()); await keys(p, path); await p.waitForTimeout(20); if (await p.evaluate(() => window.__won())) await ended(p);
      }
      ok(((await store(p, 'flames'))[l.id] & want) === want, `${l.name}: hints lead to flame ${want}`);
      await p.keyboard.press('r').catch(() => {}); await p.evaluate(() => document.querySelector('#endB .btn') && !document.querySelector('#end').hidden && document.querySelector('#endB .btn').click());
    }
    await p.evaluate(() => document.querySelector('#sLevels').click());
  }
  console.log('hints'.padEnd(30), 'slowest ' + slow.toFixed(0) + ' ms'); await p.context().close();
}

// the test ad: reward only after it was watched, breaks only between levels
async function ads(browser) {
  const p = await page(browser, 'ads', { reducedMotion: 'reduce' }, '?ads=test'); const watch = async () => { await p.waitForSelector('#fakead', { timeout: 1500 }); await p.waitForSelector('#fakead', { state: 'detached', timeout: 6000 }); };
  await p.click('#tPlay'); await p.click('#lamp'); ok((await text(p, '#hFree')) === 'Watch an ad: free hint', 'the button says it is an ad');
  await p.click('#hFree'); await p.waitForSelector('#fakead'); const w = await wax(p); await keys(p, 'RD'); ok(await wax(p) === w, 'nothing moves during an ad'); await watch(); ok((await text(p, '#hint')) === 'Follow the light.', 'the hint comes after the ad');
  await p.click('#lamp'); ok(await p.isDisabled('#hFree') && /0:5\d|1:00/.test(await text(p, '#hFree')), 'the next hint for an ad has to wait'); await p.click('#hClose');
  await keys(p, best(LEVELS[0]).ember.path); await ended(p); ok((await text(p, '#endX')) === 'Watch an ad: +1 hint', 'offer for the first ember');
  const n = await store(p, 'hints'); await p.click('#endX .btn'); await watch(); ok(await store(p, 'hints') === n + 1, '+1 hint after the ad');
  for (let i = 0; i < 5; i++) { await p.click('#endB .main'); ok(await p.locator('#fakead').count() === 0, 'no break this early'); await keys(p, best(LEVELS[i + 1]).quick.path); await ended(p); }
  await p.evaluate(() => { const t = performance.now(); performance.now = () => t + 2e5; }); // more than three minutes later
  await p.click('#endB .main'); await watch(); ok((await text(p, '#lvname')) === LEVELS[6].name, 'a break between levels, then the next level');
  await p.evaluate(() => { const l = LEVELS[6]; Store.get('stats'); }); await p.keyboard.press('Escape'); await p.click('#sTitle'); await p.click('#tAwards');
  await p.click('[aria-label="Blue flame, locked"]'); await p.click('#colourP .btn'); await watch(); ok(await p.locator('.swatch.on').getAttribute('aria-label') === 'Blue flame, locked' && await store(p, 'flame') === 'orange', 'a locked flame can be tried, but is not kept');
  await p.context().close();
}

// a stand-in for the CrazyGames SDK, to check that we call it correctly
async function crazy(browser) {
  const sdk = `window.calls=[];const mem={};let mode='ok';window.CrazyGames={SDK:{environment:'crazygames',async init(){calls.push('init')},setMode(m){mode=m},
    ad:{requestAd(t,c){calls.push('ad:'+t);setTimeout(()=>{if(mode==='fail')return c.adError({code:'unfilled'});c.adStarted();setTimeout(()=>c.adFinished(),60)},20)}},
    game:{gameplayStart(){calls.push('start')},gameplayStop(){calls.push('stop')},happytime(){calls.push('happy')}},
    data:{getItem:k=>k in mem?mem[k]:null,setItem(k,v){mem[k]=v;calls.push('save')},removeItem(k){delete mem[k]}}}};`;
  const p = await page(browser, 'crazy', { before: (p, c) => c.route('https://sdk.crazygames.com/**', r => r.fulfill({ contentType: 'text/javascript', body: sdk })) }, '?ads=crazygames');
  const calls = () => p.evaluate(() => calls.filter(c => c !== 'save').join(' '));
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('#tFull')).visibility) === 'hidden', 'no full screen button of our own on CrazyGames');
  await p.click('#tPlay'); await p.waitForTimeout(80); ok((await calls()) === 'init start', 'gameplay starts: ' + await calls());
  await p.click('#lamp'); await p.waitForTimeout(60); await p.evaluate(() => CrazyGames.SDK.setMode('fail')); await p.click('#hFree'); await p.waitForTimeout(150);
  ok((await text(p, '#hint')) !== 'Follow the light.' && (await text(p, '#toast b')) === 'No ad right now', 'no ad, no reward');
  await p.evaluate(() => CrazyGames.SDK.setMode('ok')); await p.click('#lamp'); await p.click('#hFree'); await p.waitForTimeout(250); ok((await text(p, '#hint')) === 'Follow the light.', 'reward after the ad');
  ok((await calls()) === 'init start stop ad:rewarded start stop ad:rewarded start', 'gameplay stops for panels and ads: ' + await calls());
  await keys(p, best(LEVELS[0]).quick.path); await ended(p); ok(await p.evaluate(() => JSON.parse(CrazyGames.SDK.data.getItem('candlecrypt.melt.v1')).flames['first-steps'] & 1) === 1, 'progress is saved with the platform'); ok(!await p.evaluate(() => localStorage.getItem('candlecrypt.melt.v1')), 'and only there');
  await p.context().close();
  // the platform does not answer: the game starts without ads
  const q = await page(browser, 'blocked', { before: (p, c) => c.route('https://sdk.crazygames.com/**', r => r.fulfill({ contentType: 'text/javascript', body: '' })) }, '?ads=crazygames');
  await q.click('#tPlay'); await q.click('#lamp'); ok(await q.isHidden('#hFree') && await q.isEnabled('#hUse'), 'without the platform the rules without ads apply'); await q.context().close();
}

const SIZES = [['phone', 390, 844, true, { top: 59, bottom: 34 }], ['phone-side', 844, 390, true, { left: 59, right: 59, bottom: 21 }], ['small', 360, 560, true], ['small-side', 667, 320, true],
  ['iphone-se', 320, 480, true], ['desktop', 1440, 900, false], ['portal', 907, 510, false], ['narrow', 430, 800, false], ['tablet', 820, 1180, true], ['tablet-side', 1180, 820, true]];
async function layout(browser, name, width, height, touch, notch) {
  const p = await page(browser, name, { viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 }, '?unlock=all');
  if (notch) { const c = await p.context().newCDPSession(p); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: 0, ...notch } }).catch(e => ok(false, 'notch: ' + e.message)); await p.waitForTimeout(100); }
  const safe = { top: 0, left: 0, right: 0, bottom: 0, ...notch }, shot = async n => { if (shots) await p.screenshot({ path: path.join(shots, `${name}-${n}.png`) }); };
  // nothing leaves the safe part of the display, nothing overlaps, no text is cut
  const look = (what, list, inside) => p.evaluate(([list, inside, safe]) => {
    const box = q => [...document.querySelectorAll(q)].map(e => { const list = !!e.closest('#grid'); // a long list scrolls: up and down only its frame counts
      const b = e.getBoundingClientRect(); return b.width && getComputedStyle(e).visibility !== 'hidden' ? { q, list, l: b.left, t: b.top, r: b.right, b: b.bottom } : null; }).filter(Boolean), e = [];
    const all = list.flatMap(box);
    for (const [i, a] of all.entries()) {
      if (a.l < safe.left - .5 || a.r > innerWidth - safe.right + .5 || !a.list && (a.t < safe.top - .5 || a.b > innerHeight - safe.bottom + .5)) e.push(a.q + ' leaves the display');
      if (!inside) for (const b of all.slice(i + 1)) if (a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) e.push(a.q + ' overlaps ' + b.q);
    }
    if (document.scrollingElement.scrollHeight > innerHeight || document.scrollingElement.scrollWidth > innerWidth) e.push('the page scrolls');
    for (const b of document.querySelectorAll('.btn:not(#lamp),#hint,#lname')) if (b.offsetParent && (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 2)) e.push('text is cut in ' + (b.id || b.textContent));
    return [...new Set(e)];
  }, [list, inside, safe]).then(e => e.forEach(m => ok(false, `${name} ${what}: ${m}`)));

  await look('title', ['#title h1', '.stack .btn', '#tSettings', '#tFull', '.ver']); await shot('title');
  await p.click('#tLevels'); await look('levels', ['#levels header', '.chap:first-child .btn']); await shot('levels'); await p.click('#levels .back');
  await p.click('#tAwards'); await look('awards', ['#awards header', '.swatch']); await shot('awards'); await p.click('#awards .back');
  // the longest name and the longest hint text are the hard cases
  const long = f => ALL.reduce((a, l, i) => f(l) > f(ALL[a]) ? i : a, 0), tries = [...new Set([long(l => l.name.length), long(l => l.hint.length), long(l => l.map.length * 100 + l.hint.length), N + 2])];
  const PLAY = ['#menu', '#full', '#lname', '#meter', '#slot', '#hint', '#lamp', '#undo', '#restart', '#pad'];
  for (const arrows of [false, true]) {
    await p.evaluate(a => { document.body.classList.toggle('arrows', a); document.body.classList.add('clock'); }, arrows); let tile = 999;
    for (const i of tries) {
      await p.evaluate(() => document.querySelector('#tLevels').click()); await p.click(`.lv >> nth=${i}`); await p.keyboard.press(KEY[Solve.all(ALL[i]).list[0].path[0]]); await p.waitForTimeout(60);
      await look(`level ${i + 1}${arrows ? ' + arrows' : ''}`, PLAY);
      tile = Math.min(tile, await p.evaluate(i => { const s = document.querySelector('#slot').getBoundingClientRect(), a = Draw.tileAt(ALL[i], s, 0, 0), b = Draw.tileAt(ALL[i], s, 1, 0); return 1 / (b[0] - a[0]); }, i));
    }
    const gap = await p.evaluate(() => { const [u, s, l] = ['undo', 'restart', 'lamp'].map(i => document.getElementById(i).getBoundingClientRect()), d = (a, b) => Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom); return [d(u, s), d(u, l)]; });
    if (tile < (arrows ? 20 : 25)) ok(false, name + ': tiles too small'); if (gap[0] < 24) ok(false, name + ': restart too close to undo'); if (gap[1] < 8) ok(false, name + ': lamp too close to undo');
    console.log((name + (arrows ? ' + arrows' : '')).padEnd(30), 'tile ' + tile.toFixed(0) + 'px', ' undo to restart ' + gap[0].toFixed(0) + 'px, to lamp ' + gap[1].toFixed(0) + 'px'); await shot(arrows ? 'arrows' : 'play');
  }
  // panels: they may scroll inside, but must stay on the display
  await p.evaluate(() => { document.body.classList.remove('arrows'); }); await p.click('#menu'); await look('settings', ['#sheet .box'], true); await shot('settings'); await p.click('#sClose');
  await p.click('#lamp'); await look('hint panel', ['#help .box'], true); await shot('help'); await p.click('#hClose');
  await p.evaluate(() => document.querySelector('#tLevels').click()); await p.evaluate(() => { document.querySelector('#grid').scrollTop = 1e5; }); ok(await p.evaluate(b => [...document.querySelectorAll('.sealed .btn')].pop().getBoundingClientRect().bottom <= innerHeight - b, safe.bottom), name + ': the last room cannot be reached'); await look('rooms', ['.sealed .btn', '.sealed h3', '.sealed .note']); await shot('rooms');
  await p.click(`.lv >> nth=${N - 1}`); await p.waitForTimeout(700); await shot('last');
  // the fullest end panel: the fifth ember, all three flames asked for, and an offer
  await p.evaluate(() => { Ads.kind = 'test'; LEVELS.slice(0, 4).forEach(l => { Store.get('flames')[l.id] = 3; }); });
  await keys(p, best(LEVELS[N - 1]).ember.path); await ended(p); await p.waitForTimeout(2900); await look('end panel', ['#end .box'], true); ok(await p.locator('#endB .warm').count() === 1, name + ': fifth ember'); await shot('end');
  await p.context().close();
}

// the secret passage and the draft: first the rules alone, then on the page
async function air(browser) {
  const go = (wax, path, ...map) => { // plays a small room and gives the last state, or why it was blocked
    const l = { wax, map: ['#######', ...map, '#######'] }; let s = Rules.start(l);
    for (const k of path) { const r = Rules.step(l, s, ...Rules.DIRS[k]); if (!r.state) return r; s = r.state; } return s;
  };
  const is = (s, x, y, wax, what) => ok(s.x === x && s.y === y && s.wax === wax, `${what}: at ${s.x},${s.y} with ${s.wax}${s.blocked || ''}`);
  is(go(9, 'R', '#@p.p.#'), 4, 1, 8, 'a passage is one step'); is(go(9, 'RR', '#@p.p.#'), 5, 1, 7, 'and on from the other end');
  ok(go(9, 'RLL', '#@p.p.#').blocked === 'wax', 'the near end is shut after it');
  is(go(16, 'RRL', '#@p#pb#'), 2, 1, 13, 'a brazier opens both ends again');
  is(go(9, 'R', '#@>...#'), 5, 1, 8, 'a draft is one step, as far as the wall'); ok(go(9, 'R', '#@>...#').trail.length === 4 && go(9, 'R', '#@>...#').steps === 1, 'every tile passed is shut');
  is(go(9, 'R', '#@>.o.#'), 4, 1, 14, 'it stops on wax, which works'); is(go(9, 'R', '#@>.v.#'), 3, 1, 8, 'before a hole'); is(go(3, 'R', '#@>.v.#'), 3, 1, 2, 'also when Short');
  is(go(9, 'R', '#@>.G.#'), 3, 1, 8, 'before a shut gate'); is(go(16, 'RR', '#@L>G.#'), 5, 1, 14, 'through an open gate'); is(go(9, 'R', '#@>.E.#', '#....t#'), 3, 1, 8, 'before sealed stairs');
  ok(go(2, 'R', '#@>.E.#').win && go(1, 'R', '#@>.E.#').dead, 'onto open stairs, with wax left'); ok(go(11, 'R', '#@>.L.#').open && !go(10, 'R', '#@>.L.#').open, 'the chain counts the height before the step');
  is(go(9, 'R', '#@>._.#', '#.....#', '#.....#'), 4, 3, 8, 'one draft into another'); is(go(9, 'R', '#@>.p.#', '#....p#'), 5, 2, 8, 'a draft into a passage');
  is(go(9, 'L', '#..>@.#'), 3, 1, 8, 'against the draft: it only holds you');

  const p = await page(browser, 'air', {}, '?unlock=all'), D = LEVELS.find(l => l.id === 'carried-away'); await p.click('#tLevels'); // with the motion on
  const start = l => p.evaluate(i => { document.querySelector('#tLevels').click(); document.querySelectorAll('.lv')[i].click(); }, ALL.indexOf(l)), some = CHAPTERS.filter(c => 'hollow wind'.includes(c.look)).flatMap(c => [c.levels[0], c.levels[7], c.levels[15]]);
  for (const l of some) { // keys faster than the candle travels
    const s = Solve.all(l).list[0]; await start(l); await keys(p, s.path); await ended(p).catch(() => ok(false, l.name + ' did not end')); ok((await text(p, '#endP')).includes(`${s.steps} steps, ${s.wax} wax left`), l.name + ': the page and the solver differ');
  }
    // undo and restart while the candle is still on its way
    await p.evaluate(() => { Store.get('flames')['carried-away'] = 0; }); await start(D); await keys(p, 'RRR'); await p.keyboard.press('z'); ok(await wax(p) === 10 && /^2 /.test(await text(p, '#stepn')), 'undo takes the whole draft back');
    await keys(p, 'R'); await p.keyboard.press('r'); ok(await wax(p) === 12, 'restart in a draft'); await p.keyboard.press('z'); ok(await wax(p) === 9, 'and undone');
  // a finger that leads the candle lets go of it when a draft or a passage takes it away
  await start(D); await p.waitForTimeout(400);
  const at = (x, y) => p.evaluate(([x, y]) => { const s = document.querySelector('#slot').getBoundingClientRect(), l = ALL.find(l => l.id === 'carried-away'), a = Draw.tileAt(l, s, 0, 0), b = Draw.tileAt(l, s, 1, 0), u = b[0] - a[0]; return [(x + .5 - a[0]) / u, (y + .5 - a[1]) / u]; }, [x, y]);
  await p.mouse.move(...await at(2, 1)); await p.mouse.down(); await p.waitForTimeout(350); for (const x of [3, 4, 5]) { await p.mouse.move(...await at(x, 1), { steps: 4 }); await p.waitForTimeout(150); }
  await p.waitForTimeout(900); ok(/^3/.test(await text(p, '#stepn')) && await wax(p) === 9, 'led into a draft: ' + await text(p, '#stepn')); await p.mouse.up(); await p.context().close();
}

// a window with no room left for the candle must not freeze the title
async function tiny(browser) {
  for (const [width, height] of [[300, 300], [250, 250], [400, 200]]) {
    const c = await browser.newContext({ viewport: { width, height } }), p = await c.newPage(); p.goto(URL).catch(() => {});
    const alive = p.waitForFunction(() => document.querySelector('#version').textContent && new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))).then(() => true, () => false);
    const fine = await Promise.race([alive, new Promise(r => setTimeout(r, 6000, false))]);
    ok(fine, `title freezes at ${width}x${height}`); if (!fine) return; await c.close();
  }
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r)); URL = `http://127.0.0.1:${server.address().port}/`;
  // the parts do not depend on each other: as many at a time as there are processors, the long ones first
  const parts = [['guided', b => guided(b, 0)], ['guided2', b => guided(b, 1)], ['air', air], ['moved', moved], ['moved5', moved5], ['sealed', sealed], ['ads', ads], ...SIZES.map(s => [s[0], b => layout(b, ...s)]), ['progress', progress], ['touch', touch], ['controls', controls], ['crazy', crazy], ['hints', hints], ['tiny', tiny]];
  const only = process.env.ONLY && process.env.ONLY.split(','), todo = parts.filter(([n]) => !only || only.includes(n));
  await Promise.all(Array.from({ length: Math.min(6, os.cpus().length) }, async () => {
    const b = await chromium.launch();
    for (let t; (t = todo.shift());) await t[1](b).catch(e => ok(false, t[0] + ' stopped: ' + e.message.split('\n')[0]));
    await b.close();
  }));
  server.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
