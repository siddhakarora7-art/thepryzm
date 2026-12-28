// Everything a person enters lives in this browser and nowhere else.
import { CATS, LIVES, WEAK, dayKey, fromOldState } from "./money.js";
import { DARES, isUpi } from "./extras.js";
import { COLORS, WEAR } from "./ray.js";
import { merge, stamp } from "./sync.js";

const KEY = "pryzm.v2";
const OLD_KEY = "pryzmUserStateV1";
const empty = () => ({ v: 2, plan: null, profile: null, hint: { income: 0, name: "", ray: "" }, entries: [], goals: [], decisions: [], quiet: [], splits: [], dares: [], upi: "", gone: {}, when: {} });

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
export let saveFailed = false;

const read = (key) => {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};

// Only take fields of the shape we expect, so a damaged backup can't break the app.
export function clean(raw) {
  const s = empty();
  if (!raw || typeof raw !== "object") return s;
  const list = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === "object") : []);
  const num = (x) => (Number.isFinite(Number(x)) ? Math.round(Number(x)) : 0);
  const text = (x, n = 60) => String(x ?? "").slice(0, n);
  const name = (x, n) => text(x, n).trim() || "Something";
  const day = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(x) ? x : dayKey());
  s.hint = { income: Math.max(0, num(raw.hint?.income)), name: text(raw.hint?.name, 20), ray: text(raw.hint?.ray, 16) };
  if (raw.profile && typeof raw.profile === "object") {
    const p = raw.profile;
    s.profile = {
      name: text(p.name, 20).trim(),
      life: Object.hasOwn(LIVES, p.life) ? p.life : null,
      weak: (Array.isArray(p.weak) ? p.weak : []).filter((k) => typeof k === "string" && Object.hasOwn(WEAK, k)),
      ray: { name: text(p.ray?.name, 16).trim() || "Ray", color: Object.hasOwn(COLORS, p.ray?.color) ? p.ray.color : "white", wear: Object.hasOwn(WEAR, p.ray?.wear) ? p.ray.wear : "none" },
      skipped: p.skipped === true,
    };
  }
  if (raw.plan && num(raw.plan.income) > 0) {
    const o = raw.plan.opening;
    s.plan = {
      income: num(raw.plan.income),
      payday: Math.min(31, Math.max(1, num(raw.plan.payday) || 1)),
      bills: list(raw.plan.bills).map((b) => ({ name: name(b.name, 40), amount: Math.max(0, num(b.amount)) })).filter((b) => b.amount),
      opening: o && Number.isFinite(o.at) ? { day: day(o.day), at: o.at, amount: Math.max(0, num(o.amount)) } : null,
    };
  }
  s.entries = list(raw.entries).map((e) => ({ id: text(e.id), kind: e.kind === "income" ? "income" : "spend", name: name(e.name, 80), amount: Math.max(0, num(e.amount)), cat: Object.hasOwn(CATS, e.cat) ? e.cat : "other", day: day(e.day), at: num(e.at), m: num(e.m) }));
  s.goals = list(raw.goals).map((g) => ({
    id: text(g.id), name: name(g.name, 40), target: Math.max(1, num(g.target)), monthly: Math.max(0, num(g.monthly)), created: day(g.created), m: num(g.m),
    deposits: list(g.deposits).map((d, i) => ({ id: text(d.id) || `${text(g.id)}-${num(d.at)}-${i}`, m: num(d.m), amount: num(d.amount), day: day(d.day), at: num(d.at), ...(d.already === true ? { already: true } : {}) })),
  }));
  s.decisions = list(raw.decisions).filter((d) => ["waiting", "skipped", "bought"].includes(d.status)).map((d) => ({
    id: text(d.id), item: name(d.item, 40), price: Math.max(0, num(d.price)), status: d.status, verdict: text(d.verdict, 8), at: num(d.at), until: num(d.until), decided: num(d.decided), m: num(d.m),
    worth: typeof d.worth === "boolean" ? d.worth : null, answers: d.answers && typeof d.answers === "object" ? { use: text(d.answers.use, 8), have: text(d.answers.have, 8), since: text(d.answers.since, 8), why: text(d.answers.why, 8) } : {},
  }));
  s.quiet = (Array.isArray(raw.quiet) ? raw.quiet : []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  s.splits = list(raw.splits).map((x) => ({ id: text(x.id), name: name(x.name, 40), total: Math.max(0, num(x.total)), day: day(x.day), at: num(x.at), m: num(x.m), people: list(x.people).slice(0, 12).map((p) => ({ name: name(p.name, 24), share: Math.max(0, num(p.share)), ...(p.paid === true ? { paid: true } : {}) })) }));
  s.dares = list(raw.dares).filter((d) => Object.hasOwn(DARES, d.key ?? "")).map((d) => ({ id: text(d.id), key: d.key, weak: Object.hasOwn(WEAK, d.weak ?? "") ? d.weak : null, start: day(d.start), end: d.end ? day(d.end) : null, at: num(d.at), m: num(d.m), status: ["on", "won", "lost", "quit"].includes(d.status) ? d.status : "quit" }));
  s.upi = isUpi(raw.upi) ? String(raw.upi).trim() : "";
  const times = (x, ok) => Object.fromEntries(Object.entries(x && typeof x === "object" ? x : {}).filter(([k, t]) => ok(k) && Number.isFinite(t)));
  s.gone = times(raw.gone, (k) => k.length < 80);
  s.when = times(raw.when, (k) => ["plan", "profile", "upi"].includes(k));
  return s;
}

export let state = (() => {
  const mine = read(KEY);
  if (mine) return clean(mine);
  const old = fromOldState(read(OLD_KEY), dayKey());
  return old ? clean(old) : empty();
})();

let last = JSON.parse(JSON.stringify(state));

function write() {
  last = JSON.parse(JSON.stringify(state));
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    saveFailed = false;
  } catch {
    saveFailed = true;
  }
  listeners.forEach((fn) => fn());
}

const changed = new Set();
export const onEdit = (fn) => changed.add(fn);

export function save() {
  for (const g of state.goals) for (const d of g.deposits) d.id ||= uid();
  stamp(last, state, Date.now());
  write();
  changed.forEach((fn) => fn());
}

// Take in what another phone saved, without marking it as changed here.
export function takeIn(raw) {
  const both = clean(merge(state, clean(raw)));
  const news = JSON.stringify(both) !== JSON.stringify(state);
  state = both;
  if (news) write();
  return state;
}

// Signing out leaves nothing behind on this phone.
export function forget() {
  state = empty();
  write();
}

export function change(fn) {
  fn(state);
  save();
}

export function replaceAll(raw) {
  state = clean(raw);
  save();
}

export function erase() {
  state = empty();
  try {
    localStorage.removeItem(OLD_KEY);
    localStorage.removeItem("moneyCoachStateV2");
  } catch { /* private mode: nothing was stored */ }
  save();
}

export const snapshot = () => JSON.parse(JSON.stringify(state));
export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// Two tabs open at once should agree.
addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  state = clean(read(KEY));
  last = JSON.parse(JSON.stringify(state));
  listeners.forEach((fn) => fn());
});
