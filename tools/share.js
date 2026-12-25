// Makes icons/share.jpg, the picture chats show next to the link: node tools/share.js
// 1200x630, drawn by the game itself. The middle works alone too, some chats cut it square.
const LOOK = `body>*:not(#cv):not(#dusk):not(#share){display:none!important}
  #dusk{position:fixed;inset:0;background:radial-gradient(330px 235px at 50% 60%,transparent 25%,rgba(8,3,12,.82))}
  #share{position:fixed;inset:14px 0 auto;text-align:center;font-family:"Alegreya SC";font-weight:700;color:#ffb12e;font-size:118px;line-height:.8;text-shadow:0 0 34px rgba(255,140,40,.5),0 3px 10px #0008}
  #share small{display:block;font-size:31px;line-height:1;color:#efe3d0}`;
const { chromium } = require('playwright'), path = require('path'), ROOT = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 600, height: 315 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    await p.goto('file://' + path.join(ROOT, 'index.html'));
    await p.evaluate(async look => {
      window.requestAnimationFrame = () => 0; // the game's own loop stops here
      await new Promise(r => setTimeout(r, 200));
      document.body.insertAdjacentHTML('beforeend', '<style>' + look + '</style><div id="dusk"></div><div id="share"><small>Candle Crypt</small>Melt</div>');
      await document.fonts.ready; await new Promise(r => setTimeout(r, 100));
      const level = { id: 'share', look: 'crypt', map: ['###########', '#......E..#', '###########'] };
      const s = { x: 5, y: 1, wax: 13, trail: [[1, 1], [2, 1], [3, 1], [4, 1]], gone: [], open: false, torches: 0, ember: false };
      Draw.resize();
      Draw.room(level, s, { left: -200, width: 1000, top: 172, height: 144 }, { px: 5, py: 1, wax: 13, face: [1, 0], shake: 0, parts: [], gate: 0, lid: 1 }, 0);
    }, LOOK);
    await p.screenshot({ path: path.join(ROOT, 'icons', 'share.jpg'), type: 'jpeg', quality: 90 });
  } finally { await b.close(); }
})();
