// Every sound is made here, live. There are no audio files. Nothing plays until someone touches the page.
const KEY = "pryzm.sound";
let on = true;
try { on = localStorage.getItem(KEY) !== "off"; } catch { /* private window */ }

let ctx; let out; let room; let hiss;
const listeners = new Set();
const live = () => on && ctx?.state === "running";

function wake() {
  if (!on) return;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC({ latencyHint: "interactive" });
    const press = ctx.createDynamicsCompressor();
    press.threshold.value = -16; press.ratio.value = 5;
    out = ctx.createGain(); out.gain.value = 1.05;
    out.connect(press).connect(ctx.destination);
    // A big soft room, so everything sounds like it is up in the air.
    const len = ctx.sampleRate * 2.6;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c += 1) { const d = ir.getChannelData(c); for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    const verb = ctx.createConvolver(); verb.buffer = ir;
    room = ctx.createGain(); room.gain.value = 0.34;
    room.connect(verb).connect(out);
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== "running") ctx.resume().catch(() => {});
}
for (const ev of ["pointerdown", "keydown", "touchend"]) addEventListener(ev, wake, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume().catch(() => {}); });

export const soundOn = () => on;
export const onSound = (fn) => listeners.add(fn);
export function toggleSound() {
  on = !on;
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private window */ }
  if (on) { wake(); setTimeout(() => play.chord("buy"), 60); } else { air(false); ctx?.suspend(); }
  listeners.forEach((fn) => fn(on));
}

/* ---------- building blocks ---------- */

function tone(freq, { at = 0, len = 0.3, vol = 0.2, type = "sine", to = null, attack = 0.004, wet = 0.4 } = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g); g.connect(out);
  if (wet) { const s = ctx.createGain(); s.gain.value = wet; g.connect(s).connect(room); }
  o.start(t); o.stop(t + len + 0.05);
}

function air1({ at = 0, len = 0.2, vol = 0.2, from = 2000, to = from, q = 1, type = "bandpass", wet = 0.2, attack = 0.005 } = {}) {
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource(); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
  s.buffer = hiss; s.loop = true;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * 2.4, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g); g.connect(out);
  if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(room); }
  s.start(t, Math.random()); s.stop(t + len + 0.05);
}

const bell = (f, at = 0, vol = 0.13, len = 1.1) => { tone(f, { at, len, vol }); tone(f * 2.76, { at, len: len * 0.45, vol: vol * 0.32 }); tone(f * 5.4, { at, len: len * 0.2, vol: vol * 0.14 }); };

// One scale for the whole app, so sounds that overlap still sound like music.
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.7, 1318.5];

/* ---------- what the app plays ---------- */

const guard = (fn) => (...a) => { if (live()) try { fn(...a); } catch { /* sound is never worth breaking the page for */ } };

