import test from "node:test";
import assert from "node:assert/strict";
import * as a from "../js/ask.js";
import { addDays, daily } from "../js/money.js";

const T = "2027-04-14"; // a Wednesday
const plus = (n) => addDays(T, n);
let n = 0;
const e = (name, amount, cat = "food", day = T, kind = "spend") => ({ id: `e${n += 1}`, kind, name, amount, cat, day, at: Date.parse(`${day}T12:00:00`) + n });
const base = (o = {}) => ({ plan: { income: 9000, payday: 1, bills: [], opening: null }, profile: {}, entries: [], goals: [], decisions: [], quiet: [], splits: [], dares: [], ...o });
const q = (text, s = base()) => a.ask(text, s, { today: T });
const flat = (r) => (r.text || "").replace(/\u00a0/g, " ");

test("affording it: today, this month, or not at all, with the right sums", () => {
  const d = daily(base(), T); // 9000 over 17 days = 529 a day
  assert.equal(d.leftToday, 529);
  assert.match(flat(q("can I afford 500?")), /YES.*₹29/);
  assert.match(flat(q("can i buy shoes for 2k")), /You CAN.*₹437 a day until 1 May, instead of ₹562/);
  assert.deepEqual(q("can i buy shoes for 2k").act.ray, { item: "shoes", price: 2000 });
  assert.match(flat(q("Can I afford a phone for 20,000?")), /NOPE. We have ₹9,000/);
  assert.equal(q("can I afford a phone for 20000").act.goal.target, 20000);
  assert.match(flat(q("Can I afford ₹1,000?")), /You CAN/);
  assert.match(flat(q("can I afford it")), /How much/);
  assert.match(flat(q("can I afford 500", base({ plan: null }))), /don’t know your numbers/);
});

test("spending questions: by category, by thing, by time", () => {
  const s = base({ entries: [e("Chai", 20), e("Chai", 20, "food", plus(-1)), e("Lunch", 100, "food", plus(-2)), e("Auto", 80, "travel", plus(-1)), e("Chai", 20, "food", plus(-6)), e("Movie", 400, "fun", plus(-20))] });
  assert.match(flat(q("how much did I spend on food this week?", s)), /₹140 on food this week, across 3 spends/);
  assert.match(flat(q("how much on chai", s)), /₹60 on chai this month, across 3 spends/);
  assert.match(flat(q("how much did i spend yesterday", s)), /₹100 yesterday, across 2 spends/);
  assert.match(flat(q("how much on movies last month?", s)), /₹400 on movies last month, across 1 spend\./);
  assert.match(flat(q("how much on pizza this week", s)), /can’t see any pizza this week/);
  assert.match(flat(q("where did it all go?", s)), /₹240 this month. Food: ₹160, Travel: ₹80. Biggest single hit: Lunch, ₹100/);
});

test("logging, however it's said", () => {
  const says = {
    "chai 20": "Chai 20", "chai ₹20": "Chai 20", "20 chai": "Chai 20", "20 rs chai": "Chai 20", "spent 60 on auto": "Auto 60", "chai twenty": "Chai 20",
    "I paid two hundred and fifty for lunch": "Lunch 250", "bought a pen for 10": "Pen 10", "auto se gaya 60": "Auto 60", "lunch was 120": "Lunch 120",
    "500 for 2 shirts": "2 shirts 500", "2 chai 40": "2 chai 40", "bread and butter 50": "Bread and butter 50", "1.5k shoes": "Shoes 1500", "safety pin 10": "Safety pin 10",
    "yesterday auto 60": "yesterday Auto 60", "ordered pizza for 400 yesterday": "yesterday Pizza 400",
    "+500 papa": "Papa +500", "got 500 from papa": "Papa +500", "papa gave me 500": "Papa +500", "received 1000 from mom": "Mom +1000",
  };
  for (const [t, want] of Object.entries(says)) assert.deepEqual(q(t).do, { type: "log", items: [want] }, t);
  assert.deepEqual(q("chai 20 and auto 60").do.items, ["Chai 20", "Auto 60"]);
  assert.deepEqual(q("chai 20, auto 60, lunch 1,200").do.items, ["Chai 20", "Auto 60", "Lunch 1200"]);
  assert.deepEqual(q("pizza 840 with rahul, aman").do.items, ["pizza 840 with rahul, aman"]);
  assert.match(flat(q("500")), /on what/);
});

