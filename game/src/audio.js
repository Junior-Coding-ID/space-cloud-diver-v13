// CLOUD DIVER: PRESSURE FRONT — procedural WebAudio, offline, no assets.
// Everything is synthesized (oscillators + filtered noise). The context is
// created lazily on the first user gesture; every call is guarded so the
// game never errors in headless Chromium (no gesture, no audio, no crash).

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let hum = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.22;
      master.connect(ctx.destination);
      // Atmosphere hum: low sine + slow LFO.
      hum = ctx.createOscillator();
      hum.type = 'sine';
      hum.frequency.value = 52;
      const humGain = ctx.createGain();
      humGain.gain.value = 0.05;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.025;
      lfo.connect(lfoGain);
      lfoGain.connect(humGain.gain);
      hum.connect(humGain);
      humGain.connect(master);
      hum.start();
      lfo.start();
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    try {
      const o = ctx.createOscillator();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      o.connect(g);
      g.connect(master);
      o.start();
      o.stop(ctx.currentTime + dur + 0.02);
    } catch { /* audio is decoration, never fatal */ }
  }

  function noiseBurst(dur, filterFreq, vol) {
    if (!ctx || muted) return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start();
    } catch { /* audio is decoration, never fatal */ }
  }

  return {
    get muted() { return muted; },
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.22;
      return muted;
    },
    click() { ensure(); tone(660, 0.07, 'triangle', 0.25); },
    travel(mode) {
      ensure();
      if (mode === 'RIDE') noiseBurst(0.5, 900, 0.5);
      else if (mode === 'CUT') { noiseBurst(0.3, 1600, 0.5); tone(440, 0.25, 'sawtooth', 0.12, 880); }
      else { tone(520, 0.4, 'sine', 0.3, 780); noiseBurst(0.4, 2400, 0.25); }
    },
    survey() { ensure(); tone(880, 0.12, 'sine', 0.3); setTimeout(() => tone(1320, 0.18, 'sine', 0.3), 110); },
    service() { ensure(); tone(392, 0.15, 'triangle', 0.3); setTimeout(() => tone(523, 0.2, 'triangle', 0.3), 130); },
    denied() { ensure(); tone(160, 0.15, 'square', 0.15); },
    win() {
      ensure();
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.3), i * 140));
    },
    lose() { ensure(); tone(220, 0.7, 'sawtooth', 0.2, 110); },
  };
}