export const play = {
  tap: guard(() => { tone(620, { len: 0.07, vol: 0.09, type: "triangle", to: 420, wet: 0.1 }); }),
  // Paper: a short bright crackle for each note.
  notes: guard((n = 1) => { for (let i = 0; i < Math.min(7, n); i += 1) air1({ at: i * 0.034, len: 0.055 + Math.random() * 0.03, vol: 0.13, from: 2600 + Math.random() * 1700, to: 5200, q: 0.8 }); }),
  coin: guard((n = 1) => { for (let i = 0; i < Math.min(3, n); i += 1) { const f = 2093 + Math.random() * 260; tone(f, { at: i * 0.07, len: 0.42, vol: 0.055 }); tone(f * 1.51, { at: i * 0.07 + 0.012, len: 0.5, vol: 0.045 }); } }),
  away: guard(() => { air1({ len: 0.42, vol: 0.16, from: 700, to: 5200, q: 0.7, wet: 0.5, attack: 0.05 }); tone(520, { len: 0.3, vol: 0.05, to: 1180, wet: 0.6 }); }),
  home: guard(() => { air1({ len: 0.38, vol: 0.15, from: 4200, to: 500, q: 0.8, wet: 0.3, attack: 0.03 }); [0, 0.05, 0.1, 0.15].forEach((at, i) => tone(SCALE[8 - i], { at: at + 0.06, len: 0.16, vol: 0.06, type: "triangle" })); }),
  fly: guard((up = true) => { air1({ len: 1.05, vol: 0.2, from: up ? 260 : 1900, to: up ? 1900 : 240, q: 0.6, wet: 0.6, attack: 0.35 }); tone(up ? 110 : 220, { len: 1, vol: 0.05, to: up ? 220 : 110, attack: 0.3, wet: 0.7 }); }),
  type: guard((n) => { tone(SCALE[Math.min(12, n)], { len: 0.14, vol: 0.1, type: "triangle", wet: 0.3 }); }),
  rise: guard((ms = 1000) => { const s = ms / 1000; tone(98, { len: s, vol: 0.13, to: 392, type: "sawtooth", attack: s * 0.8, wet: 0.4 }); air1({ len: s, vol: 0.16, from: 300, to: 6200, q: 1.2, attack: s * 0.85, wet: 0.5 }); for (let i = 0; i < 12; i += 1) tone(SCALE[Math.min(12, i)], { at: s * (1 - (1 - i / 12) ** 0.62), len: 0.07, vol: 0.035 + i * 0.003, type: "triangle" }); }),
  boom: guard((vol = 0.4) => { tone(118, { len: 0.75, vol, to: 34, attack: 0.003, wet: 0.35 }); air1({ len: 0.4, vol: vol * 0.45, from: 1500, to: 90, type: "lowpass", q: 0.5, wet: 0.7 }); }),
  chord: guard((name) => {
    const songs = { buy: [523.25, 659.25, 783.99, 1046.5, 1318.5], skip: [392, 587.33, 783.99, 1174.7], wait: [659.25, 523.25, 392, 329.63] };
    const gap = name === "wait" ? 0.2 : 0.075;
    songs[name].forEach((f, i) => bell(f, 0.04 + i * gap, name === "wait" ? 0.09 : 0.12, name === "wait" ? 1.7 : 1.3));
    if (name !== "wait") tone(songs[name][0] / 2, { len: 1.4, vol: 0.09, type: "triangle", wet: 0.6 });
  }),
  print: guard(() => { for (let i = 0; i < 11; i += 1) air1({ at: i * 0.068, len: 0.045, vol: 0.1, from: 900 + (i % 2) * 700, to: 1500, q: 2.2, wet: 0.1 }); bell(1046.5, 0.8, 0.1); }),
  win: guard(() => { [0, 2, 4, 5, 7, 9, 10, 12].forEach((k, i) => bell(SCALE[k], i * 0.085, 0.11, 1.5)); play.boom(0.35); }),
  spark: guard((i = 0) => { bell(SCALE[5 + (i % 8)], 0, 0.05, 0.9); }),
  sad: guard(() => { tone(392, { len: 0.32, vol: 0.09, to: 330, type: "triangle" }); tone(311, { at: 0.2, len: 0.6, vol: 0.09, to: 233, type: "triangle" }); }),
  // Chillar's voice: higher, faster, and louder when he yells.
  chillar: guard((text = "oye", loud = false) => { const n = Math.min(14, Math.max(2, Math.round(text.length / 4))); for (let i = 0; i < n; i += 1) { const up = loud ? 1.22 : 1; const f = (820 + Math.random() * 520) * up; tone(f, { at: i * 0.068, len: 0.062, vol: loud ? 0.1 : 0.055, type: "square", to: f * (0.78 + Math.random() * 0.5), wet: 0.1 }); if (loud) tone(f * 1.5, { at: i * 0.068, len: 0.04, vol: 0.035, type: "triangle", wet: 0 }); } if (loud) play.coin(1); }),
  // Ray's voice: one small hoot per syllable or so.
  ray: guard((text = "hi") => { const n = Math.min(9, Math.max(2, Math.round(text.length / 5))); for (let i = 0; i < n; i += 1) { const f = 430 + Math.random() * 260 + (i === n - 1 && /[?!]/.test(text) ? 190 : 0); tone(f, { at: i * 0.092, len: 0.085, vol: 0.075, type: "triangle", to: f * (0.86 + Math.random() * 0.34), wet: 0.12 }); tone(f * 2, { at: i * 0.092, len: 0.05, vol: 0.02, type: "square", wet: 0 }); } }),
};

/* ---------- the air above the clouds, during the opening ---------- */

let bed = null;
export function air(start) {
  if (!start) {
    if (bed) { const b = bed; bed = null; const t = ctx.currentTime; b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0.0001, t, 0.5); setTimeout(() => b.stop.forEach((o) => { try { o.stop(); } catch { /* already stopped */ } }), 2600); }
    return;
  }
  if (bed || !live()) return;
  const t = ctx.currentTime;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.setTargetAtTime(0.5, t, 1.1);
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 620; lp.Q.value = 0.4;
  const lfo = ctx.createOscillator(); const depth = ctx.createGain(); lfo.frequency.value = 0.09; depth.gain.value = 240; lfo.connect(depth).connect(lp.frequency); lfo.start();
  const stop = [lfo];
  for (const [f, v] of [[130.81, 0.06], [196, 0.05], [261.63, 0.034], [329.63, 0.03], [493.88, 0.02], [587.33, 0.014]]) for (const cents of [-6, 7]) {
    const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = cents;
    const v1 = ctx.createGain(); v1.gain.value = v; o.connect(v1).connect(lp); o.start(); stop.push(o);
  }
  const wind = ctx.createBufferSource(); wind.buffer = hiss; wind.loop = true;
  const wf = ctx.createBiquadFilter(); wf.type = "bandpass"; wf.frequency.value = 480; wf.Q.value = 0.5;
  const wg = ctx.createGain(); wg.gain.value = 0.05; wind.connect(wf).connect(wg).connect(g); wind.start(); stop.push(wind);
  lp.connect(g); g.connect(out); g.connect(room);
  bed = { g, stop };
}

const ICON = (muted) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>${muted ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'}</svg>`;
export function soundButton(cls = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `sound ${cls}`;
  const paint = () => { b.innerHTML = ICON(!on); b.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on"); b.title = on ? "Sound on" : "Sound off"; };
  b.addEventListener("click", (e) => { e.stopPropagation(); toggleSound(); });
  onSound(paint);
  paint();
  return b;
}

// A soft tap under every button and choice.
addEventListener("pointerdown", (e) => { if (e.target.closest?.(".btn, .option, .chip, .tabs a, .pick, .quiet, .x")) play.tap(); }, { passive: true });