test("nothing is logged unless it is plainly a spend", () => {
  const s = base({ goals: [{ id: "g", name: "Goa trip", target: 12000, monthly: 1500, deposits: [] }] });
  for (const t of ["my rent is 5000", "i earn 9000", "my salary is 25000", "rahul owes me 200", "i owe rahul 200", "call mom at 5", "remind me at 6", "meet at 7", "i am 19", "my income is 12000", "save 500", "saved 200 today", "i want shoes for 2000", "shoes cost 2000", "phone is 15000", "thinking of buying shoes 2000", "planning to buy a phone for 15000", "i need 500", "lend me 500", "class 10", "iphone 15", "2027", "9876543210", "budget 5000", "didnt buy chai 20", "skipped swiggy 300", "rahul paid me 200", "how much on chai 20", "is 500 too much", "do i have 300", "can i get shoes 2000"]) for (const st of [s, base()]) assert.notEqual(q(t, st).do?.type, "log", t);
  assert.deepEqual(q("phone is 15000").maybe, { log: "Phone is 15000", price: 15000 });
  assert.equal(q("skipped swiggy 300", s).do.confirm, true);
  assert.equal(q("rahul paid me 200").maybe.log, "Rahul +200");
});

test("PINs, OTPs and passwords are refused, never saved", () => {
  for (const t of ["my upi pin is 1234", "otp 482910", "my password is 1234", "atm pin 4321", "cvv 123"]) { const r = q(t); assert.match(flat(r), /Never tell ANYONE/, t); assert.equal(r.do, undefined); assert.equal(r.maybe, undefined); }
});

test("what's in hand, savings and advice", () => {
  const s = base({ entries: [e("Auto", 60, "travel")], goals: [{ id: "g", name: "Goa trip", target: 12000, monthly: 1500, deposits: [{ amount: 3000, day: plus(-60) }] }] });
  // 9000, less 1500 promised to the goal, is 441 a day for 17 days; 60 of it is spent.
  assert.match(flat(q("how much money do I have", s)), /₹381 left today. ₹7,440 until/);
  assert.match(flat(q("aaj kitna bacha", s)), /₹381 left today/);
  assert.match(flat(q("what did i spend on auto", s)), /₹60 on auto this month/);
  assert.match(flat(q("how much did i save", s)), /₹3,000, across 1 goal/);
  assert.match(flat(q("whats my biggest expense", s)), /Biggest single hit: Auto/);
  assert.match(flat(q("split 840 by 4", s)), /^₹210 each/);
  assert.equal(q("what should i do", s).do.type, "tip");
  assert.match(flat(q("can i afford goa", s)), /Goa trip: ₹3,000/);
});

test("a cheerful forecast owns up when most days are missing", () => {
  const s = base({ entries: [0, 2, 6].map((i) => e("Food", 100, "food", plus(-i))) });
  assert.match(flat(q("how am i doing", s)), /only logged 3 of the last 7 days/);
});

test("fixing mistakes touches only the last thing", () => {
  const s = base({ entries: [e("Auto", 60), e("Chai", 20)] });
  assert.equal(q("undo", s).do.id, s.entries[1].id);
  assert.deepEqual(q("no make it 30", s).do, { type: "edit", id: s.entries[1].id, amount: 30 });
  assert.match(flat(q("undo")), /nothing to undo/);
});

test("sums and discounts, and nothing that isn't a sum", () => {
  const v = (t) => a.sumUp(t)?.value;
  assert.equal(v("840/4"), 210);
  assert.equal(v("2 + 3 * 4"), 14);
  assert.equal(v("(100+50) x 2"), 300);
  assert.equal(Math.round(v("20% off 1,499")), 1199);
  assert.equal(v("what is 18% of 1200?"), 216);
  assert.equal(v("10% tip on 850"), 85);
  for (const bad of ["chai 20", "alert(1)", "5", "1/0", "2+", "(2+3", "process.exit()"]) assert.equal(a.sumUp(bad), null, bad);
  assert.match(flat(q("20% off 1499")), /₹1,199. You save ₹300/);
});

