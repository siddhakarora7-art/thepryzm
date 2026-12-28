import { openAccount, statusLine } from "./account.js";
import { account, hasCloud, onCloud, resume } from "./cloud.js";
import { chillarButton, chillarMode, onAnswer, onLogged, setChillar, startChillar, startTour, visit } from "./chillar.js";
import { $, h, calm, countTo, kinetic } from "./dom.js";
import { daresPanel, judgeDare, onDare } from "./dares.js";
import { decodeOwe, wrap } from "./extras.js";
import { Fan, NOTE_LOOK, engraving, pocketWords, printRosette } from "./fan.js";
import { skipHello, startHello } from "./hello.js";
import { arrive, inApp, openOutside, outside } from "./inapp.js";
import { playAgain, sayHello } from "./opening.js";
import { drawRay, dressRay, rayLook } from "./ray.js";
import * as m from "./money.js";
import { play, soundButton } from "./sound.js";
import { makeSplit, openSplit, owedList, oweScreen, parseSplit } from "./split.js";
import * as store from "./store.js";
import { whatIf } from "./whatif.js";
import { playMonth } from "./wrapped.js";
import { middleOf, world } from "./world.js";
import { drawMonth } from "./prism.js";
import { blank, billRows, btn, cap, dateWords, dayPicker, digits, ground, grow, main, money, ordinal, place, plural, quiet, wrong } from "./ui.js";
import { keptStory, monthStory, saveFile, share, wrappedStory } from "./story.js";

const { rupees } = m;
const SITE = "https://www.thepryzm.in/";
const today = () => m.dayKey();
const S = () => store.state;
const agoDays = (at) => Math.max(0, m.daysBetween(m.dayKey(new Date(at)), today()));

const you = () => S().profile?.name || "";
const ray = () => S().profile?.ray.name || "Ray";
const toYou = (line) => (you() ? line.replace(/([.!?])$/, `, ${you()}$1`) : line);

/* ---------- small pieces ---------- */

function toast(text, undo, label = "Undo") {
  const el = h("div", { class: "toast" }, h("span", {}, text));
  const gone = setTimeout(() => el.remove(), undo ? 6000 : 3600);
  if (undo) el.append(h("button", { type: "button", onclick: () => { clearTimeout(gone); el.remove(); undo(); } }, label));
  // One at a time: undoing an older change would also take back everything after it.
  $("#toasts").replaceChildren(el);
}

// Every change can be taken back.
function act(text, fn) {
  const before = store.snapshot();
  store.change(fn);
  if (store.saveFailed) toast("This browser isn’t letting Pryzm save. Private windows often do that.");
  else if (text) toast(text, () => store.replaceAll(before));
}

/* ---------- check: should I buy it? ---------- */

const example = () => m.exampleFor(S().profile?.weak);
const check = { step: "price", ...example(), q: 0, answers: {}, result: null, id: null };
let checkFan;

function swap(box, ...kids) {
  const inner = h("div", { class: "enter" }, ...kids);
  box.replaceChildren(inner);
  const title = $("h1", inner);
  kinetic(title, title?.dataset.slam ? "slam" : "");
  if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
  if (scrollY > 40) scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" });
  return inner;
}

function moneyContext() {
  const s = S();
  if (!s.plan) return { income: s.hint.income, available: null, daysToMoney: 0, perDay: s.hint.income ? s.hint.income / 30 : 0 };
  const d = m.daily(s, today());
  return { income: s.plan.income, available: d.leftCycle, daysToMoney: d.daysLeft, perDay: d.forToday };
}

function daysOfMoney(price) {
  const { perDay } = moneyContext();
  const days = perDay ? Math.round(price / perDay) : 0;
  return days >= 1 && days <= 730 ? days : 0;
}

function pocketLine(price) {
  if (!price) return "Type a price to see it as notes.";
  const days = daysOfMoney(price);
  return `That’s ${pocketWords(price)}${days ? `, or ${plural(days, "day")} of your money` : ""}.`;
}

// On phones Ray moves above the words once there is an answer to react to.
const setStage = (size) => { $("#view-check .plane").dataset.stage = size; };

function showPrice() {
  check.step = "price";
  setStage("full");
  ground("marigold");
  checkFan.mood();
  checkFan.set(check.price);
  const line = h("p", { class: "lead note-line", id: "pocket", "aria-live": "polite" }, pocketLine(check.price));
  const item = blank({ label: "What do you want to buy?", value: check.item, placeholder: "headphones", max: 40, oninput: () => { check.item = item.value.trim(); } });
  const price = blank({ label: "Price in rupees", value: check.price, placeholder: "1,899", money: true, oninput: () => {
    check.price = digits(price.value);
    checkFan.set(check.price);
    line.textContent = pocketLine(check.price);
  } });
  const form = h("form", { class: "enter", novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (!check.item) return wrong(item);
    if (!check.price) return wrong(price);
    check.answers = {};
    check.q = 0;
    document.activeElement?.blur();
    showQuestion();
  } },
  h("h1", { class: "huge sentence" }, "Should I buy ", item, " for ", h("span", { class: "keep" }, "₹", price, "?")),
  line,
  h("div", { class: "row" }, h("button", { class: "btn btn--main", type: "submit" }, "Help me decide"), h("span", {}, "A few quick questions, no sign-up")));
  $("#checkStep").replaceChildren(form);
}

function questions() {
  const s = S();
  return s.plan || s.hint.income ? m.QUESTIONS : [...m.QUESTIONS, { key: "income" }];
}

function back() {
  if (check.q === 0) { showPrice(); return; }
  check.q -= 1;
  showQuestion();
}

function showQuestion() {
  check.step = "question";
  setStage("full");
  const list = questions();
  const q = list[check.q];
  if (!q) { think(); return; }
  checkFan.hop();
  play.spark(check.q);
  const steps = h("div", { class: "steps", role: "img", "aria-label": `Question ${check.q + 1} of ${list.length}` }, list.map((_, i) => h("i", { class: i <= check.q ? "on" : "" })));
  if (q.key === "income") {
    const amount = blank({ label: "Money you get each month, in rupees", placeholder: "10,000", money: true });
    swap($("#checkStep"), steps, h("form", { novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      if (!digits(amount.value)) return wrong(amount);
      store.change((s) => { s.hint.income = digits(amount.value); });
      think();
    } },
    h("h1", { class: "ask huge sentence" }, "What do you get in a month? ", money(amount)),
    h("p", { class: "lead" }, "Pocket money, salary, all of it. It shows how big this is for you, and stays in this browser."),
    h("div", { class: "row" }, h("button", { class: "btn btn--main", type: "submit" }, "Show my answer"), btn("Skip this", think), quiet("Back", back))));
    return;
  }
  swap($("#checkStep"), steps,
    h("h1", { class: "ask huge" }, q.ask),
    h("div", { class: "options" }, q.options.map(([value, label]) => h("button", { type: "button", class: "option", onclick: (e) => {
      check.answers[q.key] = value;
      e.currentTarget.classList.add("is-picked");
      e.currentTarget.parentElement.style.pointerEvents = "none";
      setTimeout(() => { check.q += 1; showQuestion(); }, calm() ? 0 : 190);
    } }, label))),
    h("div", { class: "row" }, quiet("Back", back)));
}

// A held breath before the answer.
function think() {
  if (calm()) { showVerdict(); return; }
  check.step = "question";
  setStage("small");
  document.activeElement?.blur();
  swap($("#checkStep"), h("h1", { class: "huge" }, "Hmm."), h("p", { class: "lead" }, `${ray()} is weighing it up.`));
  requestAnimationFrame(() => {
    checkFan.charge(true);
    world.charge(middleOf(checkFan.ray) || { x: 0, y: 0 }, 1250);
    play.rise(1250);
  });
  const mine = check.q;
  setTimeout(() => { checkFan.charge(false); if (view === "check" && check.q === mine && check.step === "question") showVerdict(); }, 1280);
}

