/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   Small pieces that every screen uses: elements, icons, the three flames of a level, short messages. */
const UI = (() => {
  const $ = id => document.getElementById(id), SVG = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
  const icon = (name, cls = '') => {
    const s = document.createElementNS(SVG, 'svg'), u = document.createElementNS(SVG, 'use');
    s.setAttribute('class', cls); u.setAttribute('href', '#i-' + name); s.append(u); return s;
  };
  const button = (label, fn, cls = '') => { const b = el('button', ('btn ' + cls).trim(), ...[].concat(label)); b.onclick = fn; return b; };
  // what an ad gives is free when there are no ads; with ads the label says so and carries the small video sign
  const label = text => Ads.on ? [icon('video'), el('span', '', 'Watch an ad: ' + text[0].toLowerCase() + text.slice(1))] : [el('span', '', text)];

  const BITS = [1, 2, 4]; // reached the stairs, carried the ember out, fewest steps
  const mask = l => Store.get('flames')[l.id] || 0;
  const lit = m => BITS.filter(b => m & b).length;
  const SIGN = { 1: 'flame', 2: 'ember', 4: 'flame' }; // the second one looks like the ember, so it is plain which one is missing
  const flames = m => { const e = el('span', 'fl3', ...BITS.map(b => icon(SIGN[b], m & b ? 'lit' : ''))); e.setAttribute('aria-label', lit(m) + ' of 3 flames'); return e; };
  const paint = (svg, f) => { svg.style.setProperty('--o', f.o || '#ff4d4d'); svg.style.setProperty('--i', f.i || '#ffe0e0'); svg.classList.toggle('rainbow', !f.o); return svg; };

  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const time = t => t < 59.95 ? t.toFixed(1) + ' s' : clock(t);

  // messages at the top of the display, one after the other; with flame = null it is a plain note, without sound
  const queue = []; let showing = false;
  function toast(title, text, flame) { queue.push([title, text, flame]); if (!showing) next(); }
  function next() {
    const t = queue.shift(), box = $('toast'); showing = !!t;
    if (!t) return;
    box.querySelector('b').textContent = t[0]; box.querySelector('span').textContent = t[1];
    paint(box.querySelector('svg'), t[2] || { o: '#ff8a1f', i: '#ffe9a0' }); box.classList.toggle('plain', t[2] === null);
    box.classList.add('show'); if (t[2] !== null) Sound.play('award');
    setTimeout(() => { box.classList.remove('show'); setTimeout(next, 350); }, 3000);
  }
  const quiet = () => { queue.length = 0; $('toast').classList.remove('show'); };
  return { $, el, icon, button, label, mask, lit, SIGN, flames, paint, clock, time, toast, quiet };
})();
