// "What if I skipped a few?", worked out from things you really buy.
import { h } from "./dom.js";
import { habits, saveBySkipping, sooner } from "./extras.js";
import { Fan } from "./fan.js";
import * as m from "./money.js";
import { play } from "./sound.js";
import * as store from "./store.js";
import { main, plural } from "./ui.js";
import { world } from "./world.js";

const { rupees } = m;
let picked = 0;
let skip = 0; // 0 means "about half", until they move the slider

export function whatIf(act) {
  const s = store.state;
  const list = habits(s, m.dayKey());
  if (!list.length) return s.entries.length ? h("div", { class: "wrap" }, h("h2", {}, "What if you skipped a few?"), h("p", { style: "margin-top:10px;max-width:40em" }, "Log the same thing three times, like chai or an auto, and Pryzm will show you what cutting back a little would buy you.")) : null;
  picked = Math.min(picked, list.length - 1);
  const goal = s.goals.find((g) => m.saved(g) < g.target);
  const fanBox = h("div", {});
  const fan = new Fan(fanBox);
  const year = h("p", { class: "whatif-year" });
  const when = h("p", { class: "whatif-when" });
  const say = h("span", {});
  const range = h("input", { type: "range", min: 1, step: 1, "aria-label": "How many to skip each week" });
  const doIt = main("", () => {
    const r = saveBySkipping(list[picked].each, skip);
    play.win(); world.rain(40);
    act(`${rupees(r.month)} a month more for ${goal.name}`, (x) => { x.goals.find((g) => g.id === goal.id).monthly += r.month; });
  });
  const paint = (sound = true) => {
    const it = list[picked];
    skip = skip ? Math.min(skip, it.week) : Math.max(1, Math.round(it.week / 2));
    range.max = it.week; range.value = skip;
    const r = saveBySkipping(it.each, skip);
    say.textContent = `Skip ${skip} of your ${it.week} a week, at about ${rupees(it.each)} each`;
    year.textContent = `${rupees(r.year)} a year`;
    const days = goal ? sooner(goal, r.month) : 0;
    when.textContent = goal && days > 0 ? `${goal.name} arrives ${plural(days, "day")} sooner.` : goal ? "" : "Add a goal and see how much closer this brings it.";
    doIt.hidden = !goal; doIt.textContent = goal ? `Put ${rupees(r.month)} a month into ${goal.name}` : "";
    fan.quiet = !sound;
    fan.set(r.year);
    if (sound) play.type(skip);
  };
  range.addEventListener("input", () => { skip = Number(range.value); paint(); });
  const chips = list.map((it, i) => h("button", { type: "button", class: "chip", "aria-pressed": String(i === picked), onclick: (e) => { picked = i; skip = 0; chips.forEach((c) => c.setAttribute("aria-pressed", String(c === e.currentTarget))); paint(); } }, it.name));
  const el = h("div", { class: "wrap whatif" }, h("div", {}, h("h2", {}, "What if you skipped a few?"), h("div", { class: "chips", role: "group", "aria-label": "Your habits" }, chips), h("label", { class: "slide", style: "margin-top:22px" }, say, range), year, when, h("div", { class: "row" }, doIt)), fanBox);
  requestAnimationFrame(() => paint(false));
  return el;
}