function quake() {
  const p = $("#view-check .plane");
  p.classList.remove("is-quaking"); void p.offsetWidth; p.classList.add("is-quaking");
  navigator.vibrate?.([18, 40, 26]);
}

const SAY = {
  buy: ["Go for it.", "The case for it holds up. Buy it and enjoy it."],
  skip: ["Skip it.", "Right now there’s more against it than for it."],
};

function facts(price) {
  const s = S();
  const out = [];
  const days = daysOfMoney(price);
  if (days) out.push(`It costs ${plural(days, "day")} of your money.`);
  const goal = s.goals.find((g) => g.monthly > 0 && m.saved(g) < g.target);
  if (goal) {
    const now = m.goalDate(goal, today());
    out.push(`It could move ${goal.name} from ${dateWords(now)} to ${dateWords(m.addDays(now, m.goalDelay(goal, price)))}.`);
  }
  const uses = m.USES_A_YEAR[check.answers.use];
  if (uses) out.push(`Over a year, that’s about ${rupees(Math.max(1, price / uses))} each time you use it.`);
  return out;
}

function showVerdict() {
  check.step = "verdict";
  setStage("small");
  const { income, available, daysToMoney } = moneyContext();
  const r = m.judge({ price: check.price, answers: check.answers, income, available, daysToMoney, decisions: S().decisions, weak: m.weakHit(S().profile?.weak, check.item, check.answers.why) });
  check.result = r;
  checkFan.mood(r.verdict);
  checkFan.pose("open");
  play.boom();
  play.chord(r.verdict);
  onAnswer(r.verdict);
  quake();
  const here = middleOf(checkFan.ray) || { x: 0, y: 0 };
  if (r.verdict === "buy") world.rain(34); else if (r.verdict === "wait") world.drift(10); else world.gather(here, 80);
  ground({ buy: "aqua", wait: "marigold", skip: "pink" }[r.verdict], checkFan.ray);
  const wait = r.tooMuch ? `Wait until ${dateWords(m.addDays(today(), r.waitDays))}` : `Wait ${plural(r.waitDays, "day")}`;
  // Waiting for payday won't help if one whole month's free money can't cover it.
  const p = S().plan;
  const freeMonth = p ? p.income - p.bills.reduce((t, b) => t + b.amount, 0) - S().goals.reduce((t, g) => t + (m.saved(g) < g.target ? g.monthly : 0), 0) : Infinity;
  const big = r.verdict === "wait" && r.tooMuch && check.price > freeMonth;
  const [title, why] = big
    ? ["Save up for it.", "It costs more than a whole month of your spending money. As a goal, it gets paid for without wrecking a month."]
    : r.verdict === "wait"
    ? [`${wait}.`, r.tooMuch ? "It doesn’t fit in what you have left. Let the next month’s money arrive first." : "This isn’t a no. If you still want it then, it’s probably real."]
    : SAY[r.verdict];
  const pro = r.reasons.filter((x) => x.good);
  const con = r.reasons.filter((x) => !x.good);
  const side = (name, list) => list.length > 0 && h("div", {}, h("h2", {}, name), h("ul", {}, list.map((x) => h("li", {}, x.text))));
  const buttons = {
    skip: (b) => b(`Skip it, keep ${rupees(check.price)}`, doSkip),
    wait: (b) => b(r.verdict === "wait" && !big ? "Put it on my waiting list" : wait, doWait),
    buy: (b) => b("I’m buying it", doBuy),
  };
  const saveUp = r.tooMuch && (big ? main : btn)(big ? "Make it a goal" : "Save up for it", () => { goalDraft = { name: check.item, target: check.price }; addingGoal = true; $("#goalsTop").replaceChildren(); location.hash = "goals"; });
  const order = { buy: ["buy", "wait", "skip"], wait: ["wait", "skip", "buy"], skip: ["skip", "wait", "buy"] }[r.verdict];
  const about = facts(check.price);
  swap($("#checkStep"),
    h("h1", { class: "huge", "data-slam": "1" }, toYou(title)),
    h("p", { class: "lead" }, why),
    about.length > 0 && h("ul", { class: "facts" }, about.map((f) => h("li", {}, f))),
    h("div", { class: "row" }, big ? [saveUp, order.map((k) => buttons[k](btn))] : [buttons[order[0]](main), saveUp, order.slice(1).map((k) => buttons[k](btn))]),
    h("div", { class: "weigh" }, side("For", pro), side("Against", con)),
    h("div", { class: "row" }, quiet("Ask a friend instead", askFriend), quiet("Start again", () => restart())));
}

const decision = (status, more = {}) => ({
  id: store.uid(), item: check.item, price: check.price, status, verdict: check.result.verdict, answers: { ...check.answers }, at: Date.now(), until: 0, decided: Date.now(), worth: null, ...more,
});
const keptTotal = () => S().decisions.filter((d) => d.status === "skipped").reduce((t, d) => t + d.price, 0);
const openGoal = () => S().goals.find((g) => m.saved(g) < g.target);

function restart(item = "", price = 0) {
  Object.assign(check, { step: "price", item, price, q: 0, answers: {}, result: null });
  showPrice();
  renderCheckBelow();
  if (!price) $("#checkStep input").focus();
}

function doSkip() {
  const d = decision("skipped");
  store.change((s) => { s.decisions.unshift(d); });
  showKept(d);
}

function showKept(d) {
  check.step = "done";
  ground("pink", checkFan.ray);
  checkFan.mood("buy");
  checkFan.set(d.price, { pose: "shut" });
  play.home();
  setTimeout(() => { play.chord("skip"); play.coin(3); }, 260);
  world.gather(middleOf(checkFan.ray) || { x: 0, y: 0 }, 130);
  const total = keptTotal();
  const goal = openGoal();
  const kept = h("p", { class: "lead" }, total > d.price ? `That makes ${rupees(total)} you’ve decided not to spend.` : "The notes are back in your pocket.");
  const put = goal && main(`Put it towards ${goal.name}`, () => {
    act(`${rupees(d.price)} added to ${goal.name}`, (s) => addTo(s, goal.id, d.price));
    put.remove();
  });
  swap($("#checkStep"), h("h1", { class: "huge" }, toYou(`${rupees(d.price)} stays yours.`)), kept,
    h("div", { class: "row" }, put || (!S().plan && h("a", { class: "btn btn--main", href: "#today" }, "See what I can spend today")), btn("Make a story", (e) => makePicture(e.currentTarget, () => keptStory({ item: d.item, price: d.price }), "pryzm-kept")), btn("Check something else", () => restart())));
}

function doWait() {
  const days = check.result.waitDays;
  const d = decision("waiting", { until: Date.now() + days * 864e5, decided: 0 });
  store.change((s) => { s.decisions.unshift(d); });
  check.step = "done";
  ground("marigold", checkFan.ray);
  checkFan.mood("wait");
  checkFan.pose("narrow");
  play.chord("wait");
  world.drift(12);
  const when = new Date(d.until);
  swap($("#checkStep"),
    h("h1", { class: "huge" }, `See you ${days === 1 ? "tomorrow" : `on ${days < 7 ? when.toLocaleDateString("en-IN", { weekday: "long" }) : dateWords(m.dayKey(when))}`}.`),
    h("p", { class: "lead" }, `It’s on your waiting list until ${dateWords(m.dayKey(when))}. If you still want it then, that tells you something.`),
    h("div", { class: "row" }, main("Remind me", () => remind(d)), btn("Ask a friend", askFriend), btn("Check something else", () => restart())));
}

function doBuy() {
  const d = decision("bought");
  store.change((s) => { s.decisions.unshift(d); logBuy(s, d); });
  showBought(d);
}

function showBought(d) {
  check.step = "done";
  ground("aqua", checkFan.ray);
  checkFan.mood("buy");
  checkFan.set(d.price);
  play.chord("buy");
  world.rain(40);
  setTimeout(() => checkFan.set(0, { exit: "fly" }), calm() ? 0 : 500);
  swap($("#checkStep"), h("h1", { class: "huge" }, "Enjoy it."),
    h("p", { class: "lead" }, `${rupees(d.price)} is logged under today. In a week ${ray()} will ask whether it was worth it, so your next answer gets sharper.`),
    h("div", { class: "row" }, main("See what’s left today", () => { location.hash = "today"; restart(); }), btn("Check something else", () => restart())));
}

