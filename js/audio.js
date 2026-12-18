// Generated sound: background beds for each kind of place, a weather layer on top, and interface sounds.
// Everything is made in code from noise and tones, so there are no audio files yet.

let ctx = null, master, bedBus, fxBus, noiseBuf;
let settings = { soundOn: true, bgVol: 0.35, fxVol: 0.6 };
let current = { key: null, layers: [] };
let timers = [];

export function setAudioSettings(s) {
  settings = { ...settings, ...s };
  if (!ctx) return;
  master.gain.setTargetAtTime(settings.soundOn ? 1 : 0, ctx.currentTime, 0.1);
  bedBus.gain.setTargetAtTime(settings.bgVol * 0.6, ctx.currentTime, 0.2);
  fxBus.gain.setTargetAtTime(settings.fxVol, ctx.currentTime, 0.05);
}

// A sound problem must never stop a button from working.
export function startAudio() {
  try { openAudio(); } catch (e) { ctx = null; }
}
function openAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.connect(ctx.destination);
  bedBus = ctx.createGain(); bedBus.connect(master);
  fxBus = ctx.createGain(); fxBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setAudioSettings({});
}

function noise() {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  s.loopStart = Math.random(); s.start(0, Math.random() * 2); return s;
}
function filt(type, freq, Q = 1) { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = Q; return f; }
function gain(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
function lfo(rate, depth, target) {
  const o = ctx.createOscillator(); o.frequency.value = rate;
  const g = gain(depth); o.connect(g); g.connect(target); o.start(); return o;
}

// Each layer builder returns { out, nodes } where out is a gain node to fade.
const LAYERS = {
  wind(level = 0.5, center = 450) {
    const n = noise(), f = filt('bandpass', center, 0.7), out = gain(0);
    const amp = gain(level); n.connect(f); f.connect(amp); amp.connect(out);
    const o1 = lfo(0.07, center * 0.5, f.frequency), o2 = lfo(0.11, level * 0.5, amp.gain);
    return { out, nodes: [n, o1, o2] };
  },
  leaves(level = 0.15) {
    const n = noise(), f = filt('highpass', 3000, 0.5), out = gain(0), amp = gain(level);
    n.connect(f); f.connect(amp); amp.connect(out);
    const o = lfo(0.23, level * 0.8, amp.gain);
    return { out, nodes: [n, o] };
  },
  water(level = 0.5, cutoff = 900, flutter = 3) {
    const n = noise(), f = filt('lowpass', cutoff, 0.6), f2 = filt('peaking', cutoff * 0.6, 1.2), out = gain(0), amp = gain(level);
    f2.gain.value = 6; n.connect(f); f.connect(f2); f2.connect(amp); amp.connect(out);
    const o = lfo(flutter, level * 0.15, amp.gain);
    return { out, nodes: [n, o] };
  },
  lapping(level = 0.45) {
    const n = noise(), f = filt('lowpass', 500, 0.7), out = gain(0), amp = gain(level * 0.6);
    n.connect(f); f.connect(amp); amp.connect(out);
    const o = lfo(0.18, level * 0.55, amp.gain);
    return { out, nodes: [n, o] };
  },
  surf(level = 0.7) {
    const n = noise(), f = filt('lowpass', 700, 0.5), out = gain(0), amp = gain(level * 0.55);
    n.connect(f); f.connect(amp); amp.connect(out);
    const o = lfo(0.11, level * 0.5, amp.gain), o2 = lfo(0.11, 400, f.frequency);
    return { out, nodes: [n, o, o2] };
  },
  room(level = 0.08) {
    const n = noise(), f = filt('lowpass', 250, 0.5), out = gain(0), amp = gain(level);
    n.connect(f); f.connect(amp); amp.connect(out);
    return { out, nodes: [n] };
  },
  fire(level = 0.5) {
    const out = gain(0);
    const rumble = LAYERS.room(level * 0.4); rumble.out.gain.value = 1; rumble.out.connect(out);
    const tick = () => {
      if (!ctx) return;
      const t = ctx.currentTime, n = noise(), f = filt('bandpass', 1500 + Math.random() * 3000, 2), g = gain(0);
      n.connect(f); f.connect(g); g.connect(out);
      const peak = level * (0.3 + Math.random() * 0.9);
      g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.02 + Math.random() * 0.05);
      n.stop(t + 0.1);
      timers.push(setTimeout(tick, 40 + Math.random() * 350));
    };
    tick();
    return { out, nodes: rumble.nodes };
  },
  rain(level = 0.4) {
    const n = noise(), f = filt('highpass', 1200, 0.5), f2 = filt('lowpass', 9000), out = gain(0), amp = gain(level);
    n.connect(f); f.connect(f2); f2.connect(amp); amp.connect(out);
    return { out, nodes: [n] };
  },
  thunder(level = 0.8) {
    const out = gain(0);
    const boom = () => {
      if (!ctx) return;
      const t = ctx.currentTime, n = noise(), f = filt('lowpass', 140, 0.8), g = gain(0);
      n.connect(f); f.connect(g); g.connect(out);
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(level, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, t + 3.5 + Math.random() * 2);
      n.stop(t + 6);
      timers.push(setTimeout(boom, 15000 + Math.random() * 40000));
    };
    timers.push(setTimeout(boom, 4000 + Math.random() * 10000));
    return { out, nodes: [] };
  },
  whistle(level = 0.05) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 900;
    const out = gain(0), amp = gain(level); o.connect(amp); amp.connect(out); o.start();
    const l1 = lfo(0.13, 250, o.frequency), l2 = lfo(0.09, level, amp.gain);
    return { out, nodes: [o, l1, l2] };
  },
};

