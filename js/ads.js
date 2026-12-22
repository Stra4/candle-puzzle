/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   The only place the game talks to an ad platform. The same idea as js/ads.js in Candle Crypt.

   <body data-ads="...">
     none        no ads at all; whatever an ad would give is simply free (this is what we ship now)
     crazygames  CrazyGames HTML5 SDK v3
     test        a fake ad with a countdown, to try the flow. On localhost ?ads=test does the same.

   Rules every platform must follow:
   - sound and game stop only when the ad really starts, and come back when it ends or fails
   - an ad that fails gives no reward
   - no ad is ever needed to finish a level */
const Ads = (() => {
  const GAP = 180;    // seconds between two ads we show on our own, and before the first one
  let kind = document.body.dataset.ads || 'none', busy = false, last = 0, hooks = { pause() {}, resume() {} };
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), ask = new URLSearchParams(location.search).get('ads');
  if (local && ['none', 'test', 'crazygames'].includes(ask)) kind = ask;
  const sdk = () => window.CrazyGames && window.CrazyGames.SDK;
  const quiet = fn => { try { fn(); } catch (e) { /* never let the platform break the game */ } };
  const seconds = () => performance.now() / 1000;

  function fake(type, on) {
    const el = document.createElement('div'); let left = 3;
    el.id = 'fakead'; el.innerHTML = '<div><b>Test ad</b><span></span></div>'; document.body.append(el);
    const tick = () => { el.querySelector('span').textContent = (type === 'rewarded' ? 'Reward' : 'Break') + ' in ' + left; };
    on.adStarted(); tick();
    const id = setInterval(() => { left--; if (left > 0) return tick(); clearInterval(id); el.remove(); on.adFinished(); }, 1000);
  }
  function show(type, done) {
    if (busy) return;
    busy = true; let started = false, ended = false;
    const end = ok => { if (ended) return; ended = true; busy = false; if (started) { last = seconds(); hooks.resume(); } done(ok); };
    const on = { adStarted() { started = true; hooks.pause(); }, adFinished() { end(true); }, adError() { end(false); } };
    try { if (kind === 'test') fake(type, on); else sdk().ad.requestAd(type, on); } catch (e) { end(false); }
  }

  return {
    get on() { return kind !== 'none'; },
    get busy() { return busy; },
    get own() { return kind === 'crazygames'; }, // the platform brings its own full screen button
    set kind(k) { kind = k; }, get kind() { return kind; },
    async init(h) {
      hooks = h;
      if (kind !== 'crazygames') return;
      try {
        await Promise.race([
          new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'; s.onload = ok; s.onerror = no; document.head.append(s); }).then(() => sdk().init()),
          new Promise((ok, no) => setTimeout(no, 6000)) // never keep the player waiting for it
        ]);
        if (sdk().environment === 'disabled') throw 0;
        quiet(() => Store.read(sdk().data)); // progress follows the player's account
      } catch (e) { kind = 'none'; }
    },
    // the player asked for it: onReward runs only if the ad was really watched
    reward(onReward, onFail) { show('rewarded', ok => (ok ? onReward : onFail)()); },
    // between two levels, and only then: always goes on to next()
    get due() { return kind !== 'none' && !busy && seconds() - last >= GAP; },
    between(next) { if (this.due) show('midgame', next); else next(); },
    playing(yes) { if (this.own) quiet(() => sdk().game[yes ? 'gameplayStart' : 'gameplayStop']()); },
    happy() { if (this.own) quiet(() => sdk().game.happytime()); }
  };
})();
