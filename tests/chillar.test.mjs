import test from "node:test";
import assert from "node:assert/strict";
import * as c from "../js/chillar-says.js";
import { addDays } from "../js/money.js";

const T = "2027-04-10";
const clock = (hour = 12) => ({ today: T, hour, now: Date.parse(`${T}T12:00:00`) });
const base = (o = {}) => ({ plan: { income: 9000, payday: 1, bills: [], opening: null }, profile: { weak: ["clothes"] }, entries: [], goals: [], decisions: [], quiet: [], splits: [], dares: [], ...o });
const e = (name, amount, day = T, kind = "spend") => ({ id: name + amount + day, kind, name, amount, cat: "other", day, at: 1 });
const ids = (s, view = "today", hour) => c.tips(s, view, clock(hour)).map((t) => t.id);
const all = (s, hour) => c.tips(s, "today", clock(hour));

test("before setup he only asks for the numbers, or sends you to Ray", () => {
  assert.deepEqual(ids(base({ plan: null })), ["setup", "tempted"]);
});

test("urgent things come before everything else", () => {
  const s = base({ decisions: [{ id: "w", item: "a smart watch", status: "waiting", until: 5, at: 1 }], entries: [e("Shoes", 5000)] });
  const list = all(s);
  assert.deepEqual(list.slice(0, 2).map((t) => t.id), ["wait:w", "over"]);
  assert.match(list[0].text, /the smart watch/);
  assert.ok(list[0].loud && list[1].loud);
});

test("he asks about today only in the evening, and only if nothing was logged", () => {
  assert.ok(!ids(base(), "today", 12).includes("log"));
  assert.ok(ids(base(), "today", 19).includes("log"));
  assert.ok(!ids(base({ entries: [e("Chai", 20)] }), "today", 19).includes("log"));
  assert.ok(!ids(base({ quiet: [T] }), "today", 19).includes("log"));
});

test("the page you are on gets the first calm word", () => {
  assert.equal(ids(base(), "goals")[0], "goal");
  assert.equal(ids(base({ goals: [{ id: "g", name: "Goa", target: 100, monthly: 1, deposits: [{ amount: 50, day: T }] }] }), "check")[0], "tempted");
});

test("friends get two days' grace before he brings them up", () => {
  const split = (day) => base({ splits: [{ id: "s", name: "Pizza", total: 400, day, at: 1, people: [{ name: "Rahul", share: 200 }] }] });
  assert.ok(!ids(split(T)).includes("owed:s"));
  assert.ok(ids(split(addDays(T, -2))).includes("owed:s"));
});

test("every tip can be shown somewhere real", () => {
  const s = base({ goals: [{ id: "g", name: "Goa", target: 100, monthly: 1, deposits: [{ amount: 85, day: T }] }], entries: Array.from({ length: 6 }, (_, i) => e("Chai", 20, addDays(T, -i))), dares: [{ id: "d", key: "log", start: T, status: "on" }] });
  for (const t of [...all(s, 19), ...all(base(), 19)]) { assert.ok(t.text.length < 100, t.text); if (t.act) assert.ok(["today", "check", "goals", "month"].includes(t.act.view) && t.act.find && t.act.label); assert.doesNotMatch(t.text, /undefined|NaN|null/); }
});

test("he reacts to the spends worth reacting to, and keeps quiet about the rest", () => {
  const r = (x, others = []) => c.react(x, base({ entries: [...others, x] }), T);
  assert.equal(r(e("Auto", 60)), null);
  assert.match(r(e("Chai", 20), [e("chai", 20), { ...e("Chai", 20), id: "b" }]).text, /number 3/);
  assert.match(r(e("White sneakers", 300)).text, /clothes and shoes/);
  assert.match(r(e("Papa", 500, T, "income")).text, /MONEY/);
  assert.match(r(e("Phone", 1500)).text, /over/i);
  assert.match(r(e("Toffee", 5)).text, /rupee/);
});