test("forecasts wait for enough days, then warn or reassure correctly", () => {
  assert.equal(a.pace(base({ entries: [e("Chai", 20)] }), T), null);
  const fast = base({ entries: [0, 1, 2, 3, 4, 5, 6].map((i) => e("Food", 900, "food", plus(-i))) });
  const p = a.pace(fast, T);
  assert.equal(p.perDay, 900);
  assert.equal(p.broke, plus(3)); // 2700 left at 900 a day
  assert.match(flat(q("when do we go broke?", fast)), /₹900 a day, we’re broke by 17 April. Payday’s 1 May. Keep it under ₹158/);
  const slow = base({ entries: [0, 1, 2, 3, 4, 5, 6].map((i) => e("Food", 100, "food", plus(-i))) });
  assert.equal(a.pace(slow, T).broke, null);
  assert.match(flat(q("how am I doing", slow)), /We’re GOOD.*₹6,600 to spare/);
});

test("patterns only speak when they're real", () => {
  const month = (day, amount) => e("Zomato", amount, "food", day);
  const s = base({ entries: [month("2027-03-05", 300), month("2027-04-05", 500), month("2027-04-10", 400)] });
  assert.deepEqual(a.spike(s, T), { cat: "Food", now: 900, was: 300 });
  assert.equal(a.spike(base({ entries: [month("2027-03-05", 300), month("2027-04-05", 350)] }), T), null);
  const sat = []; for (let i = 0; i < 28; i += 1) { const d = plus(-i); sat.push(e("x", new Date(`${d}T12:00`).getDay() === 6 ? 1000 : 100, "fun", d)); }
  assert.deepEqual(a.heavyDay(base({ entries: sat }), T), { name: "Saturday", each: 1000 });
  assert.equal(a.heavyDay(base({ entries: sat.slice(0, 8) }), T), null);
});

test("goals, friends, payday, bills and what's left", () => {
  const s = base({ goals: [{ id: "g", name: "Goa trip", target: 12000, monthly: 1500, deposits: [{ amount: 3000, day: plus(-60) }] }], splits: [{ id: "s", name: "Pizza", total: 840, day: T, at: 1, people: [{ name: "Rahul", share: 210 }, { name: "Aman", share: 210, paid: true }] }], plan: { income: 9000, payday: 1, bills: [{ name: "Mess", amount: 2500 }], opening: null } });
  assert.match(flat(q("when will I get to goa?", s)), /Goa trip: ₹3,000 of ₹12,000/);
  assert.deepEqual(q("put 500 in goa", s).do, { type: "goal", id: "g", amount: 500, confirm: true });
  assert.match(flat(q("who owes me", s)), /₹210 is out there. Rahul: ₹210/);
  assert.match(flat(q("who owes me")), /Nobody/);
  assert.match(flat(q("when is payday")), /1 May. 17 days to go/);
  assert.match(flat(q("what are my bills?", s)), /₹2,500 a month. Mess/);
  assert.match(flat(q("how much is left")), /₹529 left today. ₹9,000 until 1 May, 17 days away/);
});

test("he admits when he doesn't understand, and obeys when told to hush", () => {
  assert.equal(q("what is the meaning of life").lost, true);
  assert.equal(q("shut up").do.type, "quiet");
  for (const t of ["go away", "Go away!", "hide chillar", "remove chillar", "bye", "leave me alone"]) assert.equal(q(t).do?.type, "away", t);
  for (const t of ["bye bye party 200", "hide and seek 50", "remove that"]) assert.notEqual(q(t).do?.type, "away", t);
  assert.ok(q("").text);
  for (const t of ["hi", "help", "who are you", "thanks", "how can I save money", "undo", "asdf qwer", "₹₹₹", "how much", "can i", "afford"]) assert.doesNotMatch(flat(q(t)), /undefined|NaN|null|Infinity/, t);
});

test("every suggestion he offers is one he can answer", () => {
  const s = base({ entries: [0, 1, 2, 3].map((i) => e("Chai", 20, "food", plus(-i))) });
  for (const st of [s, base(), base({ plan: null })]) for (const t of a.suggestions(st, T)) assert.ok(!q(t, st).lost, t);
});
