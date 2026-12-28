// The first few minutes: Ray introduces himself, learns about you, and collects a note per answer.
import { openAccount } from "./account.js";
import { account, hasCloud } from "./cloud.js";
import { $, calm, countTo, h, kinetic } from "./dom.js";
import { lockedUntil } from "./extras.js";
import { Fan } from "./fan.js";
import { inApp, openOutside, outside } from "./inapp.js";
import * as m from "./money.js";
import { COLORS, WEAR, drawRay, dressRay } from "./ray.js";
import { FILM_NOTES, askInTheSky, leaveSky, markSeen } from "./opening.js";
import { play } from "./sound.js";
import * as store from "./store.js";
import { billRows, blank, btn, cap, dateWords, dayPicker, digits, ground, main, money, plural, quiet, wrong } from "./ui.js";
import { middleOf, world } from "./world.js";

const KEEP = "pryzm.setup"; // Answers so far, in case the phone drops the tab while someone checks their bank app.
const NOTES = [10, 20, 50, 100, 200, 500, 500, 500];
let fan;
let draft;
let steps;
let at;
let finish;
let editing;
let justLanded = false;

const today = () => m.dayKey();
const you = () => draft.name;
const hold = () => { try { sessionStorage.setItem(KEEP, JSON.stringify({ draft, step: steps[at] })); } catch { /* private window */ } };
const drop = () => { try { sessionStorage.removeItem(KEEP); } catch { /* private window */ } };

export function startHello({ edit = false, onDone }) {
  const s = store.state;
  finish = onDone;
  editing = edit;
  const p = s.profile;
  draft = {
    name: p?.name || s.hint.name || "", life: p?.life || null, weak: [...(p?.weak || [])],
    ray: { name: p?.ray.name || s.hint.ray || "Ray", color: p?.ray.color || "white", wear: p?.ray.wear || "none" },
    income: s.hint.income || "", payday: 1, now: "", bills: [], goal: { name: "", target: "", have: "", monthly: "" },
  };
  // Only ask what Pryzm doesn't already know.
  steps = ["name", "ray", "life", ...(s.plan || edit ? [] : ["money", "bills"]), "weak", ...(s.goals.length || edit ? [] : ["goal"])];
  at = 0;
  if (!edit) {
    try {
      const kept = JSON.parse(sessionStorage.getItem(KEEP));
      if (kept?.draft?.ray && steps.includes(kept.step)) {
        draft = { ...draft, ...kept.draft };
        at = steps.indexOf(kept.step);
      }
    } catch { /* start fresh */ }
  }
  fan ||= new Fan($("#helloFan"));
  dressRay(draft.ray);
  fan.mood();
  markSeen();
  if (at === 0 && !edit) {
    // A first visit starts in the sky; the setup screen waits underneath.
    $("#helloStep").replaceChildren();
    ground("lavender");
    fan.set(0);
    askInTheSky({ name: draft.name, fanRoot: $("#helloFan"), onskip: skipHello,
      onsignin: hasCloud && !account().on ? (input) => openAccount({ onin: (state) => {
        if (state?.profile) { drop(); leaveSky(); finish("back"); return; }
        // A new account with nothing in it yet: carry on, with the name already filled in.
        const first = account().name.split(" ")[0];
        if (first && !input.value) input.value = first;
        $("#skyAccount").replaceChildren(h("p", {}, "You’re signed in. What should Ray call you?"));
      } }) : null,
      onname: (name, flown) => {
      draft.name = name;
      at = 1;
      justLanded = Boolean(flown);
      show();
      if (flown) { fan.set(FILM_NOTES.reduce((a, b) => a + b)); fan.settle(); setTimeout(() => fan.set(pot(at)), 1500); }
    } });
    return;
  }
  show();
}

export function skipHello() {
  drop();
  dressRay(editing ? store.state.profile?.ray : null);
  if (!editing) store.change((s) => { s.profile = { name: draft?.name?.trim() || "", life: null, weak: [], ray: { name: "Ray", color: "white", wear: "none" }, skipped: true }; });
  finish("skipped");
}

