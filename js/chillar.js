// Chillar: a loud little flying coin. Ray judges; Chillar yells what to do next, flies there and points.
import { ask, leftLine, suggestions } from "./ask.js";
import { calm, h } from "./dom.js";
import { POKED, TOUR, onVerdict, react, tips } from "./chillar-says.js";
import { inApp } from "./inapp.js";
import { dayKey, rupees, saved } from "./money.js";
import { play } from "./sound.js";
import * as store from "./store.js";
import { world } from "./world.js";

const KEY = "pryzm.chillar";
const HOMES = ["today", "check", "goals", "month"];
const mem = { mode: "loud", met: false, seen: {}, shushed: 0 };
try { Object.assign(mem, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* fresh start */ }
const remember = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* private window */ } };

export const chillarMode = () => mem.mode;
export function setChillar(mode) {
  if (mode === "off") { sendAway(); return; }
  const was = mem.mode;
  mem.mode = mode; mem.shushed = 0; remember();
  if (was === "off") popOut(); else arrive(view);
  paint();
  say({ text: mode === "loud" ? "I’M BACK! Did you miss me?" : "Fine. I’ll whisper. Tap me if you need me.", loud: mode === "loud", mood: "happy" });
}

/* ---------- sending him away, and calling him back ---------- */

let knob; let leaving;
const paint = () => {
  if (!knob) return;
  const off = mem.mode === "off";
  knob.classList.toggle("is-off", off);
  knob.setAttribute("aria-label", off ? "Bring Chillar back" : "Hide Chillar");
  knob.title = off ? "Bring Chillar back" : "Hide Chillar";
};
const wake = () => setChillar(mem.last || "loud");

// The coin in the top bar: one tap and he's gone, another and he's back.
export function chillarButton() {
  knob = h("button", { type: "button", class: "sound coin-knob", hidden: true, onclick: () => (mem.mode === "off" ? wake() : sendAway()) },
    h("svg", { viewBox: "-7 0 42 28", "aria-hidden": "true" }, h("path", { class: "k-wing", d: "M4.6 11.5C1.5 5.8-4.6 5.4-5.4 8.2c-.6 2.2 1 3.2 2.4 3.2-1.9.6-2 3-.2 3.7 2.2.9 5.4.5 7.6-.4M23.4 11.5c3.1-5.7 9.2-6.1 10-3.3.6 2.2-1 3.2-2.4 3.2 1.9.6 2 3 .2 3.7-2.2.9-5.4.5-7.6-.4" }), h("circle", { class: "k-body", cx: 14, cy: 14, r: 10.5 }),
      h("g", { class: "k-awake" }, h("path", { d: "M10.4 11.2v2.4M17.6 11.2v2.4M10 18q4 3 8 0" })),
      h("g", { class: "k-gone" }, h("path", { d: "M8.8 12.6q1.6 1.5 3.2 0M16 12.6q1.6 1.5 3.2 0M11.5 18.4h5" }))));
  paint();
  return knob;
}
function atKnob() { const r = knob?.getBoundingClientRect(); const s = size(); return r?.width ? { x: r.left + r.width / 2 - s / 2, y: r.top + r.height / 2 - s / 2 } : { x: innerWidth, y: 0 }; }

function sendAway() {
  if (mem.mode === "off") return;
  mem.last = mem.mode; mem.mode = "off"; mem.shushed = 0; remember();
  clearTimeout(plans); tour = -1; target = null; flung = 0; grabbed = null;
  hush(); paint();
  const gone = () => { box.hidden = true; box.classList.remove("is-leaving"); box.dataset.mood = ""; };
  if (!box.hidden && !calm()) { Object.assign(to, atKnob()); box.dataset.mood = "sad"; pose(""); box.classList.add("is-leaving"); play.fly(false); wakeUp(); clearTimeout(leaving); leaving = setTimeout(gone, 520); } else gone();
  app.tell?.("Chillar’s gone. His coin is up top", wake, "Bring back");
}

