#!/usr/bin/env node
/* Candle Crypt: Melt — browser test. Needs Playwright (npm i -g playwright).
   node tests/play.js [folder for screenshots]
   Plays every level to the end with real input, and checks undo, restart, saving and the layout on several screens. */
const path = require('path'), { chromium } = require('playwright'), { solve } = require('../tools/solver.js');
const Rules = require('../js/rules.js'), LEVELS = require('../js/levels.js');
const URL = 'file://' + path.join(__dirname, '../index.html'), shots = process.argv[2];
const KEY = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL: ' + m); } };
const wax = p => p.textContent('#waxn').then(Number);

async function progress(browser) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => ok(false, 'page error: ' + e));
  await p.goto(URL); await p.click('#tPlay');
  for (const [i, l] of LEVELS.entries()) {
    ok((await p.textContent('#lname')).startsWith(l.name), 'level ' + (i + 1) + ' should be ' + l.name);
    const s = solve(l).solutions[0];
    for (const m of s.path) await p.keyboard.press(KEY[m]);
    await p.waitForSelector('#end:not([hidden])', { timeout: 3000 }).catch(() => ok(false, l.name + ' did not end'));
    ok((await p.textContent('#endP')).includes(s.wax + ' wax left'), l.name + ': wax left differs from the solver');
    await p.keyboard.press('Enter');
  }
  ok(await p.getAttribute('body', 'data-screen') === 'levels', 'after the last level comes the level list');
  await p.reload(); await p.click('#tLevels');
  ok(await p.locator('.lv.done').count() === LEVELS.length, 'progress is kept after a reload');
  await p.close();
}

async function controls(browser) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => ok(false, 'page error: ' + e));
  await p.goto(URL); await p.click('#tLevels');
  ok(await p.locator('.lv:not([disabled])').count() === 1, 'a new player has only level 1 open');
  await p.click('.lv >> nth=0');
  await p.keyboard.press('d'); await p.keyboard.press('ArrowRight'); ok(await wax(p) === 6, 'two steps burn 2');
  await p.keyboard.press('a'); ok(await wax(p) === 6, 'no way back over the trail');
  await p.keyboard.press('r'); ok(await wax(p) === 8, 'R restarts');
  await p.keyboard.press('z'); ok(await wax(p) === 6, 'undo brings back a restart');
  await p.click('#undo'); await p.click('#undo'); ok(await wax(p) === 8, 'undo button'); ok(await p.isDisabled('#undo'), 'nothing left to undo');
  await p.mouse.move(600, 400); await p.mouse.down(); await p.mouse.move(680, 405, { steps: 4 }); await p.mouse.up(); ok(await wax(p) === 7, 'a swipe is one step');
  for (const k of ['Right', 'Right', 'Right', 'Down', 'Down', 'Down']) await p.keyboard.press('Arrow' + k);
  await p.keyboard.press('ArrowDown'); await p.waitForSelector('#end:not([hidden])'); ok((await p.textContent('#endT')) === 'Burnt out', 'wax 0 ends the try');
  await p.keyboard.press('z'); ok(await p.isHidden('#end') && await wax(p) === 1, 'undo after burning out');
  await p.keyboard.press('Escape'); await p.click('#oArrows'); await p.click('#oSound'); await p.click('#sClose'); ok(await p.isVisible('#pad'), 'arrows on');
  await p.click('#restart'); await p.click('[data-d=R]'); ok(await wax(p) === 7, 'on-screen arrow');
  await p.reload(); ok(await p.evaluate(() => document.body.classList.contains('arrows') && !Store.get('sound')), 'settings are kept');
  await p.close();
}

async function layout(browser, name, width, height, touch) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 }), p = await ctx.newPage();
  p.on('pageerror', e => ok(false, name + ' page error: ' + e));
  await p.goto(URL + '?unlock=all');
  if (shots) await p.screenshot({ path: path.join(shots, name + '-title.png') });
  await p.click('#tLevels'); if (shots) await p.screenshot({ path: path.join(shots, name + '-levels.png') });
  await p.click('.lv >> nth=8');
  for (const m of 'LDR') await p.keyboard.press(KEY[m]);
  for (const arrows of [false, true]) {
    await p.evaluate(a => document.body.classList.toggle('arrows', a), arrows); await p.waitForTimeout(250);
    const r = await p.evaluate(() => {
      const box = q => { const b = document.querySelector(q).getBoundingClientRect(); return b.width ? { q, l: b.left, t: b.top, r: b.right, b: b.bottom } : null; };
      const all = ['#menu', '#full', '#lname', '#meter', '#slot', '#hint', '#undo', '#restart', '#pad'].map(box).filter(Boolean), e = [];
      for (const a of all) {
        if (a.l < 0 || a.t < 0 || a.r > innerWidth || a.b > innerHeight) e.push(a.q + ' leaves the screen');
        for (const b of all) if (a.q < b.q && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) e.push(a.q + ' overlaps ' + b.q);
      }
      const h = document.querySelector('#hint'); if (h.scrollHeight > h.clientHeight + 1) e.push('hint text is cut');
      if (document.scrollingElement.scrollHeight > innerHeight) e.push('the page scrolls');
      const u = box('#undo'), s = box('#restart'), gap = Math.max(u.l - s.r, u.t - s.b, s.t - u.b);
      const room = document.querySelector('#slot').getBoundingClientRect(), tile = Math.min(room.width / 5.4, room.height / 8.5);
      if (tile < 24) e.push('tiles too small: ' + tile.toFixed(0)); if (gap < 24) e.push('restart too close to undo');
      return { e, tile: Math.round(tile), gap: Math.round(gap) };
    });
    console.log((name + (arrows ? ' + arrows' : '')).padEnd(26), 'tile ' + r.tile + 'px', ' undo-restart gap ' + r.gap + 'px'); r.e.forEach(m => ok(false, name + (arrows ? ' + arrows' : '') + ': ' + m));
    if (shots) await p.screenshot({ path: path.join(shots, name + (arrows ? '-arrows' : '-play') + '.png') });
  }
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  await Promise.all([progress(b), controls(b), layout(b, 'phone', 390, 844, true), layout(b, 'phone-side', 844, 390, true), layout(b, 'small', 360, 560, true),
    layout(b, 'small-side', 667, 320, true), layout(b, 'desktop', 1440, 900, false), layout(b, 'tablet', 820, 1180, true)]);
  await b.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
