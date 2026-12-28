// Ray, the prism, holding an amount of money as a fan of notes.
import { h, calm } from "./dom.js";
import { play } from "./sound.js";
import { world } from "./world.js";
import { breakInto } from "./money.js";
import { drawRay } from "./ray.js";

// Real rupee notes get longer as they get bigger. These are their lengths in mm.
export const NOTE_LOOK = {
  500: { len: 150, color: "#A9C3A4", deep: "#5E8662" },
  200: { len: 146, color: "#FFC04D", deep: "#D98800" },
  100: { len: 142, color: "#BCAEEB", deep: "#7F69CC" },
  50: { len: 135, color: "#62CFE0", deep: "#168CA3" },
  20: { len: 129, color: "#D3DA55", deep: "#8D9718" },
  10: { len: 123, color: "#D79C72", deep: "#A2602F" },
};
const MOST = 16;

// The looping engraving printed on banknotes, drawn once and reused.
export function rosettePath() {
  const ring = (r, wobble, petals, turn) => {
    let d = "";
    for (let i = 0; i <= 180; i += 1) {
      const t = (i / 180) * Math.PI * 2;
      const rr = r + wobble * Math.cos(petals * t + turn);
      d += `${i ? "L" : "M"}${(50 + rr * Math.cos(t)).toFixed(1)} ${(50 + rr * Math.sin(t)).toFixed(1)}`;
    }
    return `${d}Z`;
  };
  return [0, 1, 2, 3].map((k) => ring(34, 12, 9, (k * Math.PI) / 2)).concat([0, 1, 2].map((k) => ring(16, 6, 6, (k * Math.PI * 2) / 3))).join("");
}

const rosette = () => h("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" },
  h("symbol", { id: "rosette", viewBox: "0 0 100 100" }, h("path", { d: rosettePath(), fill: "none", stroke: "currentColor", "stroke-width": ".9" })));

export function printRosette() {
  if (!document.getElementById("rosette")) document.body.append(rosette());
}

export const engraving = () => h("svg", { class: "engraving", viewBox: "0 0 100 100", "aria-hidden": "true" }, h("use", { href: "#rosette" }));

const fans = new Set();

// Notes lean with the pointer, or with the phone where it lets us feel it, and their foil catches the light.
const want = { x: 0, y: 0 };
const lean = { x: 0, y: 0 };
let leaning = false;
function follow() {
  lean.x += (want.x - lean.x) * 0.09; lean.y += (want.y - lean.y) * 0.09;
  for (const f of fans) {
    if (!f.root.isConnected) { fans.delete(f); continue; }
    if (!f.root.offsetWidth) continue;
    f.box.style.setProperty("--rx", `${(-lean.y * 13).toFixed(2)}deg`);
    f.box.style.setProperty("--ry", `${(lean.x * 17).toFixed(2)}deg`);
    f.box.style.setProperty("--shine", (lean.x * 0.7 + lean.y * 0.5).toFixed(3));
  }
  world.lean = lean;
  if (Math.abs(want.x - lean.x) + Math.abs(want.y - lean.y) > 0.004) requestAnimationFrame(follow); else leaning = false;
}
const tip = (x, y) => { want.x = Math.max(-1, Math.min(1, x)); want.y = Math.max(-1, Math.min(1, y)); if (!leaning && !document.hidden) { leaning = true; requestAnimationFrame(follow); } };
if (!calm()) {
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") tip((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); }, { passive: true });
  if ("DeviceOrientationEvent" in window && !DeviceOrientationEvent.requestPermission && matchMedia("(pointer: coarse)").matches) {
    addEventListener("deviceorientation", (e) => { if (e.gamma != null) tip(e.gamma / 28, (e.beta - 42) / 32); }, { passive: true });
  }
}

const QUIPS = ["That tickles.", "Hands off the merchandise.", "I’m three sides of trouble.", "Go on, tempt me.", "Chai counts too, you know.", "I bend light. And budgets.", "Payday is my cardio.", "Do that again. I dare you.", "Best view in the sky, this.", "Your notes are safe with me."];

export class Fan {
  constructor(root) {
    this.root = root;
    this.notes = [];
    this.amount = null;
    this.ray = drawRay();
    this.coins = h("div", { class: "coins" });
    root.classList.add("fan");
    root.setAttribute("aria-hidden", "true");
    this.box = h("div", { class: "fan-tilt" }, this.ray, this.coins);
    root.append(this.box);
    this.blink();
    this.watch();
    this.ray.addEventListener("click", () => this.poke());
    fans.add(this);
  }

  // exit: "fold" slips notes back into Ray, "fly" sends them away for good.
  set(amount, { exit = "fold", pose = "open" } = {}) {
    this.amount = amount;
    const all = breakInto(Math.max(0, amount));
    let want = all.filter((v) => v >= 10);
    if (want.length > MOST) want = want.slice(want.length - MOST);
    const spare = [...this.notes];
    const next = want.map((v) => {
      const i = spare.findIndex((n) => n.v === v);
      return i >= 0 ? spare.splice(i, 1)[0] : this.make(v);
    });
    spare.forEach((n, i) => this.leave(n, exit, i));
    this.notes = next;
    if (this.root.offsetWidth && !this.quiet) {
      const fresh = next.filter((n) => n.fresh).length;
      if (spare.length && exit === "fly") play.away(); else if (fresh || spare.length) play.notes(fresh || Math.min(3, spare.length));
    }
    // Newly made notes need one frame at the starting position before they open out.
    if (next.some((n) => n.fresh)) void this.root.offsetWidth;
    this.pose(pose);
    this.setCoins(pose === "shut" ? [] : all.filter((v) => v < 10));
  }

