// The month as a story you tap through, ending with Ray's opinion.
import { $, calm, countTo, h, lit } from "./dom.js";
import { roast } from "./extras.js";
import { rupees } from "./money.js";
import { drawRay } from "./ray.js";
import { play } from "./sound.js";
import { btn, cap, ground, main, place, plural } from "./ui.js";
import { world } from "./world.js";

const LONG = 4600;

export function playMonth(w, { name, rayName, title, onshare }) {
  const back = place();
  const said = roast(w);
  const slides = [
    { sky: "marigold", big: name ? `${name}, this was\nyour month.` : "This was\nyour month.", small: title, on: () => play.boom(0.35) },
    { sky: "aqua", number: w.total, tail: "went out.", small: `Across ${plural(w.count, "spend")}. The biggest was ${w.biggest.name.toLowerCase()}, at ${rupees(w.biggest.amount)}.`, on: () => { play.away(); world.rain(34); } },
    { sky: "pink", big: `${Math.round(w.top.share * 100)}% of it\nwas ${w.top.name.toLowerCase()}.`, small: `${rupees(w.top.amount)}, if you were wondering.` },
    w.often && { sky: "lavender", big: `${cap(w.often.name)}.\n${w.often.times} times.`, small: `That’s ${rupees(w.often.amount)} of ${w.often.name.toLowerCase()}.`, on: () => { for (let i = 0; i < Math.min(8, w.often.times); i += 1) setTimeout(() => play.coin(1), i * 110); } },
    (w.quiet > 0 || w.kept > 0) && { sky: "aqua", big: w.kept ? `You said no\nto ${rupees(w.kept)}.` : `${plural(w.quiet, "day")}\nof nothing.`, small: w.kept && w.quiet ? `And spent nothing at all on ${plural(w.quiet, "day")}.` : w.kept ? "That’s still yours." : "Not one rupee. Respect.", on: () => play.win() },
    { sky: "ink", big: `${rayName} has\nsomething to say.`, ray: true, on: () => play.rise(1400), long: 2600 },
    { sky: "ink", big: said, ray: "talk", on: () => { play.boom(0.35); play.ray(said); }, long: 1e9, last: true },
  ].filter(Boolean);

  const root = document.documentElement;
  const bars = h("div", { class: "tale-bars", "aria-hidden": "true" }, slides.map(() => h("i", {}, h("b", {}))));
  const body = h("div", { class: "tale-body", "aria-live": "polite" });
  let at = -1; let timer;
  const close = () => {
    clearTimeout(timer);
    removeEventListener("keydown", keys);
    root.classList.remove("in-sky");
    $(".bar").inert = false; $("#main").inert = false;
    box.remove();
    ground(back, null, { how: "fade" });
  };
  const go = (n) => {
    if (n < 0) n = 0;
    if (n >= slides.length) return;
    clearTimeout(timer);
    at = n;
    const s = slides[n];
    box.dataset.sky = s.sky;
    ground(s.sky, null, { at: { x: innerWidth / 2, y: innerHeight * 0.62 } });
    [...bars.children].forEach((b, i) => { b.className = i < n ? "is-done" : i === n ? "is-now" : ""; b.style.setProperty("--long", `${s.long || LONG}ms`); });
    const num = s.number && h("span", { style: "font-variant-numeric:tabular-nums" }, rupees(0));
    body.replaceChildren(...[h("h2", { class: s.last ? "tale-roast" : "" }, num ? [num, h("br"), s.tail] : lit(s.big, 120, 80)), s.small && h("p", {}, s.small),
      s.ray && h("div", { class: `tale-ray ${s.ray === "talk" ? "is-talking" : ""}` }, drawRay()),
      s.last && h("div", { class: "row" }, main("Share it", (e) => { e.stopPropagation(); onshare(e.currentTarget, said); }), btn("Play again", (e) => { e.stopPropagation(); go(0); }), btn("Done", (e) => { e.stopPropagation(); close(); }))].filter(Boolean));
    if (num) { countTo(num, 0, rupees); countTo(num, s.number, rupees); }
    s.on?.();
    if (!s.last && !calm()) timer = setTimeout(() => go(at + 1), s.long || LONG);
  };
  const keys = (e) => { if (e.key === "Escape") close(); if (e.key === "ArrowRight") go(at + 1); if (e.key === "ArrowLeft") go(at - 1); };
  const box = h("section", { class: "tale", role: "dialog", "aria-modal": "true", "aria-label": "Your month, as a story", tabindex: -1, onclick: (e) => { if (e.target.closest("button")) return; if (e.clientX < innerWidth * 0.3) go(at - 1); else go(at + 1); } }, bars,
    h("button", { type: "button", class: "x tale-x", "aria-label": "Close", onclick: close }, "×"), body);
  document.body.append(box);
  root.classList.add("in-sky");
  $(".bar").inert = true; $("#main").inert = true;
  addEventListener("keydown", keys);
  box.focus({ preventScroll: true });
  go(0);
}