const pot = (n) => NOTES.slice(0, n).reduce((a, b) => a + b, 0);
const next = () => {
  document.activeElement?.blur();
  at += 1;
  if (at >= steps.length) { done(); return; }
  fan.hop();
  play.spark(at + 1);
  world.gather(middleOf(fan.ray) || { x: 0, y: 0 }, 40);
  show();
};
const back = () => { at -= 1; show(); };

// On phones the keyboard hides the bottom half, so Ray sits on top when he is the point.
function screen(color, stage, ...kids) {
  $("#helloPlane").dataset.stage = stage;
  if (justLanded) justLanded = false; else ground(color, fan.ray); // The film has already set the scene.
  fan.set(pot(at));
  const inner = h("div", { class: "enter" }, ...kids);
  $("#helloStep").replaceChildren(inner);
  const title = $("h1", inner);
  kinetic(title);
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
  scrollTo(0, 0);
  hold();
}

const foot = (label, { onskip, submit = true } = {}) => h("div", { class: "row" },
  submit ? h("button", { class: "btn btn--main", type: "submit" }, label) : main(label, next),
  onskip && btn("Not now", onskip),
  at > 0 && quiet("Back", back),
  h("span", { class: "count" }, `${at + 1} of ${steps.length}`));

const form = (onsubmit, ...kids) => h("form", { novalidate: true, onsubmit: (e) => { e.preventDefault(); onsubmit(); } }, ...kids);

function show() {
  ({ name: askName, ray: askRay, life: askLife, money: askMoney, bills: askBills, weak: askWeak, goal: askGoal })[steps[at]]();
}

function askName() {
  const input = blank({ label: "Your name", value: draft.name, placeholder: "your name", max: 20, oninput: () => { draft.name = input.value.trim(); hold(); } });
  input.setAttribute("autocapitalize", "words");
  input.setAttribute("autocomplete", "given-name");
  screen("marigold", "full", form(() => {
    if (!draft.name) return wrong(input);
    draft.name = cap(draft.name);
    next();
  },
  h("h1", { class: "huge sentence ask" }, `Hi, I’m ${draft.ray.name}. And you’re `, h("span", { class: "keep" }, input, "?")),
  h("p", { class: "lead" }, editing ? "Change anything you like. It stays in this browser." : "I hold your money as notes, so you can see it go. A minute of setup and I’ll know what you can spend today."),
  foot("That’s me")));
}

function askRay() {
  const title = h("span", {}, draft.ray.name);
  const input = blank({ label: "Name your prism", value: draft.ray.name, placeholder: "Ray", max: 16, oninput: () => { draft.ray.name = input.value.trim() || "Ray"; title.textContent = draft.ray.name; hold(); } });
  const group = (label, key, options) => {
    const box = h("div", { class: "picks", role: "group", "aria-label": label }, Object.entries(options).map(([value, face]) => {
      const need = lockedUntil(key, value, store.state);
      if (need) return h("button", { type: "button", class: "pick is-locked", "aria-label": `${face.label}, locked. Win ${plural(need, "dare")} to unlock it`, onclick: () => { play.sad(); fan.say(`Win ${plural(need, "dare")} first!`); } }, face.show, h("small", {}, need === 1 ? "1 win" : `${need} wins`));
      return h("button", { type: "button", class: "pick", "aria-pressed": String(draft.ray[key] === value), "aria-label": face.label, title: face.label, onclick: (e) => {
      draft.ray[key] = value;
      box.querySelectorAll(".pick").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
      dressRay(draft.ray);
      world.dress(draft.ray);
      fan.hop();
      play.ray("ooh nice");
      hold();
    } }, face.show);
    }));
    return box;
  };
  const colors = Object.fromEntries(Object.entries(COLORS).map(([k, [lit, , label]]) => [k, { label, show: h("i", { class: "swatch", vars: { "--c": lit } }) }]));
  const wear = Object.fromEntries(Object.entries(WEAR).map(([k, w]) => [k, { label: w.label, show: drawRay(k) }]));
  screen("lavender", "small", form(next,
    h("h1", { class: "huge sentence ask" }, "Call me ", h("span", { class: "keep" }, input, "."), " ", h("span", { class: "keep" }, "How do I look?")),
    h("p", { class: "lead" }, `Pick a colour and something to wear, ${you()}. You’ll be seeing a lot of me.`),
    h("div", { class: "dress" }, group("Colour", "color", colors), group("Something to wear", "wear", wear)),
    foot("Looking good")));
}

