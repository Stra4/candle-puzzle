/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   All sounds and the music are made here with Web Audio, no files. */

/* Quiet music, one theme per chapter and one for the Sealed Rooms: the keys and chords of Candle Crypt's regions, played slowly.
   Long chords, a low note under them, and now and then a single bell from the same scale. */
const Music = (() => {
  const THEMES = {
    crypt: { root: 45, scale: [0, 2, 3, 5, 7, 8, 10], bar: 5.2, prog: [0, 5, 3, 4], pad: 'sawtooth', cut: 620 },   // Crypt: A minor
    caverns: { root: 50, scale: [0, 2, 3, 5, 7, 9, 10], bar: 5.0, prog: [0, 3, 4, 0], pad: 'sawtooth', cut: 700 },   // Caverns: D dorian
    crystal: { root: 52, scale: [0, 2, 3, 5, 7, 8, 10], bar: 4.8, prog: [0, 5, 2, 6], pad: 'triangle', cut: 1500 },  // Crystal: E minor
    magma: { root: 48, scale: [0, 1, 3, 5, 7, 8, 10], bar: 4.6, prog: [0, 1, 0, 6], pad: 'sawtooth', cut: 540 },   // Magma: C phrygian
    hollow: { root: 47, scale: [0, 2, 3, 5, 7, 8, 10], bar: 5.4, prog: [0, 3, 5, 6], pad: 'triangle', cut: 760 },   // Hollow Ways: B minor
    wind: { root: 49, scale: [0, 2, 3, 5, 7, 9, 10], bar: 5.6, prog: [0, 6, 3, 0], pad: 'triangle', cut: 1250 },   // Howling Halls: C# dorian
    core: { root: 42, scale: [0, 2, 3, 5, 7, 8, 11], bar: 4.4, prog: [0, 5, 4, 0], pad: 'sawtooth', cut: 820 },   // Core: F# harmonic minor
    sealed: { root: 43, scale: [0, 1, 3, 5, 7, 8, 10], bar: 5.6, prog: [0, 5, 1, 0], pad: 'triangle', cut: 900 }    // Sealed Rooms: G phrygian
  };
  let ac = null, bus = null, filt = null, theme = 'crypt', next = 0, bar = 0, vol = 0, last = 4;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const deg = (t, d) => t.root + t.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  function note(type, f, t, len, v, attack, to) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.setTargetAtTime(0, t + len * 0.55, len * 0.2);
    o.connect(g); g.connect(to); o.start(t); o.stop(t + len * 1.6);
  }
  function play(t0) { // one bar
    const t = THEMES[theme], chord = t.prog[bar % 4], len = t.bar;
    filt.frequency.setTargetAtTime(t.cut, t0, 1);
    for (let i = 0; i < 3; i++) for (const off of [0.998, 1.003]) note(t.pad, hz(deg(t, chord + i * 2) + 12) * off, t0, len, 0.032, len * 0.3, filt);
    note('triangle', hz(deg(t, chord) - 12), t0, len, 0.13, 0.12, filt);
    for (let b = 0; b < 4; b++) if (Math.random() < 0.42) { // bells wander up and down the scale
      last = Math.max(0, Math.min(9, last + Math.round((Math.random() - 0.5) * 5)));
      const f = hz(deg(t, chord + last) + 24), at = t0 + (b + (Math.random() < 0.3 ? 0.5 : 0)) * len / 4;
      note('sine', f, at, 1.6, 0.045, 0.01, bus); note('sine', f * 2.01, at, 0.7, 0.012, 0.005, bus);
    }
    bar++;
  }
  function tick() {
    if (!ac || ac.state !== 'running' || vol <= 0) { next = 0; return; }
    if (next < ac.currentTime) next = ac.currentTime + 0.1;
    while (next < ac.currentTime + 0.6) { play(next); next += THEMES[theme].bar; }
  }
  return {
    THEMES,
    start(ctx) {
      ac = ctx; bus = ac.createGain(); bus.gain.value = vol; filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 0.6;
      filt.connect(bus); bus.connect(ac.destination); if (ac.startRendering) return play; // tests render it offline
      setInterval(tick, 200);
    },
    volume(v) { vol = v * 0.4; if (bus) bus.gain.setTargetAtTime(vol, ac.currentTime, 0.4); },
    theme(i) { theme = i; }
  };
})();