function logBuy(s, d) {
  const cat = m.guessCat(d.item);
  s.entries.push({ id: store.uid(), kind: "spend", name: cap(d.item), amount: d.price, cat: cat === "other" ? "shopping" : cat, day: today(), at: Date.now() });
}

function remind(d) {
  const start = new Date(d.until);
  const end = new Date(d.until + 15 * 60e3);
  const stamp = (x) => x.toISOString().replace(/[-:]|\.\d+/g, "");
  const title = `Do I still want the ${m.bare(d.item)}?`;
  const details = `${rupees(d.price)}. Decide at ${SITE}`;
  if (/android/i.test(navigator.userAgent)) {
    const q = new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${stamp(start)}/${stamp(end)}`, details });
    window.open(`https://calendar.google.com/calendar/render?${q}`, "_blank", "noopener");
    return;
  }
  const esc = (t) => t.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, " ");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pryzm//EN", "BEGIN:VEVENT", `UID:${d.id}@thepryzm.in`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(details)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  if (saveFile(new Blob([ics], { type: "text/calendar" }), "pryzm-reminder.ics")) toast("Open the file to add it to your calendar");
}

async function askFriend() {
  const url = `${SITE}#ask=${m.encodeAsk({ item: check.item, price: check.price })}`;
  const text = `Should I buy ${check.item} for ${rupees(check.price)}? Be honest.`;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener");
}

async function makePicture(button, draw, name) {
  button.disabled = true;
  try {
    const how = await share(await draw(), name);
    if (how === "sent") toast("Look for the picture in your downloads");
  } catch {
    toast("The picture couldn’t be made in this browser");
  } finally {
    button.disabled = false;
  }
}

/* What sits under the question: an introduction at first, your own history later. */
function renderCheckBelow() {
  const s = S();
  const box = $("#checkBelow");
  const waiting = s.decisions.filter((d) => d.status === "waiting");
  const settled = s.decisions.filter((d) => d.status !== "waiting");
  if (!s.plan && !s.decisions.length) {
    if (!box.dataset.intro) { box.dataset.intro = "1"; box.replaceChildren(intro()); }
    return;
  }
  delete box.dataset.intro;
  if (!s.decisions.length) { box.replaceChildren(); return; }
  box.replaceChildren(h("div", { class: "wrap split" },
    h("div", {}, h("h2", {}, "Waiting list"), waiting.length
      ? h("ul", { class: "lines lines--wait" }, waiting.map(waitingLine))
      : h("p", { class: "soft" }, "Nothing waiting. When you’re unsure about something, park it here.")),
    h("div", {}, h("h2", {}, "Decided"), settled.length
      ? h("ul", { class: "lines" }, settled.slice(0, 12).map((d) => h("li", {},
        h("span", { class: "what" }, cap(d.item), h("small", {}, d.status === "skipped" ? "Skipped" : d.worth === true ? "Bought, worth it" : d.worth === false ? "Bought, not worth it" : "Bought")),
        h("span", { class: "sum" }, rupees(d.price)),
        removeButton(`Remove ${d.item}`, () => act("Removed", (x) => { x.decisions = x.decisions.filter((y) => y.id !== d.id); })))))
      : h("p", { class: "soft" }, "Your answers will collect here."))));
}

const removeButton = (label, onclick) => h("button", { type: "button", class: "x", "aria-label": label, onclick }, "×");

function waitingLine(d) {
  const left = d.until - Date.now();
  const say = left <= 0 ? "Time’s up. Still want it?" : left < 36e5 ? "Less than an hour to go" : left < 1728e5 ? `${plural(Math.round(left / 36e5), "hour")} to go` : `${plural(Math.round(left / 864e5), "day")} to go`;
  return h("li", {}, h("span", { class: "what" }, cap(d.item), h("small", {}, say)), h("span", { class: "sum" }, rupees(d.price)),
    h("button", { type: "button", class: "btn btn--small", onclick: () => settle(d, "skipped") }, "Let it go"),
    left <= 0 && h("button", { type: "button", class: "btn btn--small btn--main", onclick: () => settle(d, "bought") }, "Buy it"));
}

function settle(d, status) {
  act(status === "skipped" ? `${rupees(d.price)} stays yours` : `${rupees(d.price)} logged under today`, (s) => {
    const it = s.decisions.find((x) => x.id === d.id);
    it.status = status;
    it.decided = Date.now();
    if (status === "bought") logBuy(s, it);
  });
}

function intro() {
  // A working sample of the daily number, using made-up figures that are labelled as such.
  let left = 340;
  const num = h("div", { class: "demo-num" }, `${rupees(left)} left today`);
  const fanBox = h("div", {});
  const chips = [["Chai", 20], ["Auto", 80], ["Momos", 60], ["Movie", 250]];
  const reset = h("button", { type: "button", class: "chip", onclick: () => { left = 340; countTo(num, left, (n) => `${rupees(n)} left today`); fan.set(left); fan.mood(); } }, "Start over");
  const demo = h("div", { class: "demo demo--aqua" }, h("p", { class: "demo-tag" }, "Example. Tap to spend."), num, h("div", { class: "chips" }, chips.map(([name, amount]) => h("button", { type: "button", class: "chip", onclick: () => {
    left -= amount;
    countTo(num, left, (n) => (n < 0 ? `${rupees(-n)} over today` : `${rupees(n)} left today`));
    fan.set(left, { exit: "fly" });
    fan.mood(left < 0 ? "skip" : null);
  } }, `${name} ${amount}`)), reset), fanBox);
  const fan = new Fan(fanBox);
  requestAnimationFrame(() => { countTo(num, left, (n) => `${rupees(n)} left today`); fan.set(left); });

  const chart = h("div", {});
  const split = { parts: [["bills", "Bills", 2400], ["food", "Food", 2900], ["travel", "Travel", 1100], ["shopping", "Shopping", 900], ["fun", "Fun", 700], ["goals", "Goals", 1500], ["left", "Not spent", 500]].map(([key, name, amount]) => ({ key, name, amount })) };
  const month = h("div", { class: "demo demo--ink demo--tall" }, h("p", { class: "demo-tag" }, "Example month, ₹10,000"), chart);
  const seen = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { seen.disconnect(); drawMonth(chart, split); } }, { threshold: 0.25 });
  seen.observe(month);
  introChart = () => { if (chart.firstChild && chart.isConnected) drawMonth(chart, split, { animate: false }); };

  return h("div", { class: "wrap stack" },
    h("div", { class: "why" },
      h("div", {}, h("h2", {}, "UPI made spending invisible. Pryzm puts the notes back in your hand."),
        h("p", {}, "Log a spend the way you’d text it, like “chai 20”. The notes leave, and you see what today can still take before the month runs short."),
        h("div", { class: "row" }, h("a", { class: "btn btn--main", href: "#today" }, "Get my daily number"))),
      demo),
    h("div", { class: "why" },
      h("div", {}, h("h2", {}, "At the end of the month, see where it all went."),
        h("p", {}, "Money goes in one side of the prism and comes out split. Share it as a story with percentages only, so nobody sees your amounts.")),
      month),
    h("div", { class: "prose" }, h("h2", {}, "No account, no bank login, no ads."),
      h("p", { class: "lead", style: "margin:0" }, "What you type stays in this browser. Pryzm has nowhere to send it. ", h("a", { href: "#privacy" }, "Read how that works"))));
}
let introChart = null;

/* ---------- today ---------- */

let todayFan;
let lastLeft = null;
let newest = null;