function popOut() {
  clearTimeout(leaving);
  box.classList.remove("is-leaving");
  arrive(view);
  if (box.hidden || calm()) return;
  Object.assign(at, atKnob(), { vx: 0, vy: 0 });
  box.classList.add("is-arriving"); setTimeout(() => box.classList.remove("is-arriving"), 500);
  play.fly(true);
  wakeUp();
}

let app = {}; let asking = null;
let box; let bubble; let view = null; let busy = false;
let spoke = 0; let next; let tour = -1; let drowsy;
const at = { x: 0, y: 0, vx: 0, vy: 0 };
const to = { x: 0, y: 0 };
let grabbed = null; let flung = 0; let moving = false; let side = "right"; let target = null;

const clock = () => { const d = new Date(); return { today: dayKey(), hour: d.getHours(), now: d.getTime() }; };
const size = () => box.offsetWidth || 88;
const away = () => box.hidden || document.documentElement.classList.contains("in-sky") || document.querySelector("dialog[open]");

function draw() {
  const eye = (x) => h("g", { class: "c-eye", transform: `translate(${x} 50)` }, h("ellipse", { rx: 11.5, ry: 13.5, fill: "#fff", stroke: "#0C3B33", "stroke-width": 4 }), h("g", { class: "c-pupil" }, h("circle", { r: 5.4, fill: "#0C3B33" }), h("circle", { cx: 1.8, cy: -2, r: 1.7, fill: "#fff" })), h("path", { class: "c-lash", d: "M-9 1Q0 9 9 1", fill: "none", stroke: "#0C3B33", "stroke-width": 5, "stroke-linecap": "round" }));
  const line = (d, w = 5, cls) => h("path", { d, fill: "none", stroke: "#0C3B33", "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round", class: cls });
  const arm = (dir) => h("g", { class: `c-arm c-arm--${dir}` }, line(dir === "l" ? "M22 68Q8 72 4 84" : "M98 68Q112 72 116 84"), h("circle", { cx: dir === "l" ? 4 : 116, cy: 85, r: 6.5, fill: "#FFC83D", stroke: "#0C3B33", "stroke-width": 4 }));
  const wing = (dir) => h("path", { class: `c-wing c-wing--${dir}`, fill: "#fff", stroke: "#0C3B33", "stroke-width": 4.5, "stroke-linejoin": "round", d: dir === "l" ? "M26 50C14 26-10 22-14 34c-3 8 4 12 9 12-7 2-8 11-1 14 9 4 22 2 32-2z" : "M94 50c12-24 36-28 40-16 3 8-4 12-9 12 7 2 8 11 1 14-9 4-22 2-32-2z" });
  return h("svg", { viewBox: "-18 0 156 128", "aria-hidden": "true" },
    wing("l"), wing("r"),
    h("g", { class: "c-legs" }, line("M49 98L45 114L39 116"), line("M71 98L75 114L81 116")),
    h("circle", { cx: 60, cy: 58, r: 44, fill: "#FFC83D", stroke: "#0C3B33", "stroke-width": 6 }),
    h("path", { d: "M83 22a43 43 0 0 1-23 77a43 43 0 0 0 23-77z", fill: "#EBA400" }),
    h("circle", { cx: 60, cy: 58, r: 37, fill: "none", stroke: "#B97A00", "stroke-width": 3, "stroke-dasharray": "2.5 6.8", opacity: 0.75 }),
    h("path", { d: "M27 46a36 36 0 0 1 15-20", fill: "none", stroke: "#FFF3CC", "stroke-width": 6, "stroke-linecap": "round" }),
    arm("l"), arm("r"),
    h("g", { class: "c-face" }, eye(45), eye(76), h("g", { class: "c-brows" }, line("M34 32L52 32", 5, "c-brow c-brow--l"), line("M69 32L87 32", 5, "c-brow c-brow--r")),
      line("M49 77Q60 87 72 77", 5, "c-smile"),
      h("g", { class: "c-mouth" }, h("ellipse", { cx: 60.5, cy: 80, rx: 12, ry: 11, fill: "#7A1F3D", stroke: "#0C3B33", "stroke-width": 4 }), h("ellipse", { cx: 60.5, cy: 86, rx: 7, ry: 4, fill: "#F58DBD" }))));
}

