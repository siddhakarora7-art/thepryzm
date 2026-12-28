import test from "node:test";
import assert from "node:assert/strict";
import * as m from "../js/money.js";

const plan = (over = {}) => ({ income: 10000, payday: 1, bills: [], opening: null, ...over });
const state = (over = {}) => ({ plan: plan(), entries: [], goals: [], decisions: [], quiet: [], ...over });
const spend = (day, amount, over = {}) => ({ id: day + amount, kind: "spend", name: "x", cat: "other", amount, day, at: Date.parse(day + "T12:00:00"), ...over });

test("a price breaks into the fewest notes and coins", () => {
  assert.deepEqual(m.breakInto(1899), [500, 500, 500, 200, 100, 50, 20, 20, 5, 2, 2]);
  assert.deepEqual(m.breakInto(0), []);
  assert.equal(m.breakInto(79900).length, 159 + 2);
});

test("rupees uses Indian grouping and a real minus sign", () => {
  assert.equal(m.rupees(150000), "₹1,50,000");
  assert.equal(m.rupees(-80), "−₹80");
});

test("cycle runs payday to payday, across year ends and short months", () => {
  assert.deepEqual(m.cycleFor("2026-12-28", 1), { start: "2026-12-01", end: "2027-01-01" });
  assert.deepEqual(m.cycleFor("2027-01-03", 25), { start: "2026-12-25", end: "2027-01-25" });
  assert.deepEqual(m.cycleFor("2027-02-28", 31), { start: "2027-02-28", end: "2027-03-31" });
  assert.deepEqual(m.cycleFor("2027-02-10", 31), { start: "2027-01-31", end: "2027-02-28" });
  assert.deepEqual(m.cycleFor("2027-03-01", 1), { start: "2027-03-01", end: "2027-04-01" });
});

test("daily money is what is left after bills and goals, over the days remaining", () => {
  const s = state({ plan: plan({ income: 10000, bills: [{ name: "Rent", amount: 3000 }] }), goals: [{ target: 5000, monthly: 900, deposits: [] }] });
  const d = m.daily(s, "2027-04-01"); // 30 day month
  assert.equal(d.daysLeft, 30);
  assert.equal(d.forToday, Math.floor(6100 / 30));
});

test("spending today lowers today, not yesterday's share; tomorrow is recalculated", () => {
  const s = state({ entries: [spend("2027-04-01", 1000), spend("2027-04-02", 100)] });
  const d = m.daily(s, "2027-04-02");
  assert.equal(d.forToday, Math.floor(9000 / 29));
  assert.equal(d.leftToday, Math.floor(9000 / 29) - 100);
  assert.equal(d.tomorrow, Math.floor(8900 / 28));
});

test("overspending the whole month never shows negative daily money", () => {
  const s = state({ entries: [spend("2027-04-01", 12000)] });
  const d = m.daily(s, "2027-04-02");
  assert.equal(d.forToday, 0);
  assert.equal(d.leftCycle, -2000);
});

test("extra income raises the daily number", () => {
  const s = state({ entries: [spend("2027-04-01", 2900, { kind: "income" })] });
  assert.equal(m.daily(s, "2027-04-02").forToday, Math.floor(12900 / 29));
});

test("joining mid-month uses what is left now, and ignores older entries", () => {
  const at = Date.parse("2027-04-20T10:00:00");
  const s = state({
    plan: plan({ bills: [{ name: "Rent", amount: 3000 }], opening: { day: "2027-04-20", at, amount: 2200 } }),
    entries: [spend("2027-04-10", 5000), spend("2027-04-20", 200, { at: at + 1000 }), spend("2027-04-19", 60, { at: at + 2000 })],
  });
  const d = m.daily(s, "2027-04-20");
  assert.equal(d.daysLeft, 11);
  assert.equal(d.forToday, 200);
  assert.equal(d.leftToday, 0);
  // next cycle goes back to the full plan
  assert.equal(m.daily(s, "2027-05-01").forToday, Math.floor(7000 / 31));
});

test("goal money is reserved once: a deposit counts against the plan before eating daily money", () => {
  const goals = [{ target: 5000, monthly: 900, deposits: [{ amount: 500, day: "2027-04-01" }] }];
  assert.equal(m.daily(state({ goals }), "2027-04-01").reserved, 900);
  goals[0].deposits.push({ amount: 1000, day: "2027-04-01" });
  assert.equal(m.daily(state({ goals }), "2027-04-01").reserved, 1500);
});

test("a goal never reserves more than it still needs", () => {
  const goals = [{ target: 1000, monthly: 900, deposits: [{ amount: 800, day: "2027-02-01" }] }];
  assert.equal(m.daily(state({ goals }), "2027-04-01").reserved, 200);
});