function showSetup() {
  ground("aqua");
  const s = S();
  const income = blank({ label: "Money you get each month, in rupees", value: s.hint.income || "", placeholder: "10,000", money: true, oninput: () => todayFan.set(digits(income.value)) });
  const day = dayPicker(1, "Day of the month it arrives");
  const now = blank({ label: "What you have left to spend right now, in rupees", placeholder: "2,400", money: true, oninput: () => todayFan.set(digits(now.value)) });
  const list = h("ul", { class: "bills" });
  const rows = billRows(list, []);
  todayFan.mood();
  todayFan.set(s.hint.income || 2400);
  $("#todayTop").replaceChildren(h("form", { class: "enter", novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (!digits(income.value)) return wrong(income);
    if (!now.value) return wrong(now);
    store.change((x) => {
      x.plan = { income: digits(income.value), payday: Number(day.value), bills: rows.read(), opening: { day: today(), at: Date.now(), amount: digits(now.value) } };
      x.hint.income = digits(income.value);
    });
  } },
  h("h1", { class: "huge sentence sentence--mid" }, "I get ", money(income), " a month, around the ", h("span", { class: "keep" }, day, "."), " Right now I have ", money(now), " left to spend."),
  h("p", { class: "sub" }, "Anything that goes out every month, like rent, a recharge or the mess?"),
  list,
  h("div", { class: "row", style: "margin-top:12px" }, h("button", { type: "button", class: "chip", onclick: () => rows.add(undefined, true) }, "Add a bill")),
  h("div", { class: "row" }, h("button", { class: "btn btn--main", type: "submit" }, "Show my daily number"))));
  $("#todayBelow").replaceChildren();
}

function renderToday() {
  judgeDare();
  const s = S();
  badge();
  if (!s.plan) {
    if (!$("#todayTop form.enter")) showSetup();
    return;
  }
  const d = m.daily(s, today());
  const top = $("#todayTop");
  if (!$("#leftNum", top)) buildToday(top);
  const over = d.leftToday < 0;
  countTo($("#leftNum"), d.leftToday, (n) => (n < 0 ? `${rupees(-n)} over for today` : `${rupees(n)} left for today`));
  const until = `${dateWords(d.cycle.end)}, ${d.daysLeft === 1 ? "tomorrow" : `${plural(d.daysLeft, "day")} away`}`;
  $("#leftLine").textContent = `${m.greeting(you(), new Date().getHours())} ` + (d.leftCycle <= 0
    ? `This month’s money is used up${d.leftCycle < 0 ? `, and ${rupees(-d.leftCycle)} more` : ""}. More arrives on ${until}.`
    : over
      ? `Tomorrow drops to ${rupees(d.tomorrow ?? 0)}. You have ${rupees(d.leftCycle)} until ${until}.`
      : `${rupees(d.leftCycle)} has to last until ${until}.${d.tomorrow != null && d.leftToday > 0 ? ` Stop here and tomorrow is ${rupees(d.tomorrow)}.` : ""}`);
  todayFan.set(Math.max(0, d.leftToday), { exit: lastLeft != null && d.leftToday < lastLeft ? "fly" : "fold" });
  todayFan.mood(over || d.leftCycle <= 0 ? "skip" : null);
  lastLeft = d.leftToday;
  renderChips();
  renderTodayBelow();
}

function buildToday(top) {
  const input = h("input", { type: "text", id: "quick", "aria-label": "What did you spend on, and how much?", placeholder: "chai 20", autocomplete: "off", autocapitalize: "off", enterkeyhint: "done", maxlength: 80 });
  top.replaceChildren(h("div", { class: "enter" },
    h("h1", { class: "huge", id: "leftNum", style: "font-variant-numeric:tabular-nums" }),
    h("p", { class: "lead", id: "leftLine" }),
    h("form", { class: "quick", onsubmit: (e) => { e.preventDefault(); if (logText(input.value)) input.value = ""; else wrong(input); } }, input, h("button", { class: "btn btn--main", type: "submit" }, "Add")),
    h("div", { class: "chips", id: "recent" }),
    h("p", { style: "margin-top:12px" }, "Got money? Type “+500 papa”. With friends? “pizza 840 with Rahul, Aman”."),
    h("div", { class: "row", style: "margin-top:14px" }, h("button", { type: "button", class: "btn btn--small", id: "splitBill", onclick: () => openSplit(act) }, "Split a bill"))));
}

function logText(text) {
  const split = parseSplit(text);
  if (split) { makeSplit(split, act); return true; }
  const p = m.parseQuick(text);
  if (!p) {
    toast("Add what it was and how much, like “chai 20”");
    return false;
  }
  const e = { id: store.uid(), kind: p.kind, name: p.name, amount: p.amount, cat: p.kind === "spend" ? m.guessCat(p.name) : "other", day: m.addDays(today(), p.offset), at: Date.now() };
  newest = e.id;
  navigator.vibrate?.(12);
  if (p.kind === "income") { play.coin(3); world.rain(16); }
  act(p.kind === "income" ? `${rupees(p.amount)} added to your month` : `${p.name}, ${rupees(p.amount)}${p.offset ? ", yesterday" : ""}`, (s) => { s.entries.push(e); });
  onLogged(e);
  return true;
}

function renderChips() {
  const tally = new Map();
  S().entries.filter((e) => e.kind === "spend").slice(-80).forEach((e) => {
    const key = `${e.name} ${e.amount}`;
    tally.set(key, (tally.get(key) || 0) + 1);
  });
  const often = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k);
  const list = [...new Set([...often, ...m.lifeOf(S().profile?.life).chips])].slice(0, 5);
  $("#recent").replaceChildren(...list.map((t) => h("button", { type: "button", class: "chip", onclick: () => logText(t) }, t)));
}

const readyWaits = () => S().decisions.filter((d) => d.status === "waiting" && d.until <= Date.now());
const toReview = () => S().decisions.filter((d) => d.status === "bought" && d.worth == null && agoDays(d.decided || d.at) >= 7);

function badge() {
  const n = readyWaits().length + toReview().length;
  const el = $("#todayBadge");
  el.hidden = !n;
  el.textContent = n || "";
  if (n) el.setAttribute("aria-label", `${n} to answer`);
}

function renderTodayBelow() {
  const s = S();
  const day = today();
  const entries = s.entries.filter((e) => e.day === day).sort((a, b) => b.at - a.at);
  const prompts = [
    ...readyWaits().map((d) => h("div", { class: "prompt" }, h("p", {}, h("b", {}, `Still want the ${m.bare(d.item)}?`), `You waited ${plural(Math.max(1, agoDays(d.at)), "day")}. It’s ${rupees(d.price)}.`),
      h("div", { class: "row" }, btn("Let it go", () => settle(d, "skipped"), "btn--small btn--main"), btn("Buy it", () => settle(d, "bought"), "btn--small")))),
    ...toReview().map((d) => h("div", { class: "prompt" }, h("p", {}, h("b", {}, `${cap(m.bare(d.item))}, worth it?`), `You paid ${rupees(d.price)}, ${plural(agoDays(d.decided || d.at), "day")} ago.`),
      h("div", { class: "row" }, [["Worth it", true], ["Not really", false]].map(([label, worth]) => btn(label, () => act(`Noted. ${ray()} will use that next time.`, (x) => { x.decisions.find((y) => y.id === d.id).worth = worth; }), "btn--small"))))),
  ];
  const week = m.lastDays(s, day);
  const most = Math.max(1, ...week.map((w) => w.amount));
  const run = m.streak(s, day);
  const nothingYet = !entries.length && !s.quiet.includes(day);
  if (inApp) prompts.unshift(h("div", { class: "prompt prompt--move" }, h("p", {}, h("b", {}, `Take this with you to ${outside}`), `Right now it’s saved inside ${inApp}, so it won’t be there when you open ${outside}.`), h("div", { class: "row" }, btn(`Open in ${outside}`, openOutside, "btn--small btn--main"))));
  $("#todayBelow").replaceChildren(h("div", { class: "wrap stack" },
    prompts.length > 0 && h("div", { class: "prompts" }, prompts),
    onDare() && daresPanel(act),
    h("div", { class: "split" },
      h("div", {}, h("h2", {}, "Today so far"),
        entries.length > 0 && h("ul", { class: "lines" }, entries.map(entryLine)),
        nothingYet && h("p", { style: "margin:12px 0 18px" }, "Nothing logged yet."),
        nothingYet && btn("I spent nothing today", () => act("A clean day, saved", (x) => { x.quiet.push(day); }), "btn--small"),
        !entries.length && s.quiet.includes(day) && h("p", { style: "margin-top:12px" }, "Nothing spent. All of today’s money rolls into tomorrow.")),
      h("div", {}, h("h2", {}, "Last 7 days"),
        h("ul", { class: "week" }, week.map((w, i) => h("li", { class: w.day === day ? "is-today" : "", "aria-label": `${dateWords(w.day)}: ${rupees(w.amount)}` },
          h("span", { "aria-hidden": "true" }, w.amount ? short(w.amount) : ""),
          h("span", { class: "col", "aria-hidden": "true" }, w.amount > 0 && h("i", { vars: { "--h": (w.amount / most).toFixed(3), "--i": i } })),
          h("span", { "aria-hidden": "true" }, m.toDate(w.day).toLocaleDateString("en-IN", { weekday: "narrow" }))))),
        run > 1 && h("p", { style: "margin-top:16px;font-weight:650" }, `You’ve kept track ${plural(run, "day")} in a row.`))),
    owedList(act),
    !onDare() && daresPanel(act)));
  newest = null;
}