/* ---------- where he is ---------- */

const bounds = () => { const s = size(); const phone = innerWidth <= 820; return { l: 8, r: innerWidth - s - 8, t: 70, b: innerHeight - s - (phone ? 84 : 22) }; };
function home() { const b = bounds(); to.x = side === "right" ? b.r : b.l; to.y = b.b; target = null; pose(""); wakeUp(); }
// While someone types he slips half out of sight, so he never covers what they're doing.
function tuck() { const b = bounds(); to.x = side === "right" ? innerWidth - size() * 0.42 : -size() * 0.58; to.y = Math.min(b.b, innerHeight * 0.3); target = null; pose(""); wakeUp(); }

function beside(el) {
  const r = el.getBoundingClientRect(); const s = size(); const b = bounds();
  const right = r.right + s + 6 < innerWidth;
  const left = r.left - s - 6 > 0;
  if (right) to.x = r.right + 6; else if (left) to.x = r.left - s - 6; else to.x = Math.min(b.r, Math.max(b.l, r.right - s * 1.1));
  to.y = right || left ? r.top + r.height / 2 - s / 2 : r.bottom + 6;
  to.y = Math.min(b.b, Math.max(b.t, to.y));
  target = el;
  wakeUp();
}

function pointAt(el) {
  const r = el.getBoundingClientRect(); const s = size();
  const dx = Math.max(r.left, Math.min(to.x + s / 2, r.right)) - (to.x + s / 2); const dy = Math.max(r.top, Math.min(to.y + s / 2, r.bottom)) - (to.y + s / 2);
  pose(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy < 0 ? "up" : "down");
}
const buzz = (x) => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(x); };
const pose = (p) => { box.dataset.pose = p; };