function askLife() {
  screen("aqua", "full",
    h("h1", { class: "huge ask" }, `So what are you up to these days, ${you()}?`),
    h("div", { class: "options" }, Object.entries(m.LIVES).map(([key, { label }]) => h("button", { type: "button", class: `option ${draft.life === key ? "is-picked" : ""}`, onclick: (e) => {
      draft.life = key;
      e.currentTarget.parentElement.querySelectorAll(".option").forEach((o) => o.classList.toggle("is-picked", o === e.currentTarget));
      setTimeout(next, calm() ? 0 : 220);
    } }, label))),
    h("div", { class: "row" }, quiet("Back", back), h("span", { class: "count" }, `${at + 1} of ${steps.length}`)));
}

function askMoney() {
  const income = blank({ label: "Money you get each month, in rupees", value: draft.income, placeholder: "10,000", money: true, oninput: () => { draft.income = digits(income.value); hold(); } });
  const day = dayPicker(draft.payday, "Day of the month it arrives");
  day.addEventListener("change", () => { draft.payday = Number(day.value); hold(); });
  const now = blank({ label: "What you have left to spend right now, in rupees", value: draft.now, placeholder: "2,400", money: true, oninput: () => { draft.now = now.value ? digits(now.value) : ""; hold(); } });
  screen("marigold", "full", form(() => {
    if (!draft.income) return wrong(income);
    if (draft.now === "") return wrong(now);
    next();
  },
  h("h1", { class: "huge sentence sentence--mid" }, "I get ", money(income), " a month, around the ", h("span", { class: "keep" }, day, "."), " Right now I have ", money(now), " left to spend."),
  h("p", { class: "lead" }, "A rough guess is fine. You can fix it any time, and it never leaves this browser."),
  foot("Next", { onskip: () => {
    // Without an income there is no month to put bills in.
    Object.assign(draft, { income: "", now: "" });
    steps = steps.filter((x) => x !== "money" && x !== "bills");
    at -= 1;
    next();
  } })));
}

function askBills() {
  const list = h("ul", { class: "bills" });
  const rows = billRows(list, draft.bills);
  const keep = () => { draft.bills = rows.read(); hold(); };
  list.addEventListener("input", keep);
  const chips = m.lifeOf(draft.life).bills.filter((b) => !draft.bills.some((x) => x.name === b)).map((name) => h("button", { type: "button", class: "chip", onclick: (e) => { rows.add({ name, amount: "" }, true); e.currentTarget.remove(); } }, name));
  screen("aqua", "full", form(() => { keep(); next(); },
    h("h1", { class: "huge ask" }, "What goes out every month, no matter what?"),
    h("p", { class: "lead" }, "Tap what fits and add the amount. I’ll put it aside before telling you what’s free."),
    h("div", { class: "chips", style: "margin-top:22px" }, chips, h("button", { type: "button", class: "chip", onclick: () => rows.add(undefined, true) }, "Something else")),
    list, foot("Next")));
}

function askWeak() {
  screen("pink", "full",
    h("h1", { class: "huge ask" }, "Be honest. What gets you every time?"),
    h("p", { class: "lead" }, "Pick as many as you like. I’ll be stricter about these."),
    h("div", { class: "options options--many" }, Object.entries(m.WEAK).map(([key, { label }]) => h("button", { type: "button", class: `option ${draft.weak.includes(key) ? "is-picked" : ""}`, "aria-pressed": String(draft.weak.includes(key)), onclick: (e) => {
      draft.weak = draft.weak.includes(key) ? draft.weak.filter((k) => k !== key) : [...draft.weak, key];
      const on = draft.weak.includes(key);
      e.currentTarget.classList.toggle("is-picked", on);
      e.currentTarget.setAttribute("aria-pressed", String(on));
      if (on) fan.hop();
      hold();
    } }, label))),
    foot(steps[at + 1] ? "Next" : "Done", { submit: false }));
}