const short = (n) => (n >= 1e5 ? `${(n / 1e5).toFixed(1).replace(".0", "")}L` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(".0", "")}k` : String(n));

function entryLine(e) {
  const pick = e.kind === "spend" && h("select", { class: "cat", "aria-label": `Category for ${e.name}`, onchange: (ev) => {
    const cat = ev.target.value;
    act(`${e.name} moved to ${m.CATS[cat]}`, (s) => { s.entries.find((x) => x.id === e.id).cat = cat; });
  } }, Object.entries(m.CATS).map(([k, v]) => h("option", { value: k, selected: k === e.cat }, v)));
  return h("li", { class: e.id === newest ? "is-new" : "" }, h("span", { class: "what" }, e.name), pick,
    h("span", { class: `sum ${e.kind === "income" ? "plus" : ""}` }, `${e.kind === "income" ? "+" : ""}${rupees(e.amount)}`),
    removeButton(`Remove ${e.name}`, () => act(`${e.name} removed`, (s) => { s.entries = s.entries.filter((x) => x.id !== e.id); })));
}

/* ---------- goals ---------- */

function addTo(s, id, amount) {
  const g = s.goals.find((x) => x.id === id);
  const real = Math.max(-m.saved(g), amount);
  if (real) g.deposits.push({ amount: real, day: today(), at: Date.now() });
}

let addingGoal = false;
let goalDraft = null;
function goalForm() {
  const draft = goalDraft || {};
  goalDraft = null;
  const name = blank({ label: "What are you saving for?", value: draft.name || "", placeholder: "a laptop", oninput: tell });
  const target = blank({ label: "What it costs, in rupees", value: draft.target || "", placeholder: "45,000", money: true, oninput: tell });
  const have = blank({ label: "What you have saved already, in rupees", placeholder: "0", money: true, oninput: tell });
  const monthly = blank({ label: "What you can save each month, in rupees", placeholder: "3,000", money: true, oninput: tell });
  const line = h("p", { class: "lead", "aria-live": "polite" }, "Fill it in to see the date you’ll get there.");
  const pName = h("h2", {});
  const pOf = h("span", {});
  const pHave = h("b", {});
  const preview = h("div", { class: "bill", "aria-hidden": "true", vars: { "--p": 0 } }, h("div", { class: "bill-blank" }, engraving(), engraving()), h("div", { class: "bill-ink" }, engraving(), engraving()), h("div", { class: "bill-text" }, pName, h("div", {}, pHave, pOf)));
  const sketch = () => {
    const t = digits(target.value);
    pName.textContent = name.value.trim() ? cap(m.bare(name.value)) : "Your goal";
    pHave.textContent = rupees(digits(have.value));
    pOf.textContent = t ? `of ${rupees(t)}` : "A blank note, for now";
    preview.style.setProperty("--p", t ? Math.min(100, (digits(have.value) / t) * 100).toFixed(1) : 0);
  };
  sketch();
  function tell() {
    sketch();
    const t = digits(target.value);
    const p = digits(monthly.value);
    if (!t || !p) return;
    const date = m.goalDate({ target: t, monthly: p, deposits: [{ amount: digits(have.value) }] }, today());
    line.textContent = m.daysBetween(today(), date) > 365 * 15 ? "That’s more than 15 years away. A bigger monthly amount, or a smaller first goal, will feel better." : `You’d get there around ${dateWords(date)}.`;
  }
  return h("form", { class: "enter goal-new", novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (!name.value.trim()) return wrong(name);
    if (!digits(target.value)) return wrong(target);
    if (!digits(monthly.value)) return wrong(monthly);
    addingGoal = false;
    const label = cap(name.value.trim().replace(/^(an?|the)\s+/i, "") || name.value.trim());
    act(`${label} added`, (s) => { s.goals.push({ id: store.uid(), name: label, target: digits(target.value), monthly: digits(monthly.value), deposits: digits(have.value) ? [{ amount: digits(have.value), day: today(), at: Date.now(), already: true }] : [], created: today() }); });
  } },
  h("div", {}, h("h1", { class: "huge sentence sentence--mid" }, "I want ", name, " for ", h("span", { class: "keep" }, "₹", target, "."), " I have ", money(have), " already and can save ", money(monthly), " a month."),
  line,
  h("div", { class: "row" }, h("button", { class: "btn btn--main", type: "submit" }, "Start saving"), S().goals.length > 0 && quiet("Cancel", () => { addingGoal = false; $("#goalsTop").replaceChildren(); renderGoals(); }))), preview);
}

const GOAL_NOTES = [200, 50, 100, 20, 500, 10];

function cheer(id, n) {
  const g = S().goals.find((x) => x.id === id);
  if (!g || n <= 0) { play.away(); return; }
  play.print();
  if (m.saved(g) < g.target && m.saved(g) + n >= g.target) setTimeout(() => { play.win(); world.rain(70); }, 700);
}

function renderGoals() {
  const s = S();
  const top = $("#goalsTop");
  const box = $("#goalsBelow");
  if (!s.goals.length || addingGoal) {
    if (!$("form", top)) top.replaceChildren(goalForm());
  } else {
    const total = s.goals.reduce((t, g) => t + m.saved(g), 0);
    const kept = keptTotal();
    if (!$("#savedNum", top)) {
      top.replaceChildren(h("div", { class: "enter" }, h("h1", { class: "huge", id: "savedNum" }), h("p", { class: "lead", id: "savedLine" }),
        h("div", { class: "row" }, main("Add another goal", () => { addingGoal = true; renderGoals(); $("#goalsTop input").focus(); }))));
    }
    countTo($("#savedNum"), total, (n) => `${rupees(n)} saved so far.`);
    $("#savedLine").textContent = total ? (kept ? `You’ve also said no to ${rupees(kept)} of things you didn’t need.` : "Each goal is a note that prints itself as you save.") : "Each goal below is a blank note. Add money and it starts to print.";
  }
  const seen = new Map([...box.querySelectorAll(".goal")].map((el) => [el.dataset.id, el]));
  if (!s.goals.length) { box.replaceChildren(); return; }
  if (seen.size === s.goals.length && s.goals.every((g) => seen.has(g.id))) { s.goals.forEach((g) => paintGoal(seen.get(g.id), g)); return; }
  box.replaceChildren(h("div", { class: "wrap goals" }, s.goals.map((g, i) => {
    const el = goalCard(g, i);
    requestAnimationFrame(() => requestAnimationFrame(() => paintGoal(el, g)));
    return el;
  })));
}

function goalCard(g, i) {
  const look = NOTE_LOOK[GOAL_NOTES[i % GOAL_NOTES.length]];
  const other = h("input", { inputmode: "numeric", placeholder: "Amount", "aria-label": `Amount to add to ${g.name}`, maxlength: 9 });
  const put = (n) => { cheer(g.id, n); act(n > 0 ? `${rupees(n)} added to ${g.name}` : `${rupees(-n)} taken out of ${g.name}`, (s) => addTo(s, g.id, n)); };
  const read = (sign) => { const n = digits(other.value); if (!n) return wrong(other); other.value = ""; put(sign * n); };
  const range = h("input", { type: "range", class: "pace", "aria-label": `Monthly saving for ${g.name}`, oninput: () => {
    const now = S().goals.find((x) => x.id === g.id);
    paintDate(el, { ...now, monthly: Number(range.value) });
  }, onchange: () => store.change((s) => { s.goals.find((x) => x.id === g.id).monthly = Number(range.value); }) });
  const step = Math.max(50, 10 ** Math.max(0, String(g.monthly).length - 2) * 5);
  range.min = step; range.step = step; range.max = Math.max(step * 10, Math.ceil((g.monthly * 3) / step) * step); range.value = g.monthly || step;
  const el = h("article", { class: "goal", "data-id": g.id, vars: { "--note": look.color, "--deep": look.deep, "--p": 0 } },
    h("div", { class: "bill" }, h("div", { class: "bill-blank", "aria-hidden": "true" }, engraving(), engraving()), h("div", { class: "bill-ink", "aria-hidden": "true" }, engraving(), engraving()),
      h("div", { class: "bill-text" }, h("h2", {}, g.name), h("div", {}, h("b", { class: "g-saved" }), h("span", { class: "g-of" })))),
    h("div", { class: "goal-do" },
      h("p", { class: "g-date", style: "font-weight:650;font-size:var(--t-l);line-height:1.3" }),
      h("div", { class: "row" }, [100, 500, 1000].map((n) => h("button", { type: "button", class: "chip", onclick: () => put(n) }, `+${rupees(n)}`))),
      h("form", { class: "mini", onsubmit: (e) => { e.preventDefault(); read(1); } }, other, h("button", { type: "submit", class: "btn btn--small btn--main" }, "Add"), h("button", { type: "button", class: "btn btn--small", onclick: () => read(-1) }, "Take out")),
      h("label", { class: "slide" }, h("span", { class: "g-pace" }), range),
      h("div", {}, quiet("Delete goal", () => act(`${g.name} deleted`, (s) => { s.goals = s.goals.filter((x) => x.id !== g.id); })))));
  countTo($(".g-saved", el), m.saved(g), rupees);
  return el;
}

function paintDate(el, g) {
  const done = m.saved(g) >= g.target;
  const date = m.goalDate(g, today());
  $(".g-date", el).textContent = done ? "Fully printed. Go get it." : date ? (m.daysBetween(today(), date) > 365 * 15 ? "At this pace, more than 15 years. Try saving more each month." : `At this pace, ${dateWords(date)}.`) : "Set a monthly amount to see a date.";
  $(".g-pace", el).textContent = `Saving ${rupees(g.monthly)} a month`;
  $(".slide", el).hidden = done;
}

function paintGoal(el, g) {
  const have = m.saved(g);
  el.style.setProperty("--p", Math.min(100, (have / g.target) * 100).toFixed(1));
  countTo($(".g-saved", el), have, rupees);
  $(".g-of", el).textContent = `of ${rupees(g.target)}`;
  paintDate(el, g);
}

/* ---------- month ---------- */

let monthsBack = 0;

function monthCycle() {
  const p = S().plan.payday;
  let c = m.cycleFor(today(), p);
  for (let i = 0; i < monthsBack; i += 1) c = m.cycleFor(m.addDays(c.start, -1), p);
  return c;
}

function firstDay() {
  const s = S();
  return [s.plan.opening?.day, ...s.entries.map((e) => e.day)].filter(Boolean).sort()[0] || today();
}

function renderMonth(animate = true) {
  const s = S();
  const top = $("#monthTop");
  const chart = $("#monthChart");
  const below = $("#monthBelow");
  if (!s.plan) {
    chart.replaceChildren();
    below.replaceChildren();
    top.replaceChildren(h("div", { class: "enter" }, h("h1", { class: "huge" }, "Nothing to split yet."), h("p", { class: "lead" }, "Tell Pryzm what you get in a month and log a few spends. This page turns them into light."), h("div", { class: "row" }, h("a", { class: "btn btn--main", href: "#today" }, "Set up my month"))));
    return;
  }
  const c = monthCycle();
  const split = m.monthSplit(s, c);
  const last = m.addDays(c.end, -1);
  const label = `${dateWords(c.start)} to ${dateWords(last)}`;
  const go = (n) => { monthsBack += n; renderMonth(); };
  const facts = wrap(s, c);
  top.replaceChildren(h("div", {},
    h("div", { class: "switch" },
      h("button", { type: "button", "aria-label": "Earlier month", disabled: c.start <= firstDay(), onclick: () => go(1) }, "‹"),
      h("button", { type: "button", "aria-label": "Later month", disabled: monthsBack === 0, onclick: () => go(-1) }, "›"),
      h("span", {}, label)),
    h("h1", { class: "huge" }, `${rupees(split.spent)} spent.`),
    h("p", { class: "lead" }, split.left < 0 ? `With bills and goals, that’s ${rupees(-split.left)} more than came in.` : `${rupees(split.left)} of ${rupees(split.income)} is still yours.`),
    facts && h("div", { class: "row" }, main("Play my month", () => playMonth(facts, { name: you(), rayName: ray(), title: label, onshare: (b, said) => makePicture(b, () => wrappedStory({ w: facts, said, rayName: ray() }), "pryzm-my-month") })))));
  if (split.parts.length) drawMonth(chart, split, { animate }); else chart.replaceChildren();

  const inMonth = (d) => { const k = m.dayKey(new Date(d.decided || d.at)); return k >= c.start && k < c.end; };
  const skipped = s.decisions.filter((d) => d.status === "skipped" && inMonth(d));
  const reviewed = s.decisions.filter((d) => d.worth != null);
  const good = reviewed.filter((d) => d.worth).length;
  const inCycle = s.entries.filter((e) => e.day >= c.start && e.day < c.end).sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at);
  const days = [...new Set(inCycle.map((e) => e.day))];
  below.replaceChildren(h("div", { class: "wrap split" },
    h("div", {}, h("h2", {}, "Everything you logged"),
      days.length ? days.map((day) => h("div", { style: "margin-top:22px" }, h("h3", { style: "font-size:1.0625rem" }, dateWords(day)), h("ul", { class: "lines" }, inCycle.filter((e) => e.day === day).map(entryLine))))
        : h("p", { style: "margin-top:12px" }, "Nothing logged for this month.")),
    h("div", { class: "stack", style: "gap:36px" },
      h("div", {}, h("h2", {}, skipped.length ? `${rupees(skipped.reduce((t, d) => t + d.price, 0))} you didn’t spend` : "Things you skipped"),
        skipped.length ? h("ul", { class: "lines" }, skipped.map((d) => h("li", {}, h("span", { class: "what" }, cap(d.item)), h("span", { class: "sum" }, rupees(d.price)))))
          : h("p", { style: "margin-top:12px" }, `When ${ray()} talks you out of something, it shows up here.`)),
      reviewed.length > 0 && h("p", { style: "font-size:var(--t-l);font-weight:650;line-height:1.35" }, `${good} of the ${plural(reviewed.length, "thing")} you bought ${reviewed.length === 1 ? "was" : "were"} worth it, by your own count.`),
      split.spent > 0 && h("div", {}, h("h2", {}, "Share your month"), h("p", { style: "margin:10px 0 16px" }, "A story-sized picture with percentages only. No amounts."),
        btn("Make a story", (e) => makePicture(e.currentTarget, () => monthStory({ split, label }), "pryzm-month"), "btn--main")))));
}

/* ---------- a friend is asking ---------- */

let askFan;
function renderAsk(code) {
  const q = m.decodeAsk(code);
  if (!q) { location.replace("#check"); return; }
  askFan ||= new Fan($("#askFan"));
  askFan.set(q.price);
  askFan.mood();
  $("#view-ask .plane").dataset.stage = "full";
  const reply = (word, mood, color) => {
    $("#view-ask .plane").dataset.stage = "small";
    scrollTo(0, 0);
    askFan.mood(mood);
    ground(color, askFan.ray);
    const text = `${word} the ${m.bare(q.item)} (${rupees(q.price)}). My honest answer, via ${SITE}`;
    $("#askTop").replaceChildren(h("div", { class: "enter" }, h("h1", { class: "huge" }, "Now tell them."), h("p", { class: "lead" }, `“${text}”`),
      h("div", { class: "row" }, h("a", { class: "btn btn--main", href: `https://wa.me/?text=${encodeURIComponent(text)}`, target: "_blank", rel: "noopener" }, "Send on WhatsApp"),
        btn("Copy it", async () => { try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Your browser blocked copying. Select the text instead."); } }),
        h("a", { class: "btn", href: "#check" }, "Check something of mine"))));
  };
  $("#askTop").replaceChildren(h("div", { class: "enter" },
    h("h1", { class: "huge ask" }, `Your friend wants to buy ${q.item} for ${rupees(q.price)}. Should they?`),
    h("p", { class: "lead" }, `That’s ${pocketWords(q.price)} out of their pocket.`),
    h("div", { class: "row" }, main("Buy it", () => reply("Buy", "buy", "aqua")), btn("Wait on it", () => reply("Wait on", "wait", "marigold")), btn("Skip it", () => reply("Skip", "skip", "pink")))));
}