function wakeUp() {
  if (calm()) { at.x = to.x; at.y = to.y; place(); return; }
  if (!moving) { moving = true; last = performance.now(); requestAnimationFrame(step); }
}
let last = 0;
function step(now) {
  const dt = Math.min(0.033, (now - last) / 1000) || 0.016; last = now;
  if (grabbed) { at.x = grabbed.x; at.y = grabbed.y; }
  else if (flung > now) {
    const b = { l: 0, r: innerWidth - size(), t: 0, b: innerHeight - size() };
    at.vy += 900 * dt; at.vx *= 0.995; at.x += at.vx * dt; at.y += at.vy * dt;
    const hit = () => { play.coin(1); buzz(10); };
    if (at.x < b.l) { at.x = b.l; at.vx = Math.abs(at.vx) * 0.78; hit(); } if (at.x > b.r) { at.x = b.r; at.vx = -Math.abs(at.vx) * 0.78; hit(); }
    if (at.y < b.t) { at.y = b.t; at.vy = Math.abs(at.vy) * 0.7; hit(); } if (at.y > b.b) { at.y = b.b; at.vy = -Math.abs(at.vy) * 0.72; if (Math.abs(at.vy) > 90) hit(); }
  } else {
    if (flung) { flung = 0; side = at.x + size() / 2 < innerWidth / 2 ? "left" : "right"; home(); }
    const k = 62; const c = 11.5; // A soft spring: quick to set off, a little overshoot on arrival.
    at.vx += ((to.x - at.x) * k - at.vx * c) * dt; at.vy += ((to.y - at.y) * k - at.vy * c) * dt;
    at.x += at.vx * dt; at.y += at.vy * dt;
  }
  place();
  const still = !grabbed && !flung && Math.abs(at.vx) + Math.abs(at.vy) < 4 && Math.abs(to.x - at.x) + Math.abs(to.y - at.y) < 0.6;
  if (still) { at.vx = at.vy = 0; moving = false; if (target?.isConnected) pointAt(target); return; }
  requestAnimationFrame(step);
}
function place() {
  box.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) rotate(${Math.max(-28, Math.min(28, at.vx * 0.028)).toFixed(1)}deg)`;
  if (bubble) seat();
}

/* ---------- talking ---------- */

const phone = () => innerWidth <= 820;
function seat() {
  const s = size(); const w = bubble.offsetWidth; const ht = bubble.offsetHeight;
  if (asking && phone()) {
    // Up at the top, clear of the keyboard, with him hanging underneath.
    bubble.style.transform = "translate(12px, 66px)";
    bubble.style.setProperty("--tail", `${Math.min(w - 30, Math.max(30, at.x + s / 2 - 12)).toFixed(0)}px`);
    bubble.classList.remove("is-below");
    return;
  }
  const x = Math.min(innerWidth - w - 10, Math.max(10, at.x + s / 2 - w / 2));
  const above = at.y - ht - 14 > 60;
  const y = above ? at.y - ht - 12 : Math.min(innerHeight - ht - 10, at.y + s + 12);
  bubble.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  bubble.style.setProperty("--tail", `${Math.min(w - 26, Math.max(26, at.x + s / 2 - x)).toFixed(0)}px`);
  bubble.classList.toggle("is-below", !above);
}

function hush() {
  clearTimeout(next);
  if (asking) { asking.ears?.abort(); asking = null; }
  const b = bubble; bubble = null;
  if (b) { b.classList.add("is-gone"); setTimeout(() => b.remove(), 220); }
  box?.classList.remove("is-talking", "is-loud", "is-asleep");
}

export function say({ text, loud = false, mood = "", act, buttons, stay = 0 }) {
  if (!box || mem.mode === "off") return;
  hush();
  loud = loud && mem.mode === "loud";
  spoke = Date.now();
  box.dataset.mood = mood || (loud ? "shout" : "");
  box.classList.toggle("is-loud", loud);
  box.classList.add("is-talking");
  const talk = Math.min(2600, 500 + text.length * 34);
  setTimeout(() => box.classList.remove("is-talking"), talk);
  if (loud) buzz([14, 30, 14]);
  play.chillar(text, loud);
  const go = (fn) => () => { hush(); mem.shushed = 0; remember(); fn(); };
  const row = buttons || (act ? [[act.label, () => show(act)]] : null);
  bubble = h("div", { class: `yell ${loud ? "yell--loud" : ""}`, role: "status" }, h("p", {}, text),
    row && h("div", { class: "yell-row" }, row.map(([label, fn], i) => h("button", { type: "button", class: `btn btn--small ${i ? "" : "btn--main"}`, onclick: go(fn) }, label))),
    h("button", { type: "button", class: "x yell-x", "aria-label": "Close", onclick: () => { hush(); shushed(); } }, "×"));
  document.body.append(bubble);
  seat();
  if (!stay) next = setTimeout(() => { hush(); box.dataset.mood = ""; if (target && tour < 0) home(); }, Math.max(4200, talk + 3000 + (row ? 3500 : 0)));
}

// Closed three times running without being any use: take the hint.
function shushed() {
  if (tour >= 0) { tour = -1; home(); return; }
  mem.shushed += 1;
  if (mem.shushed >= 3 && mem.mode === "loud") { mem.mode = "quiet"; mem.shushed = 0; setTimeout(() => say({ text: "Okay, okay. I’ll keep it down. Tap me if you need me.", mood: "sad" }), 350); }
  remember();
}

/* ---------- being asked ---------- */

const Ears = !inApp && (window.SpeechRecognition || window.webkitSpeechRecognition);

export function openAsk(first) {
  if (mem.mode === "off") return;
  hush();
  tour = -1;
  box.classList.remove("is-asleep");
  const me = { ears: null };
  const line = h("p", { role: "status" });
  const row = h("div", { class: "yell-row" });
  const input = h("input", { type: "text", "aria-label": "Ask Chillar, or tell him what you spent", placeholder: "Ask, or “chai 20”", autocomplete: "off", autocapitalize: "off", enterkeyhint: "send", maxlength: 120 });
  const chips = h("div", { class: "chips" });
  const mic = Ears && h("button", { type: "button", class: "mic", "aria-label": "Speak to Chillar", onclick: () => (me.ears ? me.ears.stop() : listen()) });
  if (mic) mic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';
  const form = h("form", { class: "ask-form", onsubmit: (e) => { e.preventDefault(); const v = input.value; input.value = ""; answer(v); } }, input, mic, h("button", { type: "submit", class: "btn btn--small btn--main" }, "Ask"));
  const place2 = () => { if (asking !== me) return; if (phone()) { const b = bounds(); to.x = b.r; to.y = Math.min(b.b, 66 + bubble.offsetHeight + 12); target = null; pose(""); wakeUp(); } seat(); };

  function speak(r, buttons) {
    if (asking !== me) return;
    const loud = Boolean(r.loud) && mem.mode === "loud";
    line.textContent = r.text;
    box.dataset.mood = r.mood || (loud ? "shout" : "");
    box.classList.toggle("is-loud", loud);
    bubble.classList.toggle("yell--loud", loud);
    box.classList.add("is-talking");
    clearTimeout(me.shut);
    me.shut = setTimeout(() => box.classList.remove("is-talking", "is-loud"), Math.min(2600, 500 + r.text.length * 30));
    play.chillar(r.text, loud);
    row.replaceChildren(...(buttons || []).map(([label, fn], i) => h("button", { type: "button", class: `btn btn--small ${i ? "" : "btn--main"}`, onclick: fn }, label)));
    chips.replaceChildren(...suggestions(store.state, dayKey()).slice(0, r.lost ? 4 : 3).map((t) => h("button", { type: "button", class: "chip", onclick: () => answer(t) }, t)));
    place2();
  }
  const follow = (act) => (act ? [[act.label, () => { hush(); if (act.settings) app.settings(); else if (act.ray) app.ray(act.ray); else if (act.goal) app.goal(act.goal); else show(act); }]] : null);

  function put(items) {
    const before = store.state.entries.length;
    const okay = items.map((x) => app.log(x)).some(Boolean);
    if (!okay) { speak({ text: "Hmm. Say it like “chai 20”." }); return; }
    if (document.querySelector("dialog[open]")) { hush(); return; } // A split opens its own card.
    const fresh = store.state.entries.slice(before);
    if (!fresh.length) return;
    const e = fresh[0];
    const said = fresh.length === 1 && react(e, store.state, dayKey());
    const got = fresh.length > 1 ? `Got all ${fresh.length}. ${fresh.map((x) => `${x.name} ${rupees(x.amount)}`).join(", ")}.` : e.kind === "income" ? `${rupees(e.amount)} IN! ${e.name}.` : `Got it. ${e.name}, ${rupees(e.amount)}.`;
    speak({ text: `${said ? said.text : got} ${leftLine(store.state, dayKey())}`.trim(), mood: said?.mood || "happy", loud: said?.loud });
  }

  function answer(text) {
    const r = ask(text, store.state, clock());
    const job = r.do;
    if (r.maybe) { speak(r, [[r.maybe.yes || "We spent it", () => put([r.maybe.log])], ...(r.maybe.price ? [["Just thinking", () => answer(`can I afford ${r.maybe.price}?`)]] : []), [r.maybe.price ? "Neither" : "No", () => speak({ text: "Okay. I’ve saved nothing." })]]); return; }
    if (!job) { speak(r, follow(r.act)); return; }
    if (job.type === "away") { sendAway(); return; }
    if (job.type === "quiet") { hush(); setChillar("quiet"); return; }
    if (job.type === "tip") { const t = pickTip(true); speak(t || { text: "Nothing urgent. Enjoy it while it lasts." }, t && follow(t.act)); return; }
    if (job.type === "log") { put(job.items); return; }
    if (job.type === "undo") app.undo(job.id);
    if (job.type === "edit") app.edit(job.id, job.amount);
    if (job.type === "goal") {
      speak(r, [["Do it", () => { app.save(job.id, job.amount); const g = store.state.goals.find((x) => x.id === job.id); speak({ text: `${rupees(job.amount)} in! ${g.name} is ${Math.min(100, Math.floor((saved(g) / g.target) * 100))}% there.`, mood: "happy", loud: true }); }], ["Not now", () => speak({ text: "Fine. It’ll wait. I won’t forget." })]]);
      return;
    }
    speak({ ...r, text: `${r.text} ${leftLine(store.state, dayKey())}`.trim() });
  }

  function listen() {
    if (!mem.ears) {
      speak({ text: "I can listen! Your browser turns your voice into text, and may use Google or Apple to do it. Okay?" }, [["Okay, listen", () => { mem.ears = true; remember(); listen(); }], ["I’ll type", () => { speak({ text: "Typing it is." }); input.focus(); }]]);
      return;
    }
    const ears = new Ears();
    ears.lang = "en-IN"; ears.interimResults = true; ears.maxAlternatives = 1;
    let heard = ""; let done = false;
    ears.onresult = (e) => { heard = [...e.results].map((x) => x[0].transcript).join(" ").trim(); input.value = heard; if (e.results[e.results.length - 1].isFinal && !done) { done = true; input.value = ""; me.ears = null; answer(heard); } };
    ears.onerror = (e) => { if (e.error === "aborted" || asking !== me) return; done = true; speak({ text: /not-allowed|service-not-allowed/.test(e.error) ? "I can’t hear you! Allow the microphone for this page, or just type." : e.error === "no-speech" ? "Nothing. Not a peep. Try again?" : "My ears aren’t working in this browser. Type it?", mood: "sad" }); };
    ears.onend = () => { mic.classList.remove("is-on"); if (me.ears === ears) me.ears = null; if (asking === me) { box.dataset.pose = ""; if (!done && heard) { input.value = ""; answer(heard); } } };
    me.ears = ears;
    mic.classList.add("is-on");
    line.textContent = "I’m listening…";
    row.replaceChildren();
    box.dataset.mood = "shock"; pose("left");
    try { ears.start(); } catch { me.ears = null; mic.classList.remove("is-on"); }
  }

  bubble = h("div", { class: "yell yell--ask", role: "dialog", "aria-label": "Ask Chillar" }, line, row, form, chips, h("button", { type: "button", class: "quiet yell-hide", onclick: () => { sendAway(); knob?.focus({ preventScroll: true }); } }, "Hide Chillar"), h("button", { type: "button", class: "x yell-x", "aria-label": "Close", onclick: () => { hush(); home(); } }, "×"));
  document.body.append(bubble);
  asking = me;
  spoke = Date.now();
  const t = first || pickTip(true);
  if (t && !first) { mem.seen[t.id] = dayKey(); }
  mem.shushed = 0; remember();
  speak(t || { text: "Ask me anything about your money." }, t && follow(t.act));
  if (matchMedia("(pointer: fine)").matches) input.focus({ preventScroll: true });
  setTimeout(place2, 60);
}

// Take someone to the thing, and point at it.
function show(act, after) {
  busy = true;
  const wait = view === act.view ? 60 : 950;
  if (view !== act.view) location.hash = act.view;
  setTimeout(() => {
    const el = document.querySelector(act.find);
    busy = false;
    if (!el || !el.getClientRects().length) { home(); after?.(null); return; }
    const r = el.getBoundingClientRect();
    if (r.top < 90 || r.bottom > innerHeight - 170) el.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "center" });
    setTimeout(() => {
      beside(el);
      el.classList.remove("is-pointed"); void el.offsetWidth; el.classList.add("is-pointed");
      setTimeout(() => el.classList.remove("is-pointed"), 3200);
      play.fly(true);
      if (act.focus) setTimeout(() => el.focus({ preventScroll: true }), 500);
      if (after) after(el); else if (!act.focus) next = setTimeout(home, 4200);
    }, calm() ? 0 : 420);
  }, wait);
}

/* ---------- the tour ---------- */

function guide(n) {
  tour = n;
  if (n >= TOUR.length) { tour = -1; home(); setTimeout(() => say({ text: "That’s it! Stuck? TAP ME and ask. Like “can I afford 500?”", loud: true, mood: "happy" }), 700); play.win(); world.rain(40); return; }
  const stop = TOUR[n];
  show(stop, () => setTimeout(() => { if (tour === n) say({ text: stop.text, stay: 1, buttons: [[n === TOUR.length - 1 ? "Done" : "Next", () => guide(n + 1)], ["Stop", () => { tour = -1; home(); }]] }); }, 520));
}
export const startTour = () => { if (mem.mode === "off") { mem.mode = mem.last || "loud"; remember(); popOut(); paint(); } guide(0); };

/* ---------- deciding when to speak ---------- */

function pickTip(any) {
  const list = tips(store.state, view, clock());
  const day = dayKey();
  const fresh = list.filter((t) => mem.seen[t.id] !== day);
  return fresh[0] || (any ? list[Math.floor(Math.random() * Math.min(4, list.length))] : null);
}
function speakUp() {
  if (away() || busy || bubble || grabbed || tour >= 0) return;
  if ((mem.mode !== "loud" || document.activeElement?.matches?.("input, select, textarea"))) return;
  const t = pickTip(false);
  if (!t) return;
  mem.seen[t.id] = dayKey(); remember();
  say(t);
}

function arrive(name) {
  view = name;
  if (knob) knob.hidden = !HOMES.includes(name);
  const here = HOMES.includes(name) && mem.mode !== "off";
  if (!here) { hush(); box.hidden = true; return; }
  if (box.hidden) { box.hidden = false; const b = bounds(); at.x = side === "right" ? innerWidth + 40 : -160; at.y = b.t + 60; at.vx = at.vy = 0; }
  if (!busy && tour < 0) { hush(); home(); }
}

let plans;
export function visit(name) {
  if (!box) return;
  arrive(name);
  clearTimeout(plans);
  if (box.hidden || busy || tour >= 0) return;
  plans = setTimeout(() => {
    if (away()) { visit(view); return; }
    if (!mem.met) { mem.met = true; mem.taught = true; remember(); say({ text: `OYE${store.state.profile?.name ? ` ${store.state.profile.name.toUpperCase()}` : ""}! I’m Chillar. Ray thinks. I YELL.`, loud: true, stay: 1, buttons: [["Show me around", () => guide(0)], ["Later", home]] }); return; }
    if (!mem.taught) { mem.taught = true; remember(); say({ text: "NEW! You can ASK me things now. “Can I afford 500?” Anything!", loud: true, mood: "happy", buttons: [["Ask him", () => openAsk({ text: "Go on then. Ask me anything about your money.", mood: "happy" })], ["Later", home]] }); return; }
    // Not on every page change: he waits his turn unless something is urgent.
    const t = pickTip(false);
    if (t && (t.loud || Date.now() - spoke > 45000)) speakUp();
  }, mem.met ? 2200 : 1600);
}

const chime = (r) => { if (r && box && !box.hidden && mem.mode === "loud" && tour < 0 && !asking) setTimeout(() => { if (!away() && !asking) say(r); }, 650); };
export const onLogged = (e) => chime(react(e, store.state, dayKey()));
export const onAnswer = (v) => { if (box && !box.hidden) setTimeout(() => chime(onVerdict(v)), 1300); };

/* ---------- being alive ---------- */

function blink() {
  if (calm()) return;
  setTimeout(() => {
    box.classList.add("is-blinking");
    setTimeout(() => box.classList.remove("is-blinking"), 130);
    if (Math.random() < 0.25) setTimeout(() => { box.classList.add("is-blinking"); setTimeout(() => box.classList.remove("is-blinking"), 110); }, 240);
    blink();
  }, 1500 + Math.random() * 3200);
}

// Left alone for a while he does a trick, then nods off.
function rest() {
  clearTimeout(drowsy);
  if (box.classList.contains("is-asleep")) { box.classList.remove("is-asleep"); }
  drowsy = setTimeout(() => {
    if (away() || bubble || moving) { rest(); return; }
    box.classList.add("is-looping"); setTimeout(() => box.classList.remove("is-looping"), 1000);
    drowsy = setTimeout(() => { if (!away() && !bubble) box.classList.add("is-asleep"); }, 26000);
  }, 22000);
}

export function startChillar(first, jobs = {}) {
  app = jobs;
  box = h("button", { type: "button", class: "chillar", "aria-label": "Chillar. Tap to ask him anything or log a spend", hidden: true }, h("span", { class: "c-float" }, draw(), h("i", { class: "c-zzz", "aria-hidden": "true" }, "z")));
  document.body.append(box);
  let start = null; let trail = [];
  box.addEventListener("pointerdown", (e) => { start = { x: e.clientX, y: e.clientY, ox: e.clientX - at.x, oy: e.clientY - at.y, t: performance.now() }; box.setPointerCapture(e.pointerId); });
  box.addEventListener("pointermove", (e) => {
    if (!start) return;
    if (!grabbed && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 9) { hush(); tour = -1; target = null; pose("up"); box.dataset.mood = "shock"; grabbed = {}; play.chillar("eee", true); }
    if (grabbed) {
      const t = e.timeStamp;
      trail.push({ x: e.clientX, y: e.clientY, t });
      while (trail.length > 2 && t - trail[0].t > 170) trail.shift();
      const a = trail[0]; const ms = Math.max(8, t - a.t);
      at.vx = ((e.clientX - a.x) / ms) * 1000; at.vy = ((e.clientY - a.y) / ms) * 1000;
      grabbed = { x: e.clientX - start.ox, y: e.clientY - start.oy };
      wakeUp();
    }
  });
  const drop = (e) => {
    if (!start) return;
    const held = grabbed; start = null; grabbed = null;
    if (!held) return;
    if (!trail.length || e.timeStamp - trail.at(-1).t > 220) at.vx = at.vy = 0; // Held still, then let go.
    trail = [];
    box.dataset.mood = "";
    const speed = Math.hypot(at.vx, at.vy);
    if (speed > 480 && !calm()) { const cap = Math.min(1, 2600 / speed); at.vx *= cap; at.vy *= cap; flung = performance.now() + 2100; pose("up"); say({ text: "WHEEEEEEE!", loud: true, mood: "happy" }); } else { side = at.x + size() / 2 < innerWidth / 2 ? "left" : "right"; home(); }
    dragged = performance.now();
    wakeUp();
  };
  let dragged = -1e9;
  box.addEventListener("pointerup", drop); box.addEventListener("pointercancel", drop);
  box.addEventListener("click", () => {
    if (performance.now() - dragged < 250) return;
    if (tour >= 0) return;
    if (asking) { hush(); home(); return; }
    openAsk(Math.random() < 0.12 && mem.poked !== dayKey() ? (mem.poked = dayKey(), { text: POKED[Math.floor(Math.random() * POKED.length)], mood: "happy" }) : null);
  });
  addEventListener("resize", () => { if (!box.hidden && !target && !asking) home(); });
  let scrolling;
  addEventListener("keydown", (e) => { if (e.key === "Escape" && asking) { hush(); home(); box.focus({ preventScroll: true }); } });
  addEventListener("scroll", () => { if (box.hidden || tour >= 0 || asking) return; if (target) { target = null; } clearTimeout(scrolling); scrolling = setTimeout(() => { if (!target && !bubble) home(); }, 500); }, { passive: true });
  document.addEventListener("focusin", (e) => { if (e.target.matches("main input, main select") && !box.hidden && tour < 0 && innerWidth <= 820 && !target) tuck(); });
  document.addEventListener("focusout", (e) => { if (e.target.matches("main input, main select") && !box.hidden && tour < 0) setTimeout(() => { if (!document.activeElement?.matches?.("main input, main select") && !target) home(); }, 250); });
  addEventListener("pointermove", (e) => {
    if (box.hidden) return;
    const s = size(); const dx = e.clientX - (at.x + s / 2); const dy = e.clientY - (at.y + s / 2); const d = Math.hypot(dx, dy) || 1; const p = Math.min(1, d / 140);
    box.style.setProperty("--px", `${((dx / d) * 5 * p).toFixed(1)}px`); box.style.setProperty("--py", `${((dy / d) * 5.5 * p).toFixed(1)}px`);
  }, { passive: true });
  for (const ev of ["pointerdown", "keydown", "scroll"]) addEventListener(ev, rest, { passive: true });
  setInterval(() => { if (!box.hidden && !document.hidden && Date.now() - spoke > 100000) speakUp(); }, 20000);
  blink(); rest();
  visit(first);
}