// What plays at each kind of place.
const BEDS = {
  meadow:    [['wind', 0.25, 400], ['leaves', 0.06]],
  forest:    [['wind', 0.15, 300], ['leaves', 0.14]],
  river:     [['water', 0.45, 1100, 4], ['wind', 0.12, 400]],
  marsh:     [['lapping', 0.3], ['wind', 0.15, 500], ['leaves', 0.05]],
  lake:      [['lapping', 0.45], ['wind', 0.15, 400]],
  coast:     [['surf', 0.8], ['wind', 0.35, 600]],
  mountain:  [['wind', 0.5, 550]],
  tundra:    [['wind', 0.55, 800], ['whistle', 0.03]],
  badlands:  [['wind', 0.35, 900]],
  waterfall: [['water', 0.9, 2000, 6], ['water', 0.5, 400, 2]],
  town:      [['wind', 0.12, 350], ['room', 0.05]],
  inn:       [['fire', 0.5], ['room', 0.1]],
  indoor:    [['room', 0.08]],
};
const WEATHER = {
  rain:     [['rain', 0.3]],
  storm:    [['rain', 0.6], ['wind', 0.6, 500], ['thunder', 0.9]],
  snow:     [['wind', 0.2, 1000]],
  blizzard: [['wind', 0.8, 900], ['whistle', 0.06]],
};
const INDOORS = new Set(['inn', 'indoor']);

export function playScene(bed, weather) {
  if (!ctx) return;
  const key = `${bed}|${weather}`;
  if (current.key === key) return;
  const old = current.layers;
  for (const id of timers) clearTimeout(id);
  timers = [];
  const t = ctx.currentTime;
  for (const l of old) {
    l.out.gain.setTargetAtTime(0, t, 0.6);
    setTimeout(() => { for (const n of l.nodes) { try { n.stop(); } catch (e) {} } l.out.disconnect(); }, 4000);
  }
  const specs = [...(BEDS[bed] || BEDS.meadow)];
  const indoors = INDOORS.has(bed);
  for (const w of WEATHER[weather] || []) specs.push([...w, indoors]);
  const layers = [];
  for (const [name, ...args] of specs) {
    const muffled = args.length && args[args.length - 1] === true;
    const real = muffled ? args.slice(0, -1) : args;
    const l = LAYERS[name](...real);
    let tail = l.out;
    if (muffled) { const f = filt('lowpass', 400); l.out.connect(f); tail = gain(0.35); f.connect(tail); }
    tail.connect(bedBus);
    l.out.gain.setTargetAtTime(1, t, 0.8);
    layers.push(l);
  }
  current = { key, layers };
}

