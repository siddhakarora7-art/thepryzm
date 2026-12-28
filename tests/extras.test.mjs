import test from "node:test";
import assert from "node:assert/strict";
import * as x from "../js/extras.js";
import * as m from "../js/money.js";

const T = "2027-04-10";
const base = (o = {}) => ({ plan: { income: 9000, payday: 1, bills: [], opening: null }, profile: { weak: ["clothes"] }, entries: [], goals: [], decisions: [], quiet: [], splits: [], dares: [], ...o });
const e = (day, name, amount, cat = m.guessCat(name)) => ({ id: day + name + amount, kind: "spend", name, amount, cat, day, at: Date.parse(day + "T12:00:00") });
const plus = (n) => m.addDays(T, n);

test("a split reads like a message", () => {
  const p = (t) => { const r = x.parseSplit(t); return r && [r.name, r.total, r.who]; };
  assert.deepEqual(p("pizza 840 with rahul, aman and priya"), ["Pizza", 840, ["Rahul", "Aman", "Priya"]]);
  assert.deepEqual(p("840 cab with Neha & me"), ["Cab", 840, ["Neha"]]);
  assert.equal(p("chai 20"), null);
  assert.equal(p("lunch with rahul"), null);
  assert.equal(p("gum 1 with rahul"), null);
});

test("shares always add back to the bill", () => {
  for (const [t, n] of [[840, 3], [100, 2], [1001, 6], [7, 4]]) { const s = x.shares(t, n); assert.equal(s.each * n + s.mine, t); assert.ok(s.mine >= s.each); }
});

test("money friends owe is set aside, then comes back when they pay", () => {
  const split = { id: "s", name: "Pizza", total: 840, day: T, at: 1, people: [{ name: "A", share: 210 }, { name: "B", share: 210 }, { name: "C", share: 210 }] };
  const s = base({ entries: [e(T, "Pizza", 210)], splits: [split] });
  assert.equal(m.daily(s, T).leftCycle, 9000 - 840);
  assert.equal(m.daily(s, T).lent, 630);
  split.people[0].paid = true;
  assert.equal(m.daily(s, T).leftCycle, 9000 - 630);
  const month = m.monthSplit(s, m.cycleFor(T, 1));
  assert.equal(month.parts.reduce((t, p) => t + p.amount, 0), 9000);
  assert.equal(month.parts.find((p) => p.key === "lent").amount, 420);
});

test("UPI ids and links are checked, and odd ones are dropped", () => {
  assert.ok(x.isUpi("sid.k-1@okaxis"));
  for (const bad of ["sid", "sid@", "@ok", "sid@ok axis", "a@b&am=9", "javascript:x@y("]) assert.equal(x.isUpi(bad), false, bad);
  assert.equal(x.upiLink({ upi: "sid@okaxis", from: "Sid & co", amount: 210, item: "Pizza & coke" }), "upi://pay?pa=sid@okaxis&pn=Sid%20%26%20co&am=210.00&cu=INR&tn=Pizza%20%26%20coke");
  const q = { from: "Sid", item: "पिज़्ज़ा", amount: 210, upi: "sid@okaxis" };
  assert.deepEqual(x.decodeOwe(x.encodeOwe(q)), q);
  assert.equal(x.decodeOwe(x.encodeOwe({ ...q, upi: "evil&x=1" })).upi, "");
  assert.equal(x.decodeOwe(x.encodeOwe({ ...q, amount: 50000 })), null);
  assert.equal(x.decodeOwe("nonsense!"), null);
});

test("dares are won only by days that are over and logged", () => {
  const d = { key: "weak", weak: "clothes", start: T };
  const fine = [e(T, "Chai", 20), e(plus(1), "Auto", 60)];
  assert.equal(x.dareState(d, base({ entries: fine }), plus(1)).status, "on");
  assert.equal(x.dareState(d, base({ entries: fine }), plus(3)).why, "missed");
  assert.equal(x.dareState(d, base({ entries: fine, quiet: [plus(2)] }), plus(3)).status, "won");
  assert.equal(x.dareState(d, base({ entries: [...fine, e(plus(1), "White sneakers", 2000)] }), plus(1)).status, "lost");
});

