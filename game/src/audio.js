// Sound for EMBERFALL: every effect and the ambient music is synthesised
// with WebAudio — no audio files, no network. One job: make the island audible.

export function createAudio() {
  const sys = {
    ctx: null,
    master: null,
    musicOn: true,
    muted: false,
    padTimer: 0,
    started: false,
  };

  // Browsers need a user gesture before audio starts; call from the first click.
  sys.ensure = function ensure() {
    if (sys.ctx) {
      if (sys.ctx.state === 'suspended') sys.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      sys.ctx = new AC();
      sys.master = sys.ctx.createGain();
      sys.master.gain.value = 0.5;
      sys.master.connect(sys.ctx.destination);
      sys.started = true;
    } catch (e) {
      sys.ctx = null;
    }
  };

  function tone(freq, dur, type, vol, slideTo) {
    if (!sys.ctx || sys.muted) return;
    const t0 = sys.ctx.currentTime;
    const o = sys.ctx.createOscillator();
    const g = sys.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.15, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(sys.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, vol, lowpass) {
    if (!sys.ctx || sys.muted) return;
    const t0 = sys.ctx.currentTime;
    const len = Math.max(1, Math.floor(sys.ctx.sampleRate * dur));
    const buf = sys.ctx.createBuffer(1, len, sys.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = sys.ctx.createBufferSource();
    src.buffer = buf;
    const g = sys.ctx.createGain();
    g.gain.value = vol || 0.2;
    const f = sys.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lowpass || 1200;
    src.connect(f); f.connect(g); g.connect(sys.master);
    src.start(t0);
  }

  sys.chop = () => { noiseBurst(0.09, 0.25, 900); tone(180, 0.08, 'triangle', 0.12, 90); };
  sys.pickup = () => { tone(660, 0.09, 'sine', 0.12, 880); };
  sys.craft = () => { tone(523, 0.12, 'triangle', 0.14); setTimeout(() => tone(784, 0.16, 'triangle', 0.14), 70); };
  sys.build = () => { noiseBurst(0.25, 0.2, 600); tone(220, 0.2, 'triangle', 0.12, 330); };
  sys.eat = () => { tone(300, 0.1, 'sine', 0.12, 420); tone(420, 0.1, 'sine', 0.1, 520); };
  sys.hurt = () => { tone(140, 0.25, 'sawtooth', 0.16, 70); noiseBurst(0.12, 0.18, 500); };
  sys.hit = () => { tone(320, 0.07, 'square', 0.1, 180); noiseBurst(0.06, 0.14, 2000); };
  sys.bite = () => { tone(200, 0.15, 'sawtooth', 0.14, 90); };
  sys.growl = () => { tone(90, 0.4, 'sawtooth', 0.08, 60); };
  sys.spit = () => { tone(900, 0.18, 'sine', 0.1, 300); };
  sys.deny = () => { tone(160, 0.15, 'square', 0.1, 120); };
  sys.feed = () => { noiseBurst(0.3, 0.16, 2500); };
  sys.shoot = () => { noiseBurst(0.08, 0.18, 3000); tone(1200, 0.08, 'sine', 0.06, 600); };
  sys.howl = () => { tone(420, 1.1, 'sine', 0.07, 620); setTimeout(() => tone(520, 0.9, 'sine', 0.05, 380), 250); };
  sys.dawn = () => { tone(392, 0.4, 'triangle', 0.12); setTimeout(() => tone(523, 0.5, 'triangle', 0.12), 180); setTimeout(() => tone(659, 0.6, 'triangle', 0.1), 360); };
  sys.dusk = () => { tone(330, 0.5, 'triangle', 0.1, 220); setTimeout(() => tone(220, 0.7, 'triangle', 0.1, 165), 200); };
  sys.win = () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.13), i * 160)); };
  sys.lose = () => { [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.6, 'triangle', 0.12), i * 220)); };

  // A slow generative pad: two detuned sines on a minor chord, drifting.
  sys.updateMusic = function updateMusic(dt, night) {
    if (!sys.ctx || sys.muted || !sys.musicOn) return;
    sys.padTimer -= dt;
    if (sys.padTimer > 0) return;
    sys.padTimer = 2.6;
    const root = night ? 110 : 130.8;
    const chord = night ? [1, 1.189, 1.498] : [1, 1.26, 1.498];
    for (const m of chord) {
      const o = sys.ctx.createOscillator();
      const g = sys.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = root * m * (1 + (Math.random() - 0.5) * 0.004);
      const t0 = sys.ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.035, t0 + 1.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.6);
      o.connect(g); g.connect(sys.master);
      o.start(t0); o.stop(t0 + 2.7);
    }
  };

  sys.toggleMute = function toggleMute() {
    sys.muted = !sys.muted;
    if (sys.master) sys.master.gain.value = sys.muted ? 0 : 0.5;
    return sys.muted;
  };

  return sys;
}