// Interface sounds.
function tone(freq, start, dur, vol = 0.2, type = 'sine') {
  const o = ctx.createOscillator(), g = gain(0); o.type = type; o.frequency.value = freq;
  o.connect(g); g.connect(fxBus);
  const t = ctx.currentTime + start;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.start(t); o.stop(t + dur + 0.05);
}
function burst(start, dur, freq, vol) {
  const n = noise(), f = filt('bandpass', freq, 1.5), g = gain(0);
  n.connect(f); f.connect(g); g.connect(fxBus);
  const t = ctx.currentTime + start;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); n.stop(t + dur + 0.05);
}

// A creaking line, higher and louder the tighter it gets. strain: 0 to 100.
export function creak(strain) {
  if (!ctx || strain < 20) return;
  const o = ctx.createOscillator(), f = filt('bandpass', 300 + strain * 12, 4), g = gain(0);
  o.type = 'sawtooth'; o.connect(f); f.connect(g); g.connect(fxBus);
  const t = ctx.currentTime + 0.3, hz = 60 + strain * 3;
  o.frequency.setValueAtTime(hz, t); o.frequency.linearRampToValueAtTime(hz * 1.25, t + 0.35);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 + strain / 500, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.start(t); o.stop(t + 0.45);
}

export function sfx(name) {
  if (!ctx) return;
  switch (name) {
    case 'step': burst(0, 0.08, 500, 0.25); burst(0.22, 0.08, 450, 0.2); break;
    case 'menu': tone(660, 0, 0.06, 0.12, 'triangle'); break;
    case 'close': tone(440, 0, 0.06, 0.1, 'triangle'); break;
    case 'coin': tone(1800, 0, 0.12, 0.12); tone(2400, 0.08, 0.2, 0.1); break;
    case 'craft': tone(523, 0, 0.25, 0.15); tone(659, 0.12, 0.25, 0.15); tone(784, 0.24, 0.5, 0.15); break;
    case 'arrive': tone(392, 0, 0.3, 0.1); tone(523, 0.15, 0.4, 0.1); break;
    case 'warn': tone(330, 0, 0.3, 0.15, 'triangle'); tone(247, 0.3, 0.45, 0.15, 'triangle'); break;
    case 'cast': burst(0, 0.35, 1800, 0.12); burst(0.5, 0.15, 700, 0.2); break;
    case 'splash': burst(0, 0.35, 900, 0.35); burst(0.12, 0.4, 1600, 0.2); break;
    case 'nibble': burst(0, 0.05, 900, 0.2); burst(0.15, 0.05, 900, 0.15); break;
    case 'reel': for (let i = 0; i < 5; i++) burst(i * 0.06, 0.025, 2600, 0.22); break;
    case 'line': burst(0, 0.3, 1400, 0.1); break;
    case 'snap': burst(0, 0.06, 3000, 0.5); tone(180, 0.02, 0.15, 0.15, 'triangle'); break;
    case 'creep': burst(0, 0.06, 700, 0.08); burst(0.5, 0.06, 650, 0.07); break;
    case 'brush': burst(0, 0.18, 2200, 0.16); burst(0.14, 0.22, 1700, 0.2); burst(0.34, 0.15, 2500, 0.12); break;
    case 'bow': tone(150, 0, 0.16, 0.3, 'triangle'); burst(0.02, 0.2, 3200, 0.15); burst(0.3, 0.05, 500, 0.3); break;
    case 'gun': burst(0, 0.12, 900, 1); burst(0.01, 0.5, 250, 0.9); burst(0.3, 1, 180, 0.35); break;
    case 'click': burst(0, 0.03, 3500, 0.3); burst(0.08, 0.2, 5000, 0.08); break;
    case 'hurt': burst(0, 0.15, 220, 0.8); tone(90, 0, 0.25, 0.4, 'triangle'); break;
    case 'steel': tone(2100, 0, 0.25, 0.12, 'triangle'); tone(3150, 0.01, 0.18, 0.07, 'triangle'); burst(0, 0.06, 4000, 0.3); break;
    case 'block': burst(0, 0.1, 420, 0.7); tone(170, 0, 0.12, 0.3, 'triangle'); break;
    case 'swing': burst(0, 0.18, 1200, 0.18); break;
    case 'error': tone(200, 0, 0.18, 0.12, 'square'); break;
  }
}
