// The opening: a sea of clouds, a dive through it, and everyone's money floating in the air until it
// comes together in Ray's hands. Drawn live with WebGL from one small cloud picture; nothing is a video.
import { INK, COLORS, WEAR } from "./ray.js";
import { NOTE_LOOK, rosettePath } from "./fan.js";

/* ---------- the time of day ---------- */

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// sky top to horizon, sunlit cloud, shaded cloud, haze the far clouds fade into
export const SKIES = {
  dawn: { sky: ["#57C4D8", "#A8E0DC", "#FFCB6B"], lit: "#FFF6E6", shade: "#EE9FB4", haze: "#FFD893", ink: true },
  day: { sky: ["#55C0D8", "#9ADFE8", "#E4F5EC"], lit: "#FFFFFF", shade: "#8FBFDD", haze: "#DDF2EF", ink: true },
  dusk: { sky: ["#B3A3EA", "#F2A0C4", "#FFBE6E"], lit: "#FFE9D2", shade: "#B27CC4", haze: "#FFB98A", ink: true },
  night: { sky: ["#07251F", "#0D3F39", "#1C6E6C"], lit: "#B4D9D3", shade: "#17514B", haze: "#1C6562", ink: false },
};
export const skyAt = (hour) => (hour < 5 || hour >= 20 ? "night" : hour < 11 ? "dawn" : hour < 17 ? "day" : "dusk");

/* ---------- small maths ---------- */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (t, a, b) => clamp((t - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const inOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const back = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function turn([x, y, z], [ax, ay, az]) {
  let c = Math.cos(az), s = Math.sin(az);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ax); s = Math.sin(ax);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ay); s = Math.sin(ay);
  return [x * c + z * s, y, -x * s + z * c];
}

/* ---------- the parts, painted once ---------- */

const UNIT = 98 / 120; // Ray's drawing is 120 wide; beside the notes he is 98 mm wide.
const rayBox = { w: 140 * UNIT, h: 128 * UNIT };

function paintParts(look) {
  const sheet = document.createElement("canvas");
  sheet.width = 2048; sheet.height = 1024;
  const c = sheet.getContext("2d");
  const at = {};
  let x = 4;
  const slot = (name, w, h, y, draw) => {
    c.save(); c.translate(x, y); draw(); c.restore();
    at[name] = [x / 2048, y / 1024, (x + w) / 2048, (y + h) / 1024];
    x += w + 8;
  };
  const rose = new Path2D(rosettePath());
  for (const [v, l] of Object.entries(NOTE_LOOK)) {
    const w = 264; const h = l.len * 4;
    slot(`n${v}`, w, h, 4, () => {
      c.fillStyle = "#fff"; c.beginPath(); c.roundRect(0, 0, w, h, 17); c.fill();
      c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 12); c.fillStyle = l.color; c.fill(); c.clip();
      c.save(); c.translate(-24, h * 0.5 - 312 * 0.42); c.scale(3.12, 3.12); c.strokeStyle = l.deep; c.lineWidth = 0.9; c.stroke(rose); c.restore();
      c.fillStyle = INK; c.font = '800 104px "Anek Latin", sans-serif'; c.save(); c.translate(20, 92); c.scale(0.86, 1); c.fillText(v, 0, 0); c.restore();
    });
  }
  x = 4;
  const layer = (name, draw) => slot(name, 420, 384, 632, () => { c.scale(3, 3); c.translate(10, 14); c.lineJoin = "round"; c.lineCap = "round"; draw(); });
  const tri = (pts, fill, line, w) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); if (line) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); } if (fill) { c.fillStyle = fill; c.fill(); } };
  const [lit, shade] = COLORS[look.color];
  layer("body", () => tri([[60, 10], [112, 98], [8, 98]], lit, lit, 7));
  layer("side", () => tri([[60, 10], [112, 98], [86, 98]], shade, shade, 5));
  layer("edge", () => {
    tri([[60, 10], [112, 98], [8, 98]], null, INK, 7);
    for (const p of WEAR[look.wear].parts) { const d = new Path2D(p.d); c.lineWidth = p.w || 0; if (p.fill) { c.fillStyle = p.fill; c.fill(d); } if (p.line) { c.strokeStyle = p.line; c.stroke(d); } }
  });
  slot("eye", 60, 78, 640, () => { c.fillStyle = INK; c.beginPath(); c.ellipse(30, 39, 24, 32, 0, 0, 7); c.fill(); });
  slot("lash", 60, 78, 640, () => { c.strokeStyle = INK; c.lineWidth = 15; c.lineCap = "round"; c.beginPath(); c.moveTo(9, 36); c.quadraticCurveTo(30, 54, 51, 36); c.stroke(); });
  slot("dot", 24, 24, 640, () => { c.fillStyle = "#fff"; c.beginPath(); c.arc(12, 12, 9, 0, 7); c.fill(); });
  for (const [v, tone] of [[5, "#EBCB6A"], [2, "#DDE5E3"], [1, "#DDE5E3"]]) {
    slot(`c${v}`, 150, 150, 860, () => {
      c.fillStyle = INK; c.beginPath(); c.arc(75, 75, 74, 0, 7); c.fill(); c.fillStyle = tone; c.beginPath(); c.arc(75, 75, 65, 0, 7); c.fill();
      c.fillStyle = INK; c.font = '800 88px "Anek Latin", sans-serif'; c.textAlign = "center"; c.fillText(v, 75, 106);
    });
  }
  return [sheet, at];
}