test("quick add reads the way people type", () => {
  const p = (t) => { const r = m.parseQuick(t); return r && [r.kind, r.name, r.amount, r.offset]; };
  assert.deepEqual(p("chai 20"), ["spend", "Chai", 20, 0]);
  assert.deepEqual(p("20 chai"), ["spend", "Chai", 20, 0]);
  assert.deepEqual(p("₹1,200 shoes"), ["spend", "Shoes", 1200, 0]);
  assert.deepEqual(p("rs 60 auto"), ["spend", "Auto", 60, 0]);
  assert.deepEqual(p("shoes 1.5k"), ["spend", "Shoes", 1500, 0]);
  assert.deepEqual(p("7up 40"), ["spend", "7up", 40, 0]);
  assert.deepEqual(p("+500 papa"), ["income", "Papa", 500, 0]);
  assert.deepEqual(p("yesterday auto 60"), ["spend", "Auto", 60, -1]);
  assert.deepEqual(p("45"), ["spend", "Something", 45, 0]);
  assert.equal(m.parseQuick("chai"), null);
  assert.equal(m.parseQuick("chai 0"), null);
  assert.equal(m.parseQuick(""), null);
});

test("categories are guessed from everyday words", () => {
  assert.equal(m.guessCat("Chai"), "food");
  assert.equal(m.guessCat("Rapido to college"), "travel");
  assert.equal(m.guessCat("Xerox notes"), "study");
  assert.equal(m.guessCat("Movie"), "fun");
  assert.equal(m.guessCat("Scarf"), "shopping");
  assert.equal(m.guessCat("Papa"), "other");
});

const answers = (use, have, since, why) => ({ use, have, since, why });
test("verdicts match common sense", () => {
  const j = (price, a, ctx = {}) => m.judge({ price, answers: a, income: 10000, available: 6000, decisions: [], ...ctx }).verdict;
  assert.equal(j(400, answers("daily", "none", "month", "need")), "buy");
  assert.equal(j(1899, answers("few", "works", "now", "ad")), "skip");
  assert.equal(j(1899, answers("weekly", "none", "now", "sale")), "wait");
  assert.equal(j(9000, answers("daily", "none", "month", "need")), "wait", "never 'buy' when it costs more than is left");
  assert.equal(j(800, answers("once", "none", "month", "friends")), "buy", "a planned memory is allowed");
});

test("every verdict explains itself, and past regret counts", () => {
  const decisions = [1, 2, 3].map((i) => ({ id: i, status: "bought", answers: { why: "ad" }, worth: i === 1 }));
  const r = m.judge({ price: 1899, answers: answers("weekly", "none", "week", "ad"), income: 10000, available: 6000, decisions });
  assert.ok(r.reasons.length >= 3);
  assert.ok(r.reasons.some((x) => /2 of the last 3/.test(x.text)));
});

test("bigger prices earn longer waits", () => {
  assert.equal(m.waitDaysFor(150, 10000), 1);
  assert.equal(m.waitDaysFor(1000, 10000), 3);
  assert.equal(m.waitDaysFor(5000, 10000), 7);
  assert.equal(m.waitDaysFor(5000, 0), 3);
});

test("goal dates come from real savings and pace", () => {
  const g = { target: 6000, monthly: 1000, deposits: [{ amount: 3000, day: "2027-01-01" }] };
  assert.equal(m.saved(g), 3000);
  assert.equal(m.goalDate(g, "2027-01-01"), m.addDays("2027-01-01", Math.ceil(3 * 30.44)));
  assert.equal(m.goalDelay(g, 500), 16);
  assert.equal(m.goalDate({ ...g, monthly: 0 }, "2027-01-01"), null);
});

test("logging streak counts quiet days and survives an unlogged today", () => {
  const s = state({ entries: [spend("2027-04-08", 10), spend("2027-04-10", 10)], quiet: ["2027-04-09"] });
  assert.equal(m.streak(s, "2027-04-10"), 3);
  assert.equal(m.streak(s, "2027-04-11"), 3);
  assert.equal(m.streak(s, "2027-04-12"), 0);
});

test("a shared question survives the link, and junk does not", () => {
  const q = { item: "Mom's जूते & <b>", price: 1899 };
  assert.deepEqual(m.decodeAsk(m.encodeAsk(q)), q);
  assert.equal(m.decodeAsk("%%%"), null);
  assert.equal(m.decodeAsk(m.encodeAsk({ item: "x", price: -4 })), null);
  assert.equal(m.decodeAsk(m.encodeAsk({ item: "x".repeat(500), price: 5 })).item.length, 40);
});

test("the old app's plan and goals carry over, its padded history does not", () => {
  const s = m.fromOldState({ setupComplete: true, income: 12000, goals: [{ id: "a", name: "MacBook", cost: 45000, monthly: 2400 }], scans: [{ item: "x" }] }, "2027-04-10");
  assert.equal(s.plan, null);
  assert.equal(s.hint.income, 12000);
  assert.deepEqual(s.goals.map((g) => [g.name, g.target, g.monthly, m.saved(g)]), [["MacBook", 45000, 2400, 0]]);
  assert.equal(s.decisions.length, 0);
  assert.equal(m.fromOldState({ setupComplete: false, income: 10000 }, "2027-04-10"), null);
});

