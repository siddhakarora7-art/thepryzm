// The sky the whole app lives in. Every page is a height in the same sky, from the clouds up to orbit.
// Drawn live with WebGL from one small cloud picture and one sheet of painted parts; nothing is a video.
import { calm } from "./dom.js";
import { NOTE_LOOK, rosettePath } from "./fan.js";
import { COLORS, INK, WEAR } from "./ray.js";

/* ---------- places ---------- */

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// sky: top to horizon. lit and shade: sunny and shaded side of a cloud. haze: what far clouds fade into.
export const PLACES = {
  marigold: { sky: ["#FFB52E", "#FFC75F", "#FFE7B0"], lit: "#FFFBF0", shade: "#F9B283", haze: "#FFDD9C", height: 0 },
  aqua: { sky: ["#5FCDDE", "#7FD8E5", "#D6F4F0"], lit: "#FFFFFF", shade: "#8FC6E2", haze: "#CDEFF0", height: 1 },
  lavender: { sky: ["#B4A4EE", "#C4B7F1", "#F9CFDF"], lit: "#FFF6F4", shade: "#B6A2E6", haze: "#EBC9E6", height: 2 },
  ink: { sky: ["#031713", "#08302A", "#0E4139"], lit: "#5B9C95", shade: "#10453E", haze: "#0E4139", height: 3, space: 1 },
  pink: { sky: ["#F283B7", "#F797C2", "#FFD2BC"], lit: "#FFF4EC", shade: "#E88FBB", haze: "#FCBCC6", height: 0 },
  paper: { sky: ["#CFE3DD", "#DEEBE6", "#F4F9F7"], lit: "#FFFFFF", shade: "#BFD5CE", haze: "#E6F0EC", height: 1 },
  dawn: { sky: ["#57C4D8", "#A8E0DC", "#FFCB6B"], lit: "#FFF6E6", shade: "#EE9FB4", haze: "#FFD893" },
  day: { sky: ["#55C0D8", "#9ADFE8", "#E4F5EC"], lit: "#FFFFFF", shade: "#8FBFDD", haze: "#DDF2EF" },
  dusk: { sky: ["#B3A3EA", "#F2A0C4", "#FFBE6E"], lit: "#FFE9D2", shade: "#B27CC4", haze: "#FFB98A" },
  night: { sky: ["#07251F", "#0D3F39", "#1C6E6C"], lit: "#B4D9D3", shade: "#17514B", haze: "#1C6562", space: 0.45, dark: true },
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
  slot("spark", 64, 64, 640, () => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(0.25, "rgba(255,240,205,.95)"); g.addColorStop(1, "rgba(255,225,160,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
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

const PRECISION = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";
// Which of the two skies a point belongs to: the old one, or the new one spreading out from Ray.
const SHARED = `uniform vec2 res;uniform vec2 eye;uniform float ring;uniform float blend;
float inside(vec2 q){return max(blend,smoothstep(ring,ring-.012,distance(q,eye)));}
vec3 rainbow(float t){return clamp(vec3(1.5-abs(4.*t-1.),1.6-abs(4.*t-2.),1.5-abs(4.*t-3.)),0.,1.);}`;

const SKY_VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const SKY_FRAG = `${PRECISION}${SHARED}
uniform vec3 a0;uniform vec3 a1;uniform vec3 a2;uniform vec3 b0;uniform vec3 b1;uniform vec3 b2;
uniform float spaceA;uniform float spaceB;uniform float time;uniform float pan;uniform float horizon;uniform float burst;uniform float warp;uniform float glow;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 grade(float y,vec3 c0,vec3 c1,vec3 c2){return mix(mix(c0,c1,smoothstep(0.,.55,y)),c2,smoothstep(.45,1.,y));}
float stars(vec2 q,float n,float t){q.y*=mix(1.,.08,warp);vec2 g=floor(q*n);vec2 f=fract(q*n)-.5;float h=hash(g);vec2 o=(vec2(hash(g+3.1),hash(g+7.7))-.5)*.7;float tw=.55+.45*sin(t*(1.+h*2.)+h*40.);return step(.86,h)*smoothstep(.09*(.4+h),0.,length(f-o))*tw;}
void main(){
  vec2 q=gl_FragCoord.xy/res.y;float y=1.-q.y;float k=inside(q);
  float s=(y+pan)/horizon;
  vec3 c=mix(grade(s,a0,a1,a2),grade(s,b0,b1,b2),k);
  float sp=mix(spaceA,spaceB,k);
  if(sp>.01){
    float t=time;
    float st=stars(q+vec2(t*.002,0.),14.,t)+stars(q*1.7+vec2(t*.004,2.),18.,t)*.7+stars(q*3.1+vec2(t*.006,5.),20.,t)*.45;
    c+=st*sp*vec3(1.,.97,.9);
    // aurora: light through a prism, very slowly
    float w=sin(q.x*3.+t*.17)*.09+sin(q.x*7.-t*.11)*.035;
    float band=(1.-y)-(.66+w);
    float cur=exp(-abs(band)*9.)*(.55+.45*sin(q.x*38.+sin(t*.4+q.x*9.)*3.));
    c+=rainbow(clamp(.5-band*3.4,0.,1.))*cur*.2*max(0.,sp-.4)*1.7;
    // the planet, seen from orbit
    float R=2.7;vec2 m=vec2(res.x/res.y*.5,-R+.13);float d=length(q-m)-R;float P=max(0.,sp-.6)*2.5;
    vec2 sph=vec2(atan(q.x-m.x,q.y-m.y)*7.+t*.012,d*9.);
    float city=stars(sph,7.,t*.3)+stars(sph*2.1,8.,t*.2)*.8;
    vec3 land=mix(vec3(.012,.07,.062),vec3(.03,.16,.15),smoothstep(-.25,0.,d))+city*vec3(1.,.72,.25)*smoothstep(-.01,-.06,d)*.9;
    c=mix(c,land,smoothstep(.002,-.002,d)*P);
    c+=(vec3(.45,.95,.92)*exp(-max(d,0.)*26.)+vec3(1.,.72,.3)*exp(-max(d,0.)*90.))*step(0.,d)*P*.75;
    c+=vec3(.45,.95,.9)*exp(min(d,0.)*34.)*step(d,0.)*P*.4;
  }
  // the edge of the new sky splits into colours, like light leaving a prism
  float e=distance(q,eye);float x=(ring-e)/(.05+ring*.1);
  if(ring>.001&&x>-1.&&x<2.){
    float body=smoothstep(-.12,.2,x)*smoothstep(1.25,.45,x)*(1.-smoothstep(.7,2.1,ring));
    vec3 r=mix(rainbow(clamp(1.-x,0.,1.)),vec3(1.),.22)*body*.78;
    c=1.-(1.-c)*(1.-r);
    c+=vec3(1.)*exp(-abs(x-.02)*16.)*.7*(1.-smoothstep(.4,1.8,ring));
  }
  if(burst>.004){
    vec2 v=q-eye;float a=atan(v.y,v.x);float n=.5+.5*sin(a*9.+time*1.1)*sin(a*5.-time*.7+1.3);
    float ray=pow(n,2.4)*exp(-length(v)*1.5);
    c+=rainbow(fract(a/6.2832*2.+time*.05))*ray*burst*1.1+vec3(1.)*exp(-length(v)*7.)*burst*.6;
  }
  gl_FragColor=vec4(mix(c,vec3(1.,.965,.9),glow),1.);
}`;

const VERT = "attribute vec4 p;attribute vec2 t;attribute vec4 a;varying vec2 T;varying vec4 A;void main(){gl_Position=p;T=t;A=a;}";
// a = alpha, how far into the haze, brightness, kind (0 a cloud, 1 a painted part).
const FRAG = `${PRECISION}${SHARED}
uniform sampler2D cloud;uniform sampler2D parts;uniform float glow;
uniform vec3 litA;uniform vec3 shadeA;uniform vec3 hazeA;uniform vec3 litB;uniform vec3 shadeB;uniform vec3 hazeB;varying vec2 T;varying vec4 A;
void main(){
  if(A.w<.5){
    float k=inside(gl_FragCoord.xy/res.y);vec4 c=texture2D(cloud,T);float l=c.a>.01?c.r/c.a:0.;
    vec3 haze=mix(hazeA,hazeB,k);vec3 lit=mix(mix(litA,litB,k)*A.z,haze,A.y);vec3 dark=mix(mix(shadeA,shadeB,k),haze,A.y*.92);
    gl_FragColor=vec4(mix(mix(dark,lit,smoothstep(0.,.92,l)),vec3(1.,.965,.9),glow),1.)*c.a*A.x;
  }else{vec4 c=texture2D(parts,T);gl_FragColor=vec4(mix(c.rgb*A.z,vec3(1.,.965,.9)*c.a,A.y),c.a)*A.x;}
}`;

const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

const FILM_NOTES = [500, 200, 100, 50, 20, 10];
const FLOATS = 10;
const MAX = 420;

class World {
  constructor() {
    this.ready = false;
    this.from = PLACES.marigold;
    this.to = PLACES.marigold;
    this.ring = 0;
    this.blend = 1;
    this.burst = 0;
    this.rush = 0;
    this.gate = 0; // 1 while the opening is up: the camera looks more level
    this.filmAt = null;
    this.bits = [];
    this.moves = [];
    this.touched = performance.now();
  }

  async start(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, powerPreference: "default", failIfMajorPerformanceCaveat: false });
    if (!gl) throw new Error("no webgl");
    this.gl = gl;
    const [cloud] = await Promise.all([picture("/img/clouds.webp"), document.fonts.load('800 60px "Anek Latin"', "0")]);
    this.sky = this.program(SKY_VERT, SKY_FRAG);
    this.things = this.program(VERT, FRAG);
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.data = new Float32Array(MAX * 6 * FLOATS);
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.texture(0, cloud);
    this.look = { color: "white", wear: "none" };
    this.dress(this.look);
    this.sowClouds();
    this.layOut();
    this.fit();
    this.ready = true;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.ready = false; document.documentElement.classList.remove("has-world"); });
    addEventListener("resize", () => this.fit());
    for (const ev of ["pointerdown", "pointermove", "keydown", "scroll", "touchmove"]) addEventListener(ev, () => { this.touched = performance.now(); }, { passive: true });
    if (calm()) { this.draw(0); return; }
    let last = 0;
    const tick = (now) => {
      requestAnimationFrame(tick);
      if (!this.ready || document.hidden) return;
      const busy = this.moves.length || this.bits.length || this.filmAt != null;
      // Nothing to see behind the white page, and no need for 60 frames a second when nobody is touching it.
      if (!busy && scrollY > innerHeight * 1.05) return;
      const gap = busy ? 0 : this.gate ? 22 : now - this.touched > 15000 ? 90 : 30;
      if (now - last < gap) return;
      if (busy) this.pace(Math.min(100, now - last));
      last = now;
      this.draw(now / 1000);
    };
    requestAnimationFrame(tick);
  }

  program(vs, fs) {
    const { gl } = this;
    const prog = gl.createProgram();
    for (const [kind, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(kind);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i += 1) { const { name } = gl.getActiveUniform(prog, i); u[name] = gl.getUniformLocation(prog, name); }
    return { prog, u, at: (n) => gl.getAttribLocation(prog, n) };
  }

  texture(unit, img) {
    const { gl } = this;
    this.tex ||= [];
    this.tex[unit] ||= gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, this.tex[unit]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D); // Both pictures are powers of two, which this needs.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  dress(look) {
    this.look = look;
    if (!this.gl) return;
    const [sheet, uv] = paintParts(look);
    this.uv = uv;
    this.texture(1, sheet);
  }

  fit() {
    const c = this.canvas;
    this.W = innerWidth; this.H = c.clientHeight || innerHeight;
    // Clouds are soft, so the everyday sky needs fewer pixels than the film with its crisp notes.
    const want = Math.min(devicePixelRatio || 1, this.filmAt != null || this.gate ? 1.6 : 1);
    this.scale = Math.min(want, this.cap || 9);
    c.width = Math.round(this.W * this.scale); c.height = Math.round(this.H * this.scale);
  }

  pace(ms) {
    this.slow = (this.slow || 16) * 0.9 + ms * 0.1;
    if (this.slow > 24 && this.scale > 0.55) { this.cap = Math.max(0.5, this.scale * 0.78); this.slow = 16; this.fit(); }
  }

  sowClouds() {
    const rnd = seeded(20261);
    this.clouds = [];
    const puff = (x, y, z, s, low = 0) => this.clouds.push({ x, y, z, s, low, pic: Math.floor(rnd() * 4), flip: rnd() < 0.5, sway: rnd() * 6.3, bright: 0.9 + rnd() * 0.12 });
    for (let row = 0; row < 15; row += 1) {
      const z = -1.5 - row * 2.3 - row * row * 0.06;
      const wide = 5 + row * 2.1;
      const n = 6 + Math.round(row * 0.55);
      for (let i = 0; i < n; i += 1) puff(mix(-wide, wide, (i + rnd() * 0.9) / n), -0.5 + rnd() * 0.7 - row * 0.015, z + rnd() * 1.6, 3.3 + rnd() * 2 + row * 0.13);
    }
    for (let i = 0; i < 34; i += 1) puff(-13 + rnd() * 26, -13.4 + rnd() * 1.3, -8 - rnd() * 17, 4.5 + rnd() * 3, 1);
    for (const [x, y, z, s] of [[-5.4, -8.6, -13, 4], [5.8, -7.4, -14, 4.6], [-3.9, -11.3, -7.4, 2.6], [4.2, -11.4, -7.2, 2.9], [-9.5, -5.6, -16, 4.4]]) puff(x, y, z, s, 1);
  }

  // Ray and the money for the film, in millimetres around the point where he holds the notes.
  layOut() {
    const rnd = seeded(7);
    const SPREAD = [[[-150, 78, -40], [-92, 168, -30]], [[172, 92, 30], [96, 142, 40]], [[-262, -26, 60], [-104, 6, 70]], [[266, -10, -30], [112, -34, 10]], [[-138, -104, 50], [-86, -160, 60]], [[150, -112, 70], [92, -196, 60]]];
    this.cast = [];
    const add = (p) => this.cast.push({ spin: [rnd() * 0.7 - 0.35, rnd() * 0.9 - 0.45, rnd() * 0.5 - 0.25], phase: rnd() * 6.3, ...p });
    const reach = 17 * (FILM_NOTES.length - 1);
    FILM_NOTES.forEach((v, i) => {
      const { len } = NOTE_LOOK[v];
      const a = (-reach / 2 + (reach * i) / (FILM_NOTES.length - 1)) * (Math.PI / 180);
      const r = 24 + len / 2;
      const side = i % 2 ? 1 : -1;
      add({ uv: `n${v}`, w: 69, h: len + 3, home: [Math.sin(a) * r, Math.cos(a) * r, -8 + i * 0.6], rot: [0, 0, -a], away: SPREAD[i][0], tallAway: SPREAD[i][1], tilt: [0.35 + rnd() * 0.5, side * (0.35 + rnd() * 0.5), side * (0.25 + rnd() * 0.75)], when: 0.06 * i });
    });
    const rayY = -34 + (108 - 50) * UNIT;
    const stack = (uv, z, lift, when) => add({ uv, ...rayBox, home: [0, rayY, z], rot: [0, 0, 0], away: [0, lift, z * 8], tilt: [0, 0, 0], when, steady: true });
    stack("body", 2, -74, 0.3);
    stack("side", 3, -12, 0.38);
    for (const ex of [46, 70]) add({ uv: "eye", lash: true, w: 14 * UNIT, h: 18.2 * UNIT, home: [(ex - 60) * UNIT, -34 + 42 * UNIT, 4], rot: [0, 0, 0], away: [(ex - 58) * 2.6, 14, 60], tilt: [0, 0, 0], when: 0.44, steady: true });
    stack("edge", 5, 86, 0.5);
    [5, 2, 2, 1, 5].forEach((v, i) => add({ uv: `c${v}`, w: 27, h: 27, home: [0, 6, -4], rot: [0, 0, 0], away: [[-66, 128, 40], [74, 150, -20], [-196, 20, 80], [204, 36, 60], [30, -150, 90]][i], tallAway: [[-20, 214, 40], [28, 98, 90], [-40, -82, 90], [56, -96, 40], [0, -232, 60]][i], tilt: [0.5, 1 + rnd() * 1.6, rnd()], when: 0.02 + i * 0.05, gone: true, coin: true }));
  }

  /* ---------- moving about ---------- */

  move(ms, step, done) {
    const m = { t0: performance.now(), ms, step, done };
    this.moves.push(m);
    if (calm()) { step(1); done?.(); this.moves = []; this.draw(0); }
  }

  // Be somewhere at once, now or as soon as the sky is ready.
  stay(name) { this.moves = this.moves.filter((m) => !m.step.sky); this.from = this.to = PLACES[name]; this.blend = 1; this.ring = 0; this.rush = 0; this.veil = 0; this.warp = 0; this.level = undefined; if (this.ready && calm()) this.draw(0); }

  // A camera flash: hides the cut between the film and the page.
  pop() { this.move(620, (t) => { this.spike = (1 - t) ** 2.2; }, () => { this.spike = 0; }); }

  // how: "wave" spreads the new sky out from a point, "fly" climbs or sinks through the clouds, "fade" just changes.
  go(name, { how = "fade", at = null } = {}) {
    if (!this.ready) return;
    const next = PLACES[name];
    if (next === this.to && how !== "wave") return;
    this.moves = this.moves.filter((m) => !m.step.sky);
    this.from = this.to; this.to = next; this.ring = 0; this.blend = 0; this.rush = 0; this.veil = 0; this.warp = 0;
    const settle = () => { this.from = this.to; this.blend = 1; this.ring = 0; this.rush = 0; this.veil = 0; this.warp = 0; };
    const tag = (fn) => { fn.sky = true; return fn; };
    if (how === "wave" && at) {
      this.eye = at;
      const far = Math.hypot(Math.max(at.x, this.W - at.x), Math.max(at.y, this.H - at.y)) / this.H + 0.15;
      this.move(1050, tag((t) => { this.ring = far * (t < 0.12 ? t * 0.6 : 0.072 + 0.928 * inOut((t - 0.12) / 0.88)); }), settle);
      this.flash(at, 1);
    } else if (how === "fly") {
      const up = (next.height ?? 0) >= (this.from.height ?? 0) ? 1 : -1;
      const space = Math.max(next.space || 0, this.from.space || 0);
      this.move(1150, tag((t) => {
        this.blend = smooth(span(t, 0.28, 0.62));
        this.rush = t < 0.5 ? -up * 13 * (t * 2) ** 2.6 : up * 13 * (1 - (t - 0.5) * 2) ** 2.6;
        this.veil = Math.sin(t * Math.PI) ** 3 * (space ? 0.15 : 0.5);
        this.warp = Math.sin(t * Math.PI) ** 2 * space;
      }), settle);
    } else this.move(500, tag((t) => { this.blend = smooth(t); }), settle);
  }

  flash(at, power = 1, ms = 1500) {
    if (!this.ready || calm()) return;
    this.eye = at;
    this.move(ms, (t) => { this.burst = power * Math.sin(Math.min(1, t * 1.25) ** 0.45 * Math.PI) ** 1.2 * (1 - t * 0.4); }, () => { this.burst = 0; });
  }

  // Light gathering around Ray before he answers.
  charge(at, ms) {
    if (!this.ready || calm()) return;
    this.eye = at;
    this.move(ms, (t) => { this.burst = 0.75 * t * t * (0.8 + 0.2 * Math.sin(t * 60)); }, () => { this.burst = 0; });
  }

  // Screen point to a spot in the sky, z units in front of the camera.
  spot(x, y, z) {
    const f = this.H > this.W ? 1.55 : 2.15;
    return [((x - this.W / 2) / (this.H / 2)) * (z / f), ((this.H / 2 - y) / (this.H / 2)) * (z / f), -z];
  }

  rain(count = 46) {
    if (!this.ready || calm()) return;
    const kinds = ["n500", "n200", "n100", "n50", "n20", "n10", "c5", "c2", "c1"];
    for (let i = 0; i < count; i += 1) {
      const z = 3.2 + Math.random() * 6;
      const [x, y] = this.spot(Math.random() * this.W, -60 - Math.random() * this.H * 0.7, z);
      const uv = kinds[Math.floor(Math.random() * kinds.length)];
      const coin = uv[0] === "c";
      this.bits.push({ uv, w: coin ? 0.24 : 0.4, h: coin ? 0.24 : 0.86, p: [x, y, -z], v: [(Math.random() - 0.5) * 0.5, -1.2 - Math.random() * 1.1, 0], r: [Math.random() * 6, Math.random() * 6, Math.random() * 6], s: [1 + Math.random() * 2.4, 1 + Math.random() * 3, (Math.random() - 0.5) * 2], life: 4.6, age: -Math.random() * 0.8, sway: coin ? 0 : 0.7 });
    }
  }

  // Sparks from all over the sky spiral into one point.
  gather(at, count = 90) {
    if (!this.ready || calm()) return;
    const home = this.spot(at.x, at.y, 6);
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.4 + Math.random() * 3.4;
      this.bits.push({ uv: "spark", w: 0.05 + Math.random() * 0.09, h: 0, home, a, reach: r, p: [0, 0, 0], r: [0, 0, 0], s: [0, 0, 0], v: [0, 0, 0], life: 0.75 + Math.random() * 0.55, age: -Math.random() * 0.35 });
    }
  }

  // Notes that forget about gravity for a while.
  drift(count = 9) {
    if (!this.ready || calm()) return;
    for (let i = 0; i < count; i += 1) {
      const z = 5 + Math.random() * 5;
      const [x, y] = this.spot(Math.random() * this.W, this.H * (0.9 + Math.random() * 0.5), z);
      this.bits.push({ uv: `n${FILM_NOTES[i % 6]}`, w: 0.36, h: 0.78, p: [x, y, -z], v: [(Math.random() - 0.5) * 0.12, 0.34 + Math.random() * 0.3, 0], r: [Math.random(), Math.random(), Math.random() * 6], s: [0.3, 0.45, 0.2], life: 9, age: -Math.random() * 2, sway: 0.2 });
    }
  }

  /* ---------- the film ---------- */

  playFilm() { this.t0 = performance.now(); this.filmAt = 0; this.cap = undefined; this.fit(); }
  hurryFilm(to) { if (this.filmAt < to) this.t0 = performance.now() - to * 1000; }
  endFilm() { this.filmAt = null; this.gate = 0; this.fit(); }
  landing() { const { W } = this; const H = innerHeight; const u = Math.min(W / 400, (H * 0.5) / 226, 1.75); return { u, x: W / 2, y: H * 0.8 - 34 * u }; }

  /* ---------- one frame ---------- */

  draw(now) {
    const { gl, W, H } = this;
    const clock = performance.now();
    for (const m of [...this.moves]) { const t = Math.min(1, (clock - m.t0) / m.ms); m.step(t); if (t >= 1) { this.moves.splice(this.moves.indexOf(m), 1); m.done?.(); } }
    const dt = Math.min(0.05, now - (this.last || now)); this.last = now;
    const film = this.filmAt != null;
    if (film) { this.filmAt = (clock - this.t0) / 1000; this.onfilm?.(this.filmAt); }
    if (!this.ready) return;
    const T = this.filmAt ?? 0;
    const tall = H > W;
    const f = tall ? 1.55 : 2.15;
    const dive = inOut(span(T, 0, 2.05));
    const level = this.gate ? 0.075 : tall ? 0.36 : 0.23;
    this.level = mix(this.level ?? level, level, 0.07);
    const cam = { x: Math.sin(now * 0.16) * 0.12 + (this.lean?.x || 0) * 0.35, y: mix(2.45, -9.3, dive) + Math.sin(now * 0.4) * 0.04 + (this.lean?.y || 0) * 0.12, z: mix(1.2, -1.2, span(T, 0, 2.2)), pitch: mix(this.level, 0, dive) - Math.sin(smooth(span(T, 0, 1.75)) * Math.PI) * 0.78 };
    const cp = Math.cos(cam.pitch); const sp = Math.sin(cam.pitch);
    const see = (x, y, z) => { x -= cam.x; y -= cam.y; z -= cam.z; return [x, y * cp + z * sp, -y * sp + z * cp]; };
    const list = [];
    const { from: A, to: B } = this;
    const space = mix(A.space || 0, B.space || 0, this.blend >= 1 ? 1 : this.ring > 1.2 ? 1 : this.blend);
    const many = 1 - span(space, 0.5, 0.95);

    const hide = 1 - span(T, 1.2, 1.7);
    for (const c of this.clouds) {
      if (c.low ? !film || T < 0.75 : hide <= 0 || many <= 0) continue;
      const [vx, vy, vz] = see(c.x + Math.sin(now * 0.09 + c.sway) * 0.22 + (c.low ? 0 : now * 0.018 * (1 + (c.sway % 1))) % 0.6, c.y + this.rush * (c.low ? 0 : 1), c.z);
      const d = -vz;
      if (d < 0.25) continue;
      const w = c.s * (c.flip ? -1 : 1) * 0.5; const h = c.s / 3;
      const k = c.pic; const u0 = (k % 2) / 2 + 0.002; const v0 = Math.floor(k / 2) / 2 + 0.003;
      list.push({ d, pts: [[vx - w, vy + h, vz], [vx + w, vy + h, vz], [vx + w, vy - h, vz], [vx - w, vy - h, vz]], uv: [u0, v0, u0 + 0.496, v0 + 0.494], a: smooth(span(d, 0.25, 1.9)) * (c.low ? span(T, 0.75, 1.5) : hide * many), far: c.low ? span(d, 9, 30) * 0.75 : span(d, 7, 38), bright: c.bright, kind: 0 });
    }

    if (film && T > 0.9) {
      const land = this.landing();
      const dist = 8.2;
      const mm = (land.u / (H / 2)) * (dist / f); // so the last frame matches the page's own Ray exactly
      const come = inOut(span(T, 3.15, 4.75));
      const gx = ((land.x - W / 2) / (H / 2)) * (dist / f);
      const gy = ((H / 2 - mix(H * (tall ? 0.56 : 0.6), land.y, come)) / (H / 2)) * (dist / f);
      const lean = [mix(-0.42, 0, come), mix(-0.5 + (T - 1) * 0.2, 0, come), mix(0.1, 0, come)];
      const rise = mix(0.35, 0, smooth(span(T, 0.9, 2.6))) * 6;
      for (const p of this.cast) {
        const e = back(span(T, 3.05 + p.when, 4.15 + p.when));
        const still = 1 - clamp(e);
        const off = 1 - e;
        const far = (tall && p.tallAway) || p.away;
        const pos = [p.home[0] * e + far[0] * off, p.home[1] * e + far[1] * off + Math.sin(now * 0.9 + p.phase) * 7 * still, p.home[2] * e + far[2] * off];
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
        const d = -(pts[0][2] + pts[2][2]) / 2;
        list.push({ d: mix(d, dist - p.home[2] * 0.01, come), pts, uv: this.uv[open ? p.uv : "lash"], a: smooth(span(T, 0.95, 1.7)), far: (1 - smooth(span(T, 1.0, 2.2))) * 0.85, bright: mix(clamp(0.8 + 0.2 * Math.abs(nx[2]) + 0.16 * nx[1], 0.6, 1.08), 1, come), kind: 1 });
      }
    }

    this.bits = this.bits.filter((b) => {
      b.age += dt;
      if (b.age < 0) return true;
      if (b.age > b.life) return false;
      const t = b.age / b.life;
      let w = b.w; let h = b.h || b.w; let a = 1;
      if (b.home) {
        const k = 1 - inOut(t); const ang = b.a + (1 - k) * 4.2;
        b.p = [b.home[0] + Math.cos(ang) * b.reach * k, b.home[1] + Math.sin(ang) * b.reach * k * 0.8, b.home[2]];
        a = Math.min(1, t * 5); w *= 0.4 + k; h = w;
      } else {
        for (let i = 0; i < 3; i += 1) { b.p[i] += b.v[i] * dt; b.r[i] += b.s[i] * dt; }
        b.p[0] += Math.sin(b.age * 2.4 + b.r[2]) * b.sway * dt;
        a = Math.min(1, t * 8, (1 - t) * 6);
      }
      const pts = [[-w, h, 0], [w, h, 0], [w, -h, 0], [-w, -h, 0]].map((q) => { const g = turn([q[0] / 2, q[1] / 2, 0], b.r); return [g[0] + b.p[0], g[1] + b.p[1], g[2] + b.p[2]]; });
      const n = turn([0, 0, 1], b.r);
      list.push({ d: -b.p[2], pts, uv: this.uv[b.uv], a, far: 0, bright: b.home ? 1 : 0.78 + 0.26 * Math.abs(n[2]), kind: 1 });
      return true;
    });

    /* the sky itself */
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    const eye = this.eye || { x: W / 2, y: H / 2 };
    const white = film ? Math.sin(span(T, 0.62, 1.72) * Math.PI) ** 1.5 : 0;
    const glow = Math.max(white, this.spike || 0, (this.veil || 0) * (1 - space));
    const common = (u) => { gl.uniform2f(u.res, this.canvas.width, this.canvas.height); gl.uniform2f(u.eye, eye.x / H, 1 - eye.y / H); gl.uniform1f(u.ring, this.ring); gl.uniform1f(u.blend, this.blend); gl.uniform1f(u.glow, glow); };
    let { prog, u, at } = this.sky;
    gl.useProgram(prog);
    common(u);
    A.sky.forEach((c, i) => gl.uniform3fv(u[`a${i}`], rgb(c)));
    B.sky.forEach((c, i) => gl.uniform3fv(u[`b${i}`], rgb(c)));
    gl.uniform1f(u.spaceA, A.space || 0); gl.uniform1f(u.spaceB, B.space || 0);
    gl.uniform1f(u.time, now % 1000); gl.uniform1f(u.burst, this.burst); gl.uniform1f(u.warp, this.warp || 0);
    gl.uniform1f(u.horizon, this.gate ? 0.6 : 0.84);
    gl.uniform1f(u.pan, film ? mix(0, -0.5, dive) - Math.sin(smooth(span(T, 0, 1.75)) * Math.PI) * -0.8 : this.rush * 0.012);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    const sp0 = at("p");
    gl.enableVertexAttribArray(sp0);
    gl.vertexAttribPointer(sp0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    /* everything in it, far to near */
    list.sort((p, q) => q.d - p.d);
    const ax = f * (H / W);
    let n = 0;
    for (const q of list) {
      if (n >= MAX) break;
      const clip = q.pts.map(([x, y, z]) => [x * ax, y * f, 0, Math.max(0.02, -z)]);
      if (clip.every((c) => c[0] < -c[3]) || clip.every((c) => c[0] > c[3]) || clip.every((c) => c[1] < -c[3]) || clip.every((c) => c[1] > c[3])) continue;
      const [ua, va, ub, vb] = q.uv;
      const tex = [[ua, va], [ub, va], [ub, vb], [ua, vb]];
      let o = n * 6 * FLOATS;
      for (const i of [0, 1, 2, 0, 2, 3]) { this.data.set(clip[i], o); this.data.set(tex[i], o + 4); this.data[o + 6] = q.a; this.data[o + 7] = q.far; this.data[o + 8] = q.bright; this.data[o + 9] = q.kind; o += FLOATS; }
      n += 1;
    }
    if (!n) return;
    ({ prog, u, at } = this.things);
    gl.useProgram(prog);
    common(u);
    gl.uniform1i(u.cloud, 0); gl.uniform1i(u.parts, 1);
    for (const [k, P] of [["A", A], ["B", B]]) for (const c of ["lit", "shade", "haze"]) gl.uniform3fv(u[c + k], rgb(P[c]));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, n * 6 * FLOATS));
    [["p", 4], ["t", 2], ["a", 4]].reduce((off, [name, size]) => { const loc = at(name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, FLOATS * 4, off * 4); return off + size; }, 0);
    gl.drawArrays(gl.TRIANGLES, 0, n * 6);
  }
}

export const world = new World();
export const middleOf = (el) => { const r = el?.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height * 0.62 } : null; };