/* ---------- drawing ---------- */

const VERT = "attribute vec4 p;attribute vec2 t;attribute vec4 a;attribute vec4 b;varying vec2 T;varying vec4 A;varying vec4 B;void main(){gl_Position=p;T=t;A=a;B=b;}";
// b.a = 0 is a cloud (tinted between shade and sunlight); above 0 is a part, hazed by b.a - 1.
const FRAG = "precision mediump float;uniform sampler2D cloud;uniform sampler2D parts;varying vec2 T;varying vec4 A;varying vec4 B;void main(){if(B.a<.5){vec4 c=texture2D(cloud,T);float l=c.a>.01?c.r/c.a:0.;gl_FragColor=vec4(mix(B.rgb,A.rgb,smoothstep(0.,.92,l)),1.)*c.a*A.a;}else{vec4 c=texture2D(parts,T);gl_FragColor=vec4(mix(c.rgb*A.rgb,B.rgb*c.a,B.a-1.),c.a)*A.a;}}";

const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export async function makeSky(canvas, { sky, look, notes }) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl) throw new Error("no webgl");
  const [cloudImg] = await Promise.all([picture("/img/clouds.webp"), document.fonts.load('800 60px "Anek Latin"', "0")]);
  const [sheet, uv] = paintParts(look);
  const tone = { lit: rgb(sky.lit), shade: rgb(sky.shade), haze: rgb(sky.haze) };

  const prog = gl.createProgram();
  for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("shader");
  gl.useProgram(prog);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  [cloudImg, sheet].forEach((img, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D); // Both pictures are powers of two, which this needs.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  });
  gl.uniform1i(gl.getUniformLocation(prog, "cloud"), 0);
  gl.uniform1i(gl.getUniformLocation(prog, "parts"), 1);
  const MAX = 360;
  const FLOATS = 14;
  const data = new Float32Array(MAX * 6 * FLOATS);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  [["p", 4], ["t", 2], ["a", 4], ["b", 4]].reduce((off, [name, n]) => { const loc = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, FLOATS * 4, off * 4); return off + n; }, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  /* the clouds */
  const rnd = seeded(20261);
  const clouds = [];
  const puff = (x, y, z, s, low = 0) => clouds.push({ x, y, z, s, low, pic: Math.floor(rnd() * 4), flip: rnd() < 0.5, sway: rnd() * 6.3, bright: 0.86 + rnd() * 0.2 });
  for (let row = 0; row < 15; row += 1) {
    const z = -1.5 - row * 2.3 - row * row * 0.06;
    const wide = 5 + row * 2.1;
    const n = 6 + Math.round(row * 0.55);
    for (let i = 0; i < n; i += 1) puff(mix(-wide, wide, (i + rnd() * 0.9) / n), -0.5 + rnd() * 0.7 - row * 0.015, z + rnd() * 1.6, 3.3 + rnd() * 2 + row * 0.13);
  }
  // below the cloud sea: a quieter layer the parts float above, and a few wisps around them
  for (let i = 0; i < 34; i += 1) puff(-13 + rnd() * 26, -13.4 + rnd() * 1.3, -8 - rnd() * 17, 4.5 + rnd() * 3, 1);
  for (const [x, y, z, s] of [[-5.4, -8.6, -13, 4], [5.8, -7.4, -14, 4.6], [-3.9, -11.3, -7.4, 2.6], [4.2, -11.4, -7.2, 2.9], [-9.5, -5.6, -16, 4.4]]) puff(x, y, z, s, 1);

  // Where each note floats before it comes home: spread sideways on a laptop, up and down on a phone.
  const SPREAD = [[[-150, 78, -40], [-92, 168, -30]], [[172, 92, 30], [96, 142, 40]], [[-262, -26, 60], [-104, 6, 70]], [[266, -10, -30], [112, -34, 10]], [[-138, -104, 50], [-86, -160, 60]], [[150, -112, 70], [92, -196, 60]]];

  /* the money and Ray, in millimetres around the point where he holds the notes */
  const parts = [];
  const add = (p) => parts.push({ pop: 0, spin: [rnd() * 0.7 - 0.35, rnd() * 0.9 - 0.45, rnd() * 0.5 - 0.25], phase: rnd() * 6.3, ...p });
  const reach = Math.min(136, 17 * (notes.length - 1));
  notes.forEach((v, i) => {
    const len = NOTE_LOOK[v].len;
    const a = notes.length > 1 ? (-reach / 2 + (reach * i) / (notes.length - 1)) * (Math.PI / 180) : 0;
    const r = 24 + len / 2;
    const side = i % 2 ? 1 : -1;
    const [wide, high] = SPREAD[i % SPREAD.length];
    add({ uv: `n${v}`, w: 69, h: len + 3, home: [Math.sin(a) * r, Math.cos(a) * r, -8 + i * 0.6], rot: [0, 0, -a],
      away: wide, tallAway: high, tilt: [0.35 + rnd() * 0.5, side * (0.35 + rnd() * 0.5), side * (0.25 + rnd() * 0.75)], when: 0.06 * i });
  });
  const rayHome = [0, -34 + (108 - (128 / 2 - 14)) * UNIT, 0];
  const stack = (name, z, lift, when) => add({ uv: name, ...rayBox, home: [rayHome[0], rayHome[1], z], rot: [0, 0, 0], away: [0, lift, z * 8], tilt: [0, 0, 0], when, steady: true });
  stack("body", 2, -74, 0.3);
  stack("side", 3, -12, 0.38);
  stack("edge", 5, 86, 0.5);
  for (const ex of [46, 70]) add({ uv: "eye", lash: true, w: 14 * UNIT, h: 18.2 * UNIT, home: [(ex - 60) * UNIT, -34 + (108 - 66) * UNIT, 4], rot: [0, 0, 0], away: [(ex - 58) * 2.6, 14, 60], tilt: [0, 0, 0], when: 0.44, steady: true });
  [5, 2, 2, 1, 5].forEach((v, i) => add({ uv: `c${v}`, w: 27, h: 27, home: [0, 6, -4], rot: [0, 0, 0], away: [[-66, 128, 40], [74, 150, -20], [-196, 20, 80], [204, 36, 60], [30, -150, 90]][i], tallAway: [[-20, 214, 40], [28, 98, 90], [-40, -82, 90], [56, -96, 40], [0, -232, 60]][i], tilt: [0.5, 1 + rnd() * 1.6, rnd()], when: 0.02 + i * 0.05, gone: true, coin: true }));

  const stars = sky.ink ? [] : Array.from({ length: 70 }, () => ({ x: rnd() * 2 - 1, y: rnd() * 1.1 - 0.1, s: 0.6 + rnd() * 1.5, f: rnd() * 6.3 }));

  let scale = Math.min(devicePixelRatio || 1, 1.6);
  let W = 1; let H = 1;
  const fit = () => {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  fit();

  // How big Ray ends up, in pixels per millimetre, and where: the page puts its own Ray exactly there.
  const landing = () => { const u = Math.min(W / 400, (H * 0.5) / 226, 1.75); return { u, x: W / 2, y: H * 0.8 - 34 * u }; };

  /* one frame. t: seconds into the film, or null while the question is up */
  let list = [];
  function frame(now, t) {
    const T = t ?? 0;
    const dive = inOut(span(T, 0, 2.05));
    const cam = { x: Math.sin(now * 0.16) * 0.12, y: mix(2.45, -9.3, dive) + Math.sin(now * 0.4) * 0.04, z: mix(1.2, -1.2, span(T, 0, 2.2)), pitch: mix(0.075, 0, dive) - Math.sin(smooth(span(T, 0, 1.75)) * Math.PI) * 0.78 };
    const tall = H > W;
    const f = tall ? 1.55 : 2.15; // focal length against half the height
    const cp = Math.cos(cam.pitch); const sp = Math.sin(cam.pitch);
    const see = (x, y, z) => { x -= cam.x; y -= cam.y; z -= cam.z; return [x, y * cp - z * -sp, y * -sp + z * cp]; };
    list = [];

    for (const s of stars) list.push({ d: 999, pts: null, star: s });
    const hide = 1 - span(T, 1.2, 1.7);
    for (const c of clouds) {
      if (!c.low && hide <= 0) continue;
      if (c.low && T < 0.75) continue;
      const x = c.x + Math.sin(now * 0.09 + c.sway) * 0.22;
      const [vx, vy, vz] = see(x, c.y, c.z);
      const d = -vz;
      if (d < 0.25) continue;
      const w = c.s * (c.flip ? -1 : 1) * 0.5; const h = c.s / 3;
      const near = smooth(span(d, 0.25, 1.9));
      const far = c.low ? span(d, 9, 30) * 0.75 : span(d, 7, 38);
      const lit = tone.lit.map((v, i) => mix(v * Math.min(1, c.bright + 0.06), tone.haze[i], far));
      const dark = tone.shade.map((v, i) => mix(v, tone.haze[i], far * 0.92));
      const k = c.pic; const u0 = (k % 2) / 2 + 0.002; const v0 = Math.floor(k / 2) / 2 + 0.003;
      list.push({ d, pts: [[vx - w, vy + h, vz], [vx + w, vy + h, vz], [vx + w, vy - h, vz], [vx - w, vy - h, vz]], uv: [u0, v0, u0 + 0.496, v0 + 0.494], a: [...lit, near * (c.low ? span(T, 0.75, 1.5) * (1 - span(T, 5.1, 5.8) * 0) : hide)], b: [...dark, 0] });
    }

    if (T > 0.9) {
      const land = landing();
      const dist = 8.2;
      const mm = (land.u / (H / 2)) * (dist / f); // world size of a millimetre so the last frame matches the page
      const gx = ((land.x - W / 2) / (H / 2)) * (dist / f);
      const come = inOut(span(T, 3.15, 4.75));
      const gy = ((H / 2 - mix(H * (tall ? 0.56 : 0.6), land.y, come)) / (H / 2)) * (dist / f);
      const lean = [mix(-0.42, 0, come), mix(-0.5 + (T - 1) * 0.2, 0, come), mix(0.1, 0, come)];
      const rise = mix(0.35, 0, smooth(span(T, 0.9, 2.6))) * 6;
      for (const p of parts) {
        const e = back(span(T, 3.05 + p.when, 4.15 + p.when));
        const still = 1 - clamp(e);
        const bob = Math.sin(now * 0.9 + p.phase) * 7 * still;
        const off = 1 - e;
        const far = (tall && p.tallAway) || p.away;
        const pos = [p.home[0] * e + far[0] * off, p.home[1] * e + far[1] * off + bob, p.home[2] * e + far[2] * off];
        const rot = p.steady ? [0, 0, 0] : p.rot.map((r, i) => r * clamp(e) + (p.tilt[i] + p.spin[i] * (T - 1) * (p.coin ? 3 : 1)) * still);
        const shrink = p.gone ? 1 - span(T, 3.6 + p.when, 4.0 + p.when) : 1;
        if (shrink <= 0) continue;
        const open = p.lash ? T > 4.95 && !(T > 5.35 && T < 5.47) : true;
        const hw = (p.w / 2) * shrink; const hh = (p.h / 2) * shrink;
        const pts = [[-hw, hh, 0], [hw, hh, 0], [hw, -hh, 0], [-hw, -hh, 0]].map((q) => {
          const a = turn(q, rot);
          const g = turn([a[0] + pos[0], a[1] + pos[1], a[2] + pos[2]], lean);
          return [g[0] * mm + gx, g[1] * mm + gy + rise * 0.3, g[2] * mm - dist];
        });
        const nx = turn(turn([0, 0, 1], rot), lean);
        const light = mix(clamp(0.8 + 0.2 * Math.abs(nx[2]) + 0.16 * nx[1], 0.6, 1.08), 1, come);
        const d = -(pts[0][2] + pts[2][2]) / 2;
        const fog = 1 - smooth(span(T, 1.0, 2.2));
        list.push({ d: mix(d, dist - p.home[2] * 0.01, come), pts, uv: uv[open ? p.uv : "lash"], a: [light, light, light, smooth(span(T, 0.95, 1.7))], b: [...tone.lit, 1 + fog * 0.85] });
      }
    }

    // the moment inside the cloud: everything goes soft and white
    const white = Math.sin(span(T, 0.62, 1.72) * Math.PI) ** 1.5;
    if (canvas.nextElementSibling) canvas.nextElementSibling.style.opacity = white.toFixed(3);

    list.sort((p, q) => q.d - p.d);
    let n = 0;
    const ax = f * (H / W);
    for (const q of list) {
      if (n >= MAX) break;
      let clip; let uvs; let a; let b;
      if (q.star) {
        const s = q.star; const py = s.y + dive * 1.4; const r = s.s / (H / 2);
        const tw = (0.45 + 0.4 * Math.sin(now * 1.3 + s.f)) * (1 - span(T, 0.3, 0.9));
        if (tw <= 0) continue;
        clip = [[-r, r], [r, r], [r, -r], [-r, -r]].map(([x, y]) => [s.x + (x * H) / W, py + y, 0, 1]); uvs = uv.dot; a = [1, 1, 1, tw]; b = [0, 0, 0, 1];
      } else {
        clip = q.pts.map(([x, y, z]) => [x * ax, y * f, 0, Math.max(0.02, -z)]); uvs = q.uv; ({ a, b } = q);
        if (clip.every((c) => c[0] < -c[3]) || clip.every((c) => c[0] > c[3]) || clip.every((c) => c[1] < -c[3]) || clip.every((c) => c[1] > c[3])) continue;
      }
      const tex = [[uvs[0], uvs[1]], [uvs[2], uvs[1]], [uvs[2], uvs[3]], [uvs[0], uvs[3]]];
      let o = n * 6 * FLOATS;
      for (const i of [0, 1, 2, 0, 2, 3]) { data.set(clip[i], o); data.set(tex[i], o + 4); data.set(a, o + 6); data.set(b, o + 10); o += FLOATS; }
      n += 1;
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * 6 * FLOATS));
    gl.drawArrays(gl.TRIANGLES, 0, n * 6);
  }

  // Phones differ a lot: if frames come slowly, draw fewer pixels.
  let slow = 0;
  const pace = (ms) => { slow = slow * 0.9 + ms * 0.1; if (slow > 24 && scale > 0.6) { scale = Math.max(0.55, scale * 0.78); slow = 0; fit(); } };

  return { frame, fit, pace, landing, end: () => gl.getExtension("WEBGL_lose_context")?.loseContext() };
}