let oweFan;
function renderOwe(code) {
  const q = decodeOwe(code);
  if (!q) { location.replace("#check"); return; }
  oweFan ||= new Fan($("#oweFan"));
  oweFan.set(q.amount);
  $("#oweTop").replaceChildren(oweScreen(q, toast));
}

/* ---------- settings ---------- */

function welcome(state) {
  if (!state?.profile) return;
  toast(you() ? `Welcome back, ${you()}` : "You’re signed in");
  rayOnScreen()?.closest(".fan") && setTimeout(() => todayFan.root.offsetWidth && todayFan.say(`${you() || "Hey"}! You’re back.`), 700);
}

function openSettings() {
  const s = S();
  const box = $("#settings");
  const p = s.plan;
  const close = () => box.close();
  const field = (label, control) => h("label", { class: "field" }, label, control);
  const kids = [h("div", { class: "panel-top" }, h("h2", { id: "settingsTitle" }, "Settings"), h("button", { type: "button", class: "x", "aria-label": "Close settings", onclick: close }, "×"))];

  if (hasCloud) {
    const a = account();
    kids.push(h("h3", {}, "Account"), h("p", {}, a.on ? `${a.email}. ${statusLine()}` : "Sign in and your Pryzm follows you to every phone."),
      h("div", { class: "row" }, a.on ? btn("Manage account", () => { close(); openAccount(); }, "btn--small") : [btn("Create an account", () => { close(); openAccount({ isNew: true, onin: welcome }); }, "btn--small btn--main"), btn("Sign in", () => { close(); openAccount({ onin: welcome }); }, "btn--small")]));
  }
  kids.push(h("h3", {}, you() ? `${you()} and ${ray()}` : `You and ${ray()}`), h("p", {}, `Your name, what you do, what tempts you, and how ${ray()} looks.`),
    h("div", { class: "row" }, h("a", { class: "btn btn--small", href: "#hello", onclick: close }, you() ? "Change these" : "Make it yours"), btn("Play the opening again", () => { close(); playAgain(you()); }, "btn--small")));

  if (p) {
    const income = h("input", { inputmode: "numeric", value: p.income });
    const day = h("select", {}, Array.from({ length: 31 }, (_, i) => h("option", { value: i + 1, selected: i + 1 === p.payday }, ordinal(i + 1))));
    const list = h("ul", { class: "bills" });
    const rows = billRows(list, p.bills);
    const have = h("input", { inputmode: "numeric", placeholder: String(Math.max(0, m.daily(s, today()).leftCycle)) });
    kids.push(
      h("form", { onsubmit: (e) => {
        e.preventDefault();
        if (!digits(income.value)) return wrong(income);
        act("Month updated", (x) => { Object.assign(x.plan, { income: digits(income.value), payday: Number(day.value), bills: rows.read() }); });
        close();
      } }, h("h3", {}, "Your month"), h("div", { class: "fields" }, field("Money each month (₹)", income), field("Arrives around the", day), h("div", { class: "field" }, "Bills every month", list, h("div", { class: "row", style: "margin-top:8px" }, h("button", { type: "button", class: "chip", onclick: () => rows.add(undefined, true) }, "Add a bill")))),
      h("div", { class: "row" }, h("button", { class: "btn btn--small btn--main", type: "submit" }, "Save changes"))),
      h("form", { onsubmit: (e) => {
        e.preventDefault();
        if (!have.value.trim()) return wrong(have);
        act("Fixed. The daily number starts from there.", (x) => { x.plan.opening = { day: today(), at: Date.now(), amount: digits(have.value) }; });
        close();
      } }, h("h3", {}, "Lost track?"), h("p", {}, "Tell Pryzm what you really have left to spend this month and it will start again from there."), h("div", { class: "fields" }, field("I have (₹)", have)), h("div", { class: "row" }, h("button", { class: "btn btn--small", type: "submit" }, "Fix the number"))));
  } else {
    kids.push(h("h3", {}, "Your month"), h("p", {}, "Not set up yet."), h("div", { class: "row" }, h("a", { class: "btn btn--small btn--main", href: "#today", onclick: close }, "Set up my month")));
  }

  const loudness = h("select", { "aria-label": "How loud Chillar is", onchange: () => { const m2 = loudness.value; close(); setChillar(m2); } }, [["loud", "Yells when something’s worth yelling about"], ["quiet", "Only speaks when tapped"], ["off", "Hidden (rude)"]].map(([v, t]) => h("option", { value: v, selected: v === chillarMode() }, t)));
  kids.push(h("h3", {}, "Chillar"), h("p", {}, "The loud flying coin. Tap him to ask about your money or log a spend from any page. The coin in the top bar hides him or brings him back."), h("div", { class: "fields" }, h("div", { class: "field" }, loudness)), h("div", { class: "row" }, btn("Give me the tour", () => { close(); startTour(); }, "btn--small")));

  const file = h("input", { type: "file", accept: "application/json,.json", class: "sr", tabindex: -1, "aria-hidden": "true", onchange: async () => {
    try {
      const raw = JSON.parse(await file.files[0].text());
      if (raw?.v !== 2) throw new Error("not a Pryzm backup");
      const before = store.snapshot();
      store.replaceAll(raw);
      toast("Backup opened", () => store.replaceAll(before));
      close();
    } catch { toast("That file isn’t a Pryzm backup"); }
  } });
  kids.push(h("h3", {}, "Your data"), h("p", {}, account().on ? "Saved in this browser and in your account." : "It lives only in this browser. Keep a backup if it matters to you."),
    h("div", { class: "row" },
      btn("Download a backup", () => saveFile(new Blob([JSON.stringify(s)], { type: "application/json" }), `pryzm-backup-${today()}.json`), "btn--small"),
      btn("Open a backup", () => file.click(), "btn--small"),
      btn("Spreadsheet of spends", downloadSheet, "btn--small")), file,
    h("div", { class: "row" }, quiet("Erase everything", (e) => {
      const b = e.currentTarget;
      if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = account().on ? "Tap again to erase it all, on every phone" : "Tap again to erase everything for good"; return; }
      close();
      store.erase();
      Object.assign(check, { step: "price", ...example() });
      toast("Everything has been erased");
    })),
    h("h3", {}, "Keep it handy"), h("p", {}, "In your browser’s menu, choose “Add to Home Screen”. Pryzm then opens like an app and works offline."),
    h("h3", {}, "Tell us something"), h("p", {}, h("a", { href: "mailto:thepryzm.helpline@gmail.com?subject=Pryzm%20feedback" }, "thepryzm.helpline@gmail.com")));
  box.replaceChildren(...kids);
  box.showModal();
}

