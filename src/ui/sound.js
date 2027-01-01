// Water, off until asked for. A pool, rain on it, and the odd drip, all synthesised.
export function createSound() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  let ctx;
  let master;
  let rainGain;
  let on = false;

  const build = () => {
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const n = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < n; i++) {
      b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = b * 3.2 * 0.6 + (Math.random() * 2 - 1) * 0.08;
    }
    const layer = (type, freq, q, gain) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(f).connect(g).connect(master);
      src.start(0, Math.random() * 3);
      return { f, g };
    };
    const pool = layer('bandpass', 420, 0.8, 0.5);
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 0.13;
    depth.gain.value = 160;
    lfo.connect(depth).connect(pool.f.frequency);
    lfo.start();
    rainGain = layer('highpass', 1900, 0.3, 0).g;
  };

  // a drop: a bubble ringing upwards as it closes
  const plink = (gain = 0.16, pitch = 1) => {
    if (!on) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const f = (620 + Math.random() * 620) * pitch;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.07);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.2);
  };

  let level = -1;
  return {
    toggle() {
      if (!ctx) build();
      on = !on;
      ctx.resume?.();
      master.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.5);
      if (on) plink();
      return on;
    },
    drip: () => plink(0.13),
    touch: (v) => plink(0.05 + v * 0.1, 0.55),
    move() {
      for (let i = 0; i < 3; i++) setTimeout(() => plink(0.035, 0.7), i * 90 + Math.random() * 60);
    },
    weather(rain) {
      if (!on || Math.abs(rain - level) < 0.01) return;
      level = rain;
      rainGain.gain.setTargetAtTime(rain * 1.5, ctx.currentTime, 0.3);
    },
  };
}