function askGoal() {
  const g = draft.goal;
  const field = (key, label, placeholder) => {
    const input = blank({ label, value: g[key], placeholder, money: key !== "name", oninput: () => { g[key] = key === "name" ? input.value.trim() : digits(input.value) || ""; hold(); } });
    return input;
  };
  const name = field("name", "What are you saving for?", "a trip to Goa");
  const target = field("target", "What it costs, in rupees", "12,000");
  const have = field("have", "What you have saved already, in rupees", "0");
  const monthly = field("monthly", "What you can save each month, in rupees", "1,500");
  screen("lavender", "full", form(() => {
    if (!g.name) return wrong(name);
    if (!g.target) return wrong(target);
    if (!g.monthly) return wrong(monthly);
    next();
  },
  h("h1", { class: "huge sentence sentence--mid" }, "I want ", name, " for ", h("span", { class: "keep" }, "₹", target, "."), " I have ", money(have), " already and can save ", money(monthly), " a month."),
  h("p", { class: "lead" }, "One thing you really want makes every “skip it” easier."),
  foot("Next", { onskip: () => { draft.goal = { name: "", target: "", have: "", monthly: "" }; next(); } })));
}

function done() {
  drop();
  store.change((s) => {
    s.profile = { name: draft.name, life: draft.life, weak: draft.weak, ray: draft.ray, skipped: false };
    if (!s.plan && draft.income && draft.now !== "") {
      s.hint.income = draft.income;
      s.plan = { income: draft.income, payday: draft.payday, bills: draft.bills, opening: { day: today(), at: Date.now(), amount: draft.now } };
    }
    const g = draft.goal;
    if (g.name && g.target && g.monthly) {
      s.goals.push({ id: store.uid(), name: cap(m.bare(g.name)), target: g.target, monthly: g.monthly, deposits: g.have ? [{ amount: g.have, day: today(), at: Date.now(), already: true }] : [], created: today() });
    }
  });
  if (editing) { finish("done"); return; }
  const s = store.state;
  $("#helloPlane").dataset.stage = "small";
  if (!s.plan) {
    ground("aqua", fan.ray);
    fan.mood("buy");
    play.win();
    $("#helloStep").replaceChildren(h("div", { class: "enter" }, h("h1", { class: "huge" }, `All set, ${you()}.`), h("p", { class: "lead" }, "Whenever something tempts you, type it in and I’ll give you a straight answer."), h("div", { class: "row" }, main("Try it", () => finish("done")))));
    return;
  }
  const d = m.daily(s, today());
  const num = h("span", { style: "font-variant-numeric:tabular-nums" });
  // The notes you collected go in, and your own money comes out.
  fan.pose("shut");
  play.rise(900);
  world.charge(middleOf(fan.ray), 900);
  fan.charge(true);
  setTimeout(() => {
    fan.charge(false);
    play.boom(); play.win();
    world.rain(44);
    ground("aqua", fan.ray);
    fan.set(d.forToday);
    fan.mood("buy");
    countTo(num, 0, m.rupees);
    countTo(num, d.forToday, m.rupees);
  }, calm() ? 0 : 920);
  num.textContent = m.rupees(0);
  $("#helloStep").replaceChildren(h("div", { class: "enter" },
    h("h1", { class: "huge" }, `${you()}, you can spend `, num, " today."),
    h("p", { class: "lead" }, `That makes ${m.rupees(d.leftCycle)} last until ${dateWords(d.cycle.end)}, ${plural(d.daysLeft, "day")} from now. Spend less and tomorrow’s number goes up.`),
    inApp && h("p", { class: "account-note" }, `This is saved inside ${inApp} for now. Open it in ${outside} so it’s still here tomorrow. Everything comes with you.`),
    h("div", { class: "row" }, inApp && main(`Open in ${outside}`, openOutside), (inApp ? btn : main)(inApp ? "Stay here" : "Open my Pryzm", () => finish("done")),
      hasCloud && !account().on && btn("Keep it on every phone", () => openAccount({ isNew: true, onin: () => finish("done") })))));
}