const Sound = (() => {
  let ac = null, out = null, noise = null, hush = false; // hush: an ad is playing, or the page is hidden
  const volume = () => hush ? 0 : Store.get('volume') / 100, level = () => Store.get('sound') ? volume() : 0;

  // browsers allow sound only after a touch, click or key
  function wake() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC(); out = ac.createGain(); out.connect(ac.destination); refresh();
      Music.start(ac);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  function refresh() { if (out) out.gain.value = level(); Music.volume(Store.get('music') ? volume() : 0); }

  function env(vol, at, len) {
    const g = ac.createGain(), t = ac.currentTime + at;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(out); return g;
  }
  function tone(type, f0, f1, len, vol, at = 0) {
    const o = ac.createOscillator(), t = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    o.connect(env(vol, at, len)); o.start(t); o.stop(t + len + 0.02);
  }
  function hiss(filter, f0, f1, len, vol, at = 0, q = 1) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), t = ac.currentTime + at;
    s.buffer = noise; f.type = filter; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    s.connect(f); f.connect(env(vol, at, len)); s.start(t, Math.random() * 0.5, len + 0.02);
  }

  const S = {
    step() { const p = 0.92 + Math.random() * 0.16; tone('sine', 190 * p, 95 * p, 0.09, 0.32); hiss('lowpass', 900, 300, 0.06, 0.16); },
    melt() { tone('sine', 420, 170, 0.32, 0.26); tone('sine', 300, 120, 0.3, 0.2, 0.09); hiss('bandpass', 1800, 500, 0.3, 0.12); },
    drip() { tone('sine', 900, 1500, 0.07, 0.2); hiss('highpass', 5200, 2400, 0.5, 0.26, 0.05); },
    lump() { tone('triangle', 260, 392, 0.14, 0.26); tone('triangle', 392, 587, 0.2, 0.22, 0.1); },
    chain() {
      for (let i = 0; i < 6; i++) { tone('square', 1500 + Math.random() * 900, 1100, 0.05, 0.05, i * 0.055); hiss('bandpass', 3800, 2600, 0.05, 0.22, i * 0.055, 5); }
      tone('sawtooth', 70, 48, 0.55, 0.2, 0.3); hiss('lowpass', 500, 160, 0.55, 0.4, 0.3); tone('sine', 110, 50, 0.2, 0.45, 0.8);
    },
    blocked() { tone('sine', 120, 70, 0.1, 0.3); },
    undo() { tone('sine', 140, 230, 0.08, 0.2); },
    ember() { [880, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.22, 0.12, i * 0.06)); hiss('highpass', 5200, 3000, 0.25, 0.08); },
    torch() { hiss('bandpass', 700, 2400, 0.35, 0.4); tone('sine', 180, 320, 0.3, 0.2); tone('triangle', 523, 523, 0.35, 0.12, 0.12); },
    stairs() { S.torch(); hiss('lowpass', 420, 140, 0.7, 0.45, 0.25); tone('sine', 85, 50, 0.6, 0.4, 0.3); },
    brazier() { hiss('lowpass', 500, 3200, 0.5, 0.4); hiss('bandpass', 2600, 700, 0.8, 0.2, 0.25); tone('sine', 110, 260, 0.5, 0.25); tone('sine', 330, 140, 0.6, 0.16, 0.3); },
    draft() { hiss('bandpass', 380, 1700, 0.24, 1.1, 0, 1.6); hiss('bandpass', 1700, 420, 0.42, 0.75, 0.16, 1.4); hiss('highpass', 3200, 1800, 0.4, 0.14, 0.05); },
    passage() { tone('sine', 420, 105, 0.2, 0.3); hiss('lowpass', 1200, 180, 0.22, 0.3); tone('sine', 120, 480, 0.2, 0.24, 0.19); tone('triangle', 622, 740, 0.3, 0.07, 0.24); hiss('lowpass', 260, 90, 0.3, 0.35, 0.3); },
    hint() { [659, 988].forEach((f, i) => tone('sine', f, f, 0.45, 0.14, i * 0.12)); },
    flame() { tone('triangle', 660, 990, 0.16, 0.16); hiss('bandpass', 900, 2200, 0.18, 0.14); },
    award() { [523, 659, 784, 1047].forEach((f, i) => { tone('triangle', f, f, 0.5, 0.15, i * 0.09); tone('sine', f * 2, f * 2, 0.3, 0.04, i * 0.09); }); },
    dead() { hiss('highpass', 6000, 1200, 0.9, 0.3); tone('sine', 330, 82, 0.9, 0.26); },
    win() { [392, 494, 587, 784].forEach((f, i) => { tone('triangle', f, f, 0.7, 0.2, i * 0.11); tone('sine', f / 2, f / 2, 0.8, 0.12, i * 0.11); }); }
  };
  return { wake, refresh, play(name) { if (ac && level() > 0 && ac.state !== 'closed') S[name](); }, hush(yes) { hush = yes; refresh(); } };
})();