test("the number, ₹100 and nothing dares judge the right days", () => {
  assert.equal(x.dareState({ key: "under", start: T }, base({ entries: [e(T, "Chai", 20), e(plus(1), "Chai", 20), e(plus(2), "Chai", 20)] }), plus(3)).status, "won");
  assert.equal(x.dareState({ key: "under", start: T }, base({ entries: [e(T, "Shoes", 4000)] }), T).status, "lost");
  assert.equal(x.dareState({ key: "hundred", start: T }, base({ entries: [e(T, "Lunch", 90)] }), plus(1)).status, "won");
  assert.equal(x.dareState({ key: "hundred", start: T }, base({ entries: [e(T, "Lunch", 101)] }), T).status, "lost");
  assert.equal(x.dareState({ key: "zero", start: T }, base({ quiet: [T] }), plus(1)).status, "won");
  assert.equal(x.dareState({ key: "homefood", start: T }, base({ entries: [e(T, "Zomato", 250)] }), T).status, "lost");
});

test("three different dares are dealt, the weak spot first, the same all day", () => {
  const a = x.dealDares(base(), T);
  assert.equal(a.length, 3);
  assert.equal(a[0].weak, "clothes");
  assert.equal(new Set(a.map((d) => d.key)).size, 3);
  assert.deepEqual(a, x.dealDares(base(), T));
  assert.ok(x.dealDares(base({ plan: null, profile: null }), T).every((d) => d.key !== "under" && x.dareText(d)));
});

test("prizes unlock as dares are won", () => {
  const won = (n) => base({ dares: Array.from({ length: n }, (_, i) => ({ id: String(i), status: "won" })) });
  assert.equal(x.lockedUntil("wear", "crown", won(0)), 1);
  assert.equal(x.lockedUntil("wear", "crown", won(1)), 0);
  assert.equal(x.lockedUntil("wear", "cap", won(0)), 0);
  assert.equal(x.nextPrize(won(1)).key, "helmet");
  assert.equal(x.nextPrize(won(9)), null);
});

test("the month story tells the truth, and stays quiet with too little to say", () => {
  const c = m.cycleFor(T, 1);
  assert.equal(x.wrap(base({ entries: [e(T, "Chai", 20)] }), c), null);
  const entries = [0, 1, 2, 3].map((i) => e(plus(-i), "Chai", 20)).concat(e(T, "chai", 20), e(T, "Movie", 400), e("2027-03-10", "Rent", 9999));
  const w = x.wrap(base({ entries, quiet: [plus(-6), T] }), c);
  assert.equal(w.total, 500);
  assert.equal(w.top.key, "fun");
  assert.deepEqual([w.often.name, w.often.times], ["Chai", 5]);
  assert.equal(w.biggest.name, "Movie");
  assert.equal(w.quiet, 1);
  assert.ok(x.roast(w).length > 5);
});

test("what if uses real habits and moves real dates", () => {
  const entries = Array.from({ length: 10 }, (_, i) => e(plus(-i), "Coffee", 120)).concat(e(T, "Shoes", 3000));
  const [h] = x.habits(base({ entries }), T);
  assert.deepEqual([h.name, h.each, h.week], ["Coffee", 120, 7]);
  assert.equal(x.habits(base({ entries }), T).length, 1);
  assert.deepEqual(x.saveBySkipping(120, 3), { month: 1560, year: 18720 });
  const goal = { target: 12000, monthly: 1500, deposits: [] };
  assert.equal(x.sooner(goal, 1500), m.daysBetween("2027-01-01", m.goalDate(goal, "2027-01-01")) - m.daysBetween("2027-01-01", m.goalDate({ ...goal, monthly: 3000 }, "2027-01-01")));
  assert.equal(x.sooner({ ...goal, target: 0 }, 100), 0);
});

test("a dare never starts on a day that is already lost", () => {
  const spent = base({ entries: [e(T, "Lunch", 300)] });
  assert.equal(x.startDay({ key: "hundred" }, spent, T, 9), plus(1));
  assert.equal(x.startDay({ key: "hundred" }, base(), T, 9), T);
  assert.equal(x.startDay({ key: "hundred" }, base(), T, 20), plus(1));
  assert.equal(x.startDay({ key: "log" }, spent, T, 20), T);
  assert.equal(x.dareState({ key: "hundred", start: plus(1) }, spent, T).status, "on");
});

test("an ordinary lunch or coffee is not a food order", () => {
  const d = { key: "weak", weak: "food", start: T };
  assert.equal(x.dareState(d, base({ entries: [e(T, "Lunch", 80), e(T, "Coffee", 60)] }), T).status, "on");
  assert.equal(x.dareState(d, base({ entries: [e(T, "Swiggy", 240)] }), T).status, "lost");
});
