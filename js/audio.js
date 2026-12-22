/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   All sounds are made here with Web Audio, no files. */
const Sound = (() => {
  let ac = null, out = null, noise = null;
  const level = () => Store.get('sound') ? Store.get('volume') / 100 : 0;

  // browsers allow sound only after a touch, click or key
  function wake() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC(); out = ac.createGain(); out.connect(ac.destination); refresh();
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  function refresh() { if (out) out.gain.value = level(); }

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
    dead() { hiss('highpass', 6000, 1200, 0.9, 0.3); tone('sine', 330, 82, 0.9, 0.26); },
    win() { [392, 494, 587, 784].forEach((f, i) => { tone('triangle', f, f, 0.7, 0.2, i * 0.11); tone('sine', f / 2, f / 2, 0.8, 0.12, i * 0.11); }); }
  };
  return { wake, refresh, play(name) { if (ac && level() > 0 && ac.state !== 'closed') S[name](); } };
})();
