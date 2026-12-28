import test from "node:test";
import assert from "node:assert/strict";
import { merge, stamp } from "../js/sync.js";

const empty = () => ({ v: 2, plan: null, profile: null, hint: { income: 0, name: "", ray: "" }, entries: [], goals: [], decisions: [], quiet: [], splits: [], dares: [], upi: "", gone: {}, when: {} });
const copy = (x) => JSON.parse(JSON.stringify(x));
const change = (s, now, fn) => { const next = copy(s); fn(next); return stamp(s, next, now); };
const spend = (id, amount = 20) => ({ id, name: "Chai", amount, at: Number(id.slice(1)) || 0 });
const ids = (l) => l.map((x) => x.id).sort();
const NOW = 5000;

test("spends logged on two phones both survive", () => {
  const start = change(empty(), 1, (s) => s.entries.push(spend("e1")));
  const a = change(start, 10, (s) => s.entries.push(spend("e2")));
  const b = change(start, 11, (s) => s.entries.push(spend("e3")));
  assert.deepEqual(ids(merge(a, b, NOW).entries), ["e1", "e2", "e3"]);
});

test("the order of merging makes no difference, and merging twice changes nothing", () => {
  const start = change(empty(), 1, (s) => { s.entries.push(spend("e1"), spend("e2")); s.goals.push({ id: "g1", name: "Goa", created: "2027-01-01", deposits: [] }); s.plan = { income: 1 }; });
  const a = change(start, 10, (s) => { s.entries.shift(); s.goals[0].deposits.push({ id: "d1", amount: 5 }); s.plan = { income: 2 }; });
  const b = change(start, 20, (s) => { s.entries[1].amount = 99; s.goals[0].name = "Goa trip"; s.goals[0].deposits.push({ id: "d2", amount: 7 }); s.quiet.push("2027-01-02"); });
  const ab = merge(a, b, NOW); const ba = merge(b, a, NOW);
  assert.deepEqual(ab, ba);
  assert.deepEqual(merge(ab, b, NOW), ab);
  assert.deepEqual(ids(ab.entries), ["e2"]);
  assert.equal(ab.entries[0].amount, 99);
  assert.equal(ab.goals[0].name, "Goa trip");
  assert.deepEqual(ids(ab.goals[0].deposits), ["d1", "d2"]);
  assert.equal(ab.plan.income, 2);
  assert.deepEqual(ab.quiet, ["2027-01-02"]);
});

test("a phone that was offline can't bring back something deleted elsewhere", () => {
  const start = change(empty(), 1, (s) => s.entries.push(spend("e1")));
  const deleted = change(start, 10, (s) => { s.entries = []; });
  assert.deepEqual(merge(deleted, start, NOW).entries, []);
  assert.deepEqual(merge(start, deleted, NOW).entries, []);
});

test("undoing a delete brings it back everywhere", () => {
  const start = change(empty(), 1, (s) => s.entries.push(spend("e1")));
  const deleted = change(start, 10, (s) => { s.entries = []; });
  const undone = stamp(deleted, copy(start), 20);
  assert.deepEqual(ids(merge(undone, deleted, NOW).entries), ["e1"]);
  assert.deepEqual(ids(merge(deleted, undone, NOW).entries), ["e1"]);
});

test("the later edit of the same thing wins", () => {
  const start = change(empty(), 1, (s) => s.decisions.push({ id: "x", item: "shoes", status: "waiting" }));
  const a = change(start, 10, (s) => { s.decisions[0].status = "skipped"; });
  const b = change(start, 12, (s) => { s.decisions[0].status = "bought"; });
  assert.equal(merge(a, b, NOW).decisions[0].status, "bought");
  assert.equal(merge(b, a, NOW).decisions[0].status, "bought");
});

test("a brand new phone takes everything from the account", () => {
  const full = change(empty(), 5, (s) => { s.plan = { income: 9 }; s.profile = { name: "Sid", skipped: false }; s.entries.push(spend("e1")); });
  const got = merge(empty(), full, NOW);
  assert.equal(got.plan.income, 9);
  assert.equal(got.profile.name, "Sid");
});

test("skipping setup on a new phone doesn't wipe the real profile", () => {
  const full = change(empty(), 5, (s) => { s.profile = { name: "Sid", skipped: false }; });
  const skipped = change(empty(), 50, (s) => { s.profile = { name: "", skipped: true }; });
  assert.equal(merge(skipped, full, NOW).profile.name, "Sid");
  assert.equal(merge(full, skipped, NOW).profile.name, "Sid");
});

test("erasing everything erases it on the other phone too", () => {
  const full = change(empty(), 5, (s) => { s.plan = { income: 9 }; s.profile = { name: "Sid" }; s.entries.push(spend("e1")); s.quiet.push("2027-01-02"); });
  const wiped = stamp(full, empty(), 30);
  const got = merge(full, wiped, NOW);
  assert.equal(got.plan, null);
  assert.equal(got.profile, null);
  assert.deepEqual([got.entries, got.quiet], [[], []]);
});

test("nothing changing means nothing is marked", () => {
  const s = change(empty(), 5, (x) => { x.entries.push(spend("e1")); x.plan = { income: 1 }; });
  assert.deepEqual(stamp(s, copy(s), 99), s);
});
