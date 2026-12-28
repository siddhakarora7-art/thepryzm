// Ray, the prism, holding an amount of money as a fan of notes.
import { h, calm } from "./dom.js";
import { breakInto } from "./money.js";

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
function rosette() {
  const ring = (r, wobble, petals, turn) => {
    let d = "";
    for (let i = 0; i <= 180; i += 1) {
      const t = (i / 180) * Math.PI * 2;
      const rr = r + wobble * Math.cos(petals * t + turn);
      d += `${i ? "L" : "M"}${(50 + rr * Math.cos(t)).toFixed(1)} ${(50 + rr * Math.sin(t)).toFixed(1)}`;
    }
    return `${d}Z`;
  };
  const d = [0, 1, 2, 3].map((k) => ring(34, 12, 9, (k * Math.PI) / 2)).concat([0, 1, 2].map((k) => ring(16, 6, 6, (k * Math.PI * 2) / 3))).join("");
  return h("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" },
    h("symbol", { id: "rosette", viewBox: "0 0 100 100" }, h("path", { d, fill: "none", stroke: "currentColor", "stroke-width": ".9" })));
}

export function printRosette() {
  if (!document.getElementById("rosette")) document.body.append(rosette());
}

export const engraving = () => h("svg", { class: "engraving", viewBox: "0 0 100 100", "aria-hidden": "true" }, h("use", { href: "#rosette" }));

export function drawRay() {
  const eye = (x) => h("g", { class: "eye", transform: `translate(${x} 66)` },
    h("ellipse", { class: "eye-open", rx: 5.6, ry: 7.4 }),
    h("path", { class: "eye-happy", d: "M-7 3 Q0 -7 7 3" }),
    h("path", { class: "eye-shut", d: "M-7 0 Q0 5 7 0" }));
  return h("svg", { class: "ray", viewBox: "0 0 120 108", "aria-hidden": "true" },
    h("polygon", { class: "ray-body", points: "60,10 112,98 8,98" }),
    h("polygon", { class: "ray-side", points: "60,10 112,98 86,98" }),
    h("polygon", { class: "ray-edge", points: "60,10 112,98 8,98" }),
    h("g", { class: "eyes" }, eye(46), eye(70)));
}

export class Fan {
  constructor(root) {
    this.root = root;
    this.notes = [];
    this.amount = null;
    this.ray = drawRay();
    this.coins = h("div", { class: "coins" });
    root.classList.add("fan");
    root.setAttribute("aria-hidden", "true");
    root.append(this.ray, this.coins);
    this.blink();
    this.watch();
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
      note.el.style.transitionDelay = `${i * 16}ms`;
      note.el.style.setProperty("--a", `${a.toFixed(2)}deg`);
      note.el.style.setProperty("--s", pose === "shut" ? 0.12 : 1);
      note.el.style.opacity = pose === "shut" ? 0 : 1;
      note.fresh = false;
    });
  }

  make(v) {
    const look = NOTE_LOOK[v];
    const el = h("div", { class: "note", vars: { "--len": look.len, "--note": look.color, "--deep": look.deep, "--a": "0deg", "--s": 0.12 } },
      h("span", { class: "note-num" }, String(v)), engraving(), h("span", { class: "note-num note-num--foot" }, String(v)));
    el.style.opacity = 0;
    this.root.insertBefore(el, this.ray);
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
    this.coins.replaceChildren(...values.map((v, i) => h("span", { class: `coin coin--${v}`, "data-v": v, vars: { "--i": i } }, String(v))));
  }

  mood(name) {
    this.ray.classList.remove("is-buy", "is-wait", "is-skip", "is-hop");
    if (name) {
      void this.ray.getBoundingClientRect();
      this.ray.classList.add(`is-${name}`);
    }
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