test("month split adds up to the money that came in", () => {
  const s = state({
    plan: plan({ bills: [{ name: "Rent", amount: 3000 }] }),
    goals: [{ target: 5000, monthly: 500, deposits: [{ amount: 500, day: "2027-04-02" }] }],
    entries: [spend("2027-04-02", 700, { cat: "food" }), spend("2027-04-03", 300, { cat: "travel" }), spend("2027-03-20", 999, { cat: "food" })],
  });
  const split = m.monthSplit(s, m.cycleFor("2027-04-10", 1));
  assert.equal(split.total, 10000);
  assert.equal(split.parts.reduce((a, p) => a + p.amount, 0), 10000);
  assert.equal(split.parts.find((p) => p.key === "food").amount, 700);
  assert.equal(split.spent, 1000);
});

test("money saved before the goal was added never eats into this month", () => {
  const goals = [{ target: 45000, monthly: 3000, deposits: [{ amount: 14500, day: "2027-04-01", already: true }] }];
  const s = state({ goals });
  assert.equal(m.saved(goals[0]), 14500);
  assert.equal(m.daily(s, "2027-04-01").reserved, 3000);
  goals[0].deposits.push({ amount: 1000, day: "2027-04-02" });
  assert.equal(m.daily(s, "2027-04-02").reserved, 3000);
});

test("when it costs more than is left, wait for the next money to arrive", () => {
  const ctx = { price: 9000, answers: answers("daily", "none", "month", "need"), income: 10000, available: 6000, decisions: [], daysToMoney: 12 };
  assert.equal(m.judge(ctx).waitDays, 12);
  assert.equal(m.judge({ ...ctx, price: 400 }).waitDays, 3);
  assert.match(m.judge({ ...ctx, available: 0 }).reasons.at(-1).text, /nothing left/);
});

test("item names read naturally after 'the'", () => {
  assert.equal(m.bare("a DSLR camera"), "DSLR camera");
  assert.equal(m.bare("The  jacket"), "jacket");
  assert.equal(m.bare("Sneakers"), "sneakers");
  assert.equal(m.bare("PS5"), "PS5");
  assert.equal(m.bare("an"), "an");
});

test("suggestions fit the person's life, and fall back when it is unknown", () => {
  assert.ok(m.lifeOf("student").bills.includes("Mess"));
  assert.ok(m.lifeOf("work").bills.includes("EMI"));
  assert.deepEqual(m.lifeOf(undefined), m.lifeOf("between"));
  for (const k of Object.keys(m.LIVES)) for (const c of m.LIVES[k].chips) assert.ok(m.parseQuick(c), c);
  assert.equal(m.exampleFor(["gadgets"]).item, "headphones");
  assert.equal(m.exampleFor([]).item, "headphones");
});

test("a weak spot is recognised by what it is, or by what set it off", () => {
  assert.equal(m.weakHit(["clothes"], "White sneakers", "need"), "clothes and shoes");
  assert.equal(m.weakHit(["reels"], "lamp", "ad"), "things you see in reels");
  assert.equal(m.weakHit(["sales"], "lamp", "sale"), "sales");
  assert.equal(m.weakHit(["clothes"], "lamp", "need"), null);
  assert.equal(m.weakHit(undefined, "lamp", "need"), null);
});

test("a weak spot counts against buying, and says so", () => {
  const ctx = { price: 1500, answers: answers("weekly", "none", "week", "friends"), income: 10000, available: 9000, decisions: [] };
  const plain = m.judge(ctx);
  const known = m.judge({ ...ctx, weak: "clothes and shoes" });
  assert.equal(known.score, plain.score - 1);
  assert.ok(known.reasons.some((r) => !r.good && /You said clothes and shoes get you/.test(r.text)));
});

test("greetings follow the clock and never leave a dangling comma", () => {
  assert.equal(m.greeting("Sid", 8), "Good morning, Sid.");
  assert.equal(m.greeting("Sid", 14), "Good afternoon, Sid.");
  assert.equal(m.greeting("Sid", 22), "Good evening, Sid.");
  assert.equal(m.greeting("Sid", 2), "Still up, Sid?");
  assert.equal(m.greeting("", 8), "Good morning.");
  assert.equal(m.greeting("", 2), "Still up?");
});

test("names from the first version carry over", () => {
  const s = m.fromOldState({ setupComplete: true, income: 12000, userName: "Sid", agentName: "Zed", goals: [] }, "2027-04-10");
  assert.equal(s.hint.name, "Sid");
  assert.equal(s.hint.ray, "Zed");
});