function downloadSheet() {
  const rows = S().entries.map((e) => [e.day, e.name, e.kind === "income" ? "Money in" : m.CATS[e.cat], e.kind === "income" ? e.amount : -e.amount]);
  // A leading quote stops spreadsheet apps from running a name as a formula.
  const cell = (v) => (typeof v === "number" ? v : `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`);
  saveFile(new Blob([`\ufeffDate,What,Category,Amount\n${rows.map((r) => r.map(cell).join()).join("\n")}`], { type: "text/csv" }), `pryzm-${today()}.csv`);
}

/* ---------- moving between pages ---------- */

const OLD_LINKS = { dashboard: "today", onboard: "today", "buy-check": "check", home: "check", legal: "privacy" };
let view = null;
let goingTo = "";

function leaveHello(how) {
  if (how === "back") setTimeout(() => welcome(S()), 900);
  const next = S().plan ? "today" : "check";
  Object.assign(check, { step: "price", ...example() });
  showPrice();
  history.replaceState(null, "", `#${goingTo && goingTo !== "hello" ? goingTo : next}`);
  goingTo = "";
  route();
}

function route() {
  let name = location.hash.slice(1);
  let code = null;
  if (name.startsWith("ask=")) { code = name.slice(4); name = "ask"; }
  if (name.startsWith("owe=")) { code = name.slice(4); name = "owe"; }
  if (name.startsWith("carry=")) {
    const got = arrive(name.slice(6));
    name = "today";
    history.replaceState(null, "", "#today");
    setTimeout(() => toast({ ok: "Everything came with you", busy: "This browser already has a Pryzm, so the link was left out", bad: "That link was incomplete. Copy it again." }[got]), 600);
  }
  name = OLD_LINKS[name] || name;
  // New here: Ray says hello first, then you land where you were going.
  const isNew = !S().profile;
  if (isNew && !["ask", "owe", "privacy"].includes(name)) { if (name !== "hello") goingTo = name; name = "hello"; }
  if (!["hello", "check", "today", "goals", "month", "ask", "owe", "privacy"].includes(name)) name = view || (S().plan && !name ? "today" : "check");
  const moved = view !== name;
  view = name;
  document.body.dataset.view = name;
  document.querySelectorAll(".view").forEach((v) => { v.hidden = v.id !== `view-${name}`; });
  document.querySelectorAll("[data-tab]").forEach((a) => (a.dataset.tab === name ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  document.title = { hello: "Meet Ray | Pryzm", check: "Should I buy this? Pryzm helps you decide", today: "Today | Pryzm", goals: "Goals | Pryzm", month: "Month | Pryzm", ask: "A friend needs your opinion | Pryzm", owe: "Your share | Pryzm", privacy: "Privacy and terms | Pryzm" }[name];
  if (moved) {
    scrollTo(0, 0);
    const v = $(`#view-${name}`);
    v.classList.remove("is-arriving"); void v.offsetWidth; v.classList.add("is-arriving");
  }
  if (name === "check") {
    if (moved && check.step !== "price" && check.step !== "verdict") restart(example().item, example().price);
    else ground(check.step === "verdict" ? { buy: "aqua", wait: "marigold", skip: "pink" }[check.result.verdict] : "marigold", null, { how: moved ? "fly" : "fade" });
  } else if (name === "hello") {
    $("#skipHello").textContent = !isNew && !S().profile.skipped ? "Cancel" : "Skip setup";
    if (moved) startHello({ edit: !isNew && !S().profile.skipped, onDone: leaveHello });
  } else ground({ today: "aqua", goals: "lavender", month: "ink", ask: "marigold", owe: "aqua", privacy: "paper" }[name], null, { how: moved ? "fly" : "fade" });
  if (name === "ask") renderAsk(code);
  if (name === "owe") renderOwe(code);
  render(moved);
  if (moved) {
    // Fields can't be measured while their page is hidden, so size them now that it shows.
    document.querySelectorAll(`#view-${name} .blank`).forEach(grow);
    visit(name);
  }
}

const rayOnScreen = () => [...document.querySelectorAll(".fan .ray")].find((r) => r.getBoundingClientRect().width);

function render(moved = false) {
  badge();
  if (view !== "hello") {
    const look = S().profile?.ray;
    dressRay(look);
    if (world.ready && (world.look.color !== rayLook().color || world.look.wear !== rayLook().wear)) world.dress(rayLook());
  }
  if (view === "check") renderCheckBelow();
  if (view === "today") renderToday();
  if (view === "goals") {
    renderGoals();
    const more = whatIf(act);
    $("#whatIf").hidden = !more;
    $("#whatIf").replaceChildren(...(more ? [more] : []));
  }
  if (view === "month") { if (moved === true) monthsBack = 0; renderMonth(moved === true); }
}

/* ---------- start ---------- */

printRosette();
dressRay(S().profile?.ray);
$("#brandRay").append(drawRay());
$("#openSettings").before(chillarButton(), soundButton());
// The sky takes a moment to load; the page works without it, and it settles in behind.
world.start($("#world")).then(() => {
  world.dress(rayLook());
  world.stay(document.documentElement.classList.contains("in-sky") ? $("#sky").dataset.time : place());
  document.documentElement.classList.add("has-world");
}).catch(() => {});
checkFan = new Fan($("#checkFan"));
todayFan = new Fan($("#todayFan"));
showPrice();
store.onChange(() => {
  if (!S().profile && view !== "hello") { route(); return; }
  if (!S().plan) { $("#todayTop").replaceChildren(); lastLeft = null; }
  if (!S().goals.length) $("#goalsTop").replaceChildren();
  render();
});
$("#openSettings").addEventListener("click", openSettings);
$("#skipHello").addEventListener("click", skipHello);
$("#card").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$("#account").addEventListener("click", (e) => { if (e.target === e.currentTarget && !e.currentTarget.classList.contains("is-busy")) e.currentTarget.close(); });
document.querySelectorAll("[data-cloud]").forEach((el) => { el.hidden = (el.dataset.cloud === "yes") !== hasCloud; });
onCloud(() => { $("#footSay").textContent = account().on ? "Saved in this browser and in your account." : "Pryzm keeps everything in this browser."; });
resume();
$("#settings").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
addEventListener("hashchange", route);
route();
document.documentElement.classList.add("ready");
startChillar(view, {
  log: logText,
  tell: toast,
  settings: () => openSettings(),
  undo: (id) => act("Removed", (s) => { s.entries = s.entries.filter((e) => e.id !== id); }),
  edit: (id, amount) => act("Changed", (s) => { s.entries.find((e) => e.id === id).amount = amount; }),
  save: (id, amount) => { cheer(id, amount); act(`${rupees(amount)} added`, (s) => addTo(s, id, amount)); },
  ray: ({ item, price }) => { Object.assign(check, { step: "price", item, price, q: 0, answers: {}, result: null }); showPrice(); location.hash = "check"; },
  goal: ({ name, target }) => { goalDraft = { name, target }; addingGoal = true; $("#goalsTop").replaceChildren(); if (view === "goals") renderGoals(); else location.hash = "goals"; },
});
if (S().profile && !S().profile.skipped && ["today", "check", "goals", "month"].includes(view)) sayHello(you(), rayOnScreen);
document.fonts.ready.then(() => document.querySelectorAll(".blank").forEach(grow));

let width = innerWidth;
addEventListener("resize", () => {
  if (innerWidth === width) return;
  width = innerWidth;
  document.querySelectorAll(".blank").forEach(grow);
  if (view === "month" && S().plan) renderMonth(false);
  introChart?.();
});

// Coming back to an open tab on a new day should show the new day.
let shown = today();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  if (shown !== today()) { shown = today(); lastLeft = null; }
  render();
});

if ("serviceWorker" in navigator && isSecureContext) navigator.serviceWorker.register("/sw.js").catch(() => {});