  pose(pose) {
    const n = this.notes.length;
    const reach = pose === "open" ? Math.min(136, 17 * (n - 1)) : pose === "narrow" ? Math.min(34, 5 * (n - 1)) : 0;
    this.notes.forEach((note, i) => {
      const a = n > 1 ? -reach / 2 + (reach * i) / (n - 1) : 0;
      note.el.style.zIndex = i + 1;
      note.el.style.setProperty("--z", i);
      note.el.style.transitionDelay = `${i * 16}ms`;
      note.el.style.setProperty("--a", `${a.toFixed(2)}deg`);
      note.el.style.setProperty("--s", pose === "shut" ? 0.12 : 1);
      note.el.style.opacity = pose === "shut" ? 0 : 1;
      note.fresh = false;
    });
  }

  // Put everything in its final place at once, with no unfolding.
  settle() {
    const all = this.notes.map((n) => n.el);
    all.forEach((el) => { el.style.transition = "none"; });
    void this.root.offsetWidth;
    requestAnimationFrame(() => all.forEach((el) => { el.style.transition = ""; }));
  }

  make(v) {
    const look = NOTE_LOOK[v];
    const el = h("div", { class: "note", vars: { "--len": look.len, "--note": look.color, "--deep": look.deep, "--a": "0deg", "--s": 0.12 } },
      h("span", { class: "note-num" }, String(v)), engraving(), h("span", { class: "note-num note-num--foot" }, String(v)));
    el.style.opacity = 0;
    this.box.insertBefore(el, this.ray);
    return { v, el, fresh: true };
  }

  leave({ el }, exit, i) {
    el.style.transitionDelay = `${i * 40}ms`;
    if (exit === "fly") {
      el.classList.add("is-flying");
      el.style.setProperty("--y", -1);
    } else {
      el.style.setProperty("--a", "0deg");
      el.style.setProperty("--s", 0.12);
    }
    el.style.opacity = 0;
    setTimeout(() => el.remove(), calm() ? 0 : 900 + i * 40);
  }

  setCoins(values) {
    const now = [...this.coins.children].map((c) => Number(c.dataset.v)).join();
    if (now === values.join()) return;
    if (values.length && this.root.offsetWidth && !this.quiet) play.coin(values.length);
    this.coins.replaceChildren(...values.map((v, i) => h("span", { class: `coin coin--${v}`, "data-v": v, vars: { "--i": i } }, String(v))));
  }

  mood(name) {
    this.ray.classList.remove("is-buy", "is-wait", "is-skip", "is-hop", "is-rolling");
    if (name) {
      void this.ray.getBoundingClientRect();
      this.ray.classList.add(`is-${name}`);
    }
  }

  // Everyone pokes him eventually.
  poke() {
    this.pokes = (this.pokes || 0) + 1;
    clearTimeout(this.calmer);
    this.calmer = setTimeout(() => { this.pokes = 0; }, 2500);
    navigator.vibrate?.(8);
    if (this.pokes >= 5) {
      this.pokes = 0;
      this.ray.classList.remove("is-rolling"); void this.ray.getBoundingClientRect(); this.ray.classList.add("is-rolling");
      this.say("Wheeeee!");
      play.win();
      world.rain(60);
      return;
    }
    this.hop();
    let line; do line = QUIPS[Math.floor(Math.random() * QUIPS.length)]; while (line === this.lastLine);
    this.lastLine = line;
    this.say(line);
  }

  say(text) {
    this.bubble?.remove();
    const b = h("div", { class: "bubble" }, text);
    this.bubble = b;
    this.root.append(b);
    play.ray(text);
    setTimeout(() => { b.classList.add("is-gone"); setTimeout(() => b.remove(), 300); }, 2300);
  }

  // Trembling with the effort of thinking.
  charge(on) {
    this.box.classList.toggle("is-charging", on);
    if (on) this.pose("narrow");
  }

  hop() {
    this.ray.classList.remove("is-hop");
    void this.ray.getBoundingClientRect();
    this.ray.classList.add("is-hop");
  }

  blink() {
    if (calm()) return;
    const again = () => setTimeout(() => {
      this.ray.classList.add("is-blinking");
      setTimeout(() => this.ray.classList.remove("is-blinking"), 140);
      again();
    }, 2400 + Math.random() * 3600);
    again();
  }

  // Ray looks at whatever you are pointing at or typing in.
  watch() {
    if (calm()) return;
    const look = (x, y) => {
      const r = this.ray.getBoundingClientRect();
      if (!r.width) return;
      const dx = x - (r.left + r.width / 2);
      const dy = y - (r.top + r.height * 0.6);
      const d = Math.hypot(dx, dy) || 1;
      const pull = Math.min(1, d / 160);
      this.ray.style.setProperty("--look-x", `${((dx / d) * 6 * pull).toFixed(1)}px`);
      this.ray.style.setProperty("--look-y", `${((dy / d) * 5 * pull).toFixed(1)}px`);
    };
    addEventListener("pointermove", (e) => look(e.clientX, e.clientY), { passive: true });
    addEventListener("focusin", (e) => {
      const r = e.target.getBoundingClientRect?.();
      if (r?.width) look(r.left + r.width / 2, r.top + r.height / 2);
    });
  }
}

export function pocketWords(amount) {
  const all = breakInto(amount);
  const notes = all.filter((v) => v >= 10).length;
  const coins = all.length - notes;
  const say = (n, w) => (n ? `${n.toLocaleString("en-IN")} ${w}${n === 1 ? "" : "s"}` : "");
  return [say(notes, "note"), say(coins, "coin")].filter(Boolean).join(" and ");
}
