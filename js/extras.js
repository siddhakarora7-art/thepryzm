// The rules behind splitting, dares, the month story and "what if". No page code, so it can be tested alone.
import { CATS, WEAK, addDays, bare, cycleFor, daily, daysBetween, guessCat, parseQuick, weakHit } from "./money.js";

const sum = (l, f = (x) => x.amount) => l.reduce((t, x) => t + (Number(f(x)) || 0), 0);
const spends = (s) => s.entries.filter((e) => e.kind === "spend");

/* ---------- splitting ---------- */

const names = (text) => [...new Set(String(text).split(/,|&|\+|\band\b/i).map((n) => n.trim().replace(/\s+/g, " ").slice(0, 24)).filter((n) => n && !/^(me|myself|i|friends?)$/i.test(n)))].slice(0, 12).map((n) => n[0].toUpperCase() + n.slice(1));

// Equal shares in whole rupees; whoever paid takes the odd rupee or two.
export function shares(total, people) {
  const each = Math.floor(total / (people + 1));
  return { each, mine: total - each * people };
}

export function parseSplit(text) {
  const m = String(text || "").match(/^(.*\d.*?)\s+(?:with|w\/)\s+(.+)$/i);
  if (!m) return null;
  const what = parseQuick(m[1]);
  const who = names(m[2]);
  if (!what || what.kind !== "spend" || !who.length || Math.floor(what.amount / (who.length + 1)) < 1) return null;
  return { name: what.name, total: what.amount, offset: what.offset, who, cat: guessCat(what.name) };
}
export const splitNames = names;

export const isUpi = (id) => /^[a-z0-9._-]{2,64}@[a-z][a-z0-9.]{1,40}$/i.test(String(id || "").trim());
export const upiLink = ({ upi, from, amount, item }) => `upi://pay?pa=${encodeURIComponent(upi).replace("%40", "@")}&pn=${encodeURIComponent(from || "Friend")}&am=${Number(amount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(String(item).slice(0, 40))}`;
export const MOST_OWED = 10000;

export const owed = (s) => (s.splits || []).flatMap((x) => x.people.filter((p) => !p.paid).map((p) => ({ split: x, person: p })));

const pack = (v) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(v)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unpack = (c) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(String(c).replace(/-/g, "+").replace(/_/g, "/")), (x) => x.charCodeAt(0))));
export { pack, unpack };

export const encodeOwe = ({ from, item, amount, upi }) => pack([from || "", item, amount, upi || ""]);
export function decodeOwe(code) {
  try {
    const [from, item, amount, upi] = unpack(code);
    if (typeof item !== "string" || !item.trim() || !Number.isFinite(amount) || amount < 1 || amount > MOST_OWED) return null;
    return { from: String(from || "").trim().slice(0, 20), item: item.trim().slice(0, 40), amount: Math.round(amount), upi: isUpi(upi) ? upi.trim() : "" };
  } catch { return null; }
}

/* ---------- dares ---------- */

// rule: what a day must look like to count.
export const DARES = {
  under: { days: 3, title: "Beat the number", text: "Stay within your daily number, 3 days running." },
  weak: { days: 3, title: "Cold turkey", text: "" },
  hundred: { days: 1, title: "The ₹100 day", text: "Get through one whole day on ₹100 or less." },
  zero: { days: 1, title: "Ghost mode", text: "One full day of spending absolutely nothing." },
  log: { days: 5, title: "Nothing hidden", text: "Log every rupee for 5 days straight." },
  homefood: { days: 3, title: "Chef era", text: "No ordering in or eating out for 3 days." },
};
const ORDER = /zomato|swiggy|pizza|burger|kfc|domino|mcd|restaurant|cafe|biryani|momo|eat ?out|order/i;

export function dareText(d) {
  if (d.key === "weak") return `No ${{ food: "food orders", clothes: "new clothes or shoes", gadgets: "gadgets", beauty: "skincare or makeup", games: "games", out: "nights out" }[d.weak] || "treats"} for 3 days.`;
  return DARES[d.key]?.text || "";
}

// Three to choose from. They change every day, and always lean towards what tempts you.
export function dealDares(s, today) {
  const weak = (s.profile?.weak || []).filter((k) => WEAK[k] && !WEAK[k].why);
  const seed = [...today].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 9973, 7);
  const pool = ["under", "hundred", "log", "zero", "homefood"].filter((k) => s.plan || k !== "under");
  const turn = pool.map((_, i) => pool[(i + seed) % pool.length]);
  const first = weak.length ? [{ key: "weak", weak: weak[seed % weak.length] }] : [];
  return [...first, ...turn.map((key) => ({ key }))].slice(0, 3);
}

const upTo = (s, day) => ({ ...s, entries: s.entries.filter((e) => e.day <= day) });

function dayCounts(d, s, day, today) {
  const list = spends(s).filter((e) => e.day === day);
  const total = sum(list);
  const seen = list.length > 0 || (s.quiet || []).includes(day) || s.entries.some((e) => e.day === day);
  const over = day < today;
  let broke = false;
  if (d.key === "under") broke = Boolean(s.plan) && daily(upTo(s, day), day).leftToday < 0;
  if (d.key === "hundred") broke = total > 100;
  if (d.key === "zero") broke = total > 0;
  if (d.key === "weak") broke = list.some((e) => weakHit([d.weak], e.name, ""));
  if (d.key === "homefood") broke = list.some((e) => ORDER.test(e.name));
  // A day only counts once it is over and something was logged for it, even if that is "nothing".
  if (broke) return "broke";
  if (over) return seen ? "done" : "missed";
  return "now";
}

export function dareState(d, s, today) {
  const { days } = DARES[d.key] || { days: 1 };
  const list = Array.from({ length: days }, (_, i) => { const day = addDays(d.start, i); return { day, is: day > today ? "later" : dayCounts(d, s, day, today) }; });
  const bad = list.find((x) => x.is === "broke" || x.is === "missed");
  return { days: list, status: bad ? "lost" : list.every((x) => x.is === "done") ? "won" : "on", why: bad?.is || null };
}

// Never start on a day that is already lost, or a one-day dare on half a day.
export const startDay = (d, s, today, hour) => (dareState({ ...d, start: today }, s, today).status === "lost" || (DARES[d.key].days === 1 && hour >= 11) ? addDays(today, 1) : today);

export const wins = (s) => (s.dares || []).filter((d) => d.status === "won").length;
export const PRIZES = [{ at: 1, kind: "wear", key: "crown" }, { at: 3, kind: "wear", key: "helmet" }, { at: 5, kind: "color", key: "gold" }, { at: 8, kind: "wear", key: "halo" }];
export const lockedUntil = (kind, key, s) => { const p = PRIZES.find((x) => x.kind === kind && x.key === key); return p && wins(s) < p.at ? p.at : 0; };
export const nextPrize = (s) => PRIZES.find((p) => wins(s) < p.at) || null;

/* ---------- the month, as a story ---------- */

const clean = (name) => name.trim().toLowerCase();
export function wrap(s, cycle) {
  const inside = (d) => d >= cycle.start && d < cycle.end;
  const list = spends(s).filter((e) => inside(e.day));
  if (list.length < 5) return null;
  const total = sum(list);
  const cats = Object.keys(CATS).map((key) => ({ key, name: CATS[key], amount: sum(list.filter((e) => e.cat === key)) })).filter((c) => c.amount).sort((a, b) => b.amount - a.amount);
  const by = new Map();
  for (const e of list) { const k = clean(e.name); const x = by.get(k) || { name: e.name, times: 0, amount: 0 }; x.times += 1; x.amount += e.amount; by.set(k, x); }
  const often = [...by.values()].sort((a, b) => b.times - a.times || b.amount - a.amount)[0];
  const biggest = [...list].sort((a, b) => b.amount - a.amount)[0];
  const quiet = (s.quiet || []).filter((d) => inside(d) && !list.some((e) => e.day === d)).length;
  const kept = sum(s.decisions.filter((d) => d.status === "skipped" && inside(dayOf(d.decided || d.at))), (d) => d.price);
  return { total, count: list.length, top: { ...cats[0], share: cats[0].amount / total }, often: often.times >= 3 ? often : null, biggest, quiet, kept, won: (s.dares || []).filter((d) => d.status === "won" && inside(d.end || d.start)).length };
}
const dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

const ROASTS = {
  food: ["Your kitchen has filed a missing person report.", "The delivery guy knows your birthday.", "You don’t have a budget. You have a menu."],
  travel: ["Your legs would like a word.", "The auto guys threw you a party.", "You’ve paid for the driver’s kid’s tuition."],
  shopping: ["Your cupboard is now a landlord.", "You didn’t find a sale. The sale found you.", "The courier has a favourite, and it’s you."],
  study: ["Honestly? Respect. This is almost annoying.", "Your notes cost more than your nights out.", "Nerd. A well-funded nerd."],
  fun: ["You’re not broke. You’re pre-rich and well entertained.", "Main character. Side-character savings.", "Memories: many. Money: let’s not."],
  health: ["Glowing. Financially dimming, but glowing.", "Your body is a temple with an entry fee.", "Fit wallet next, maybe?"],
  other: ["“Other”. That’s what they all say.", "Even I don’t know what this was, and I was there.", "Mysterious. Expensive. You."],
};
export function roast(w) {
  if (!w) return "";
  if (w.often && w.often.times >= 12) return `${w.often.times} times. ${w.often.name}. ${w.often.times} times.`;
  const pool = ROASTS[w.top.key] || ROASTS.other;
  return pool[(w.count + Math.round(w.total)) % pool.length];
}

/* ---------- what if ---------- */

export function habits(s, today) {
  const from = addDays(today, -29);
  const first = s.entries.map((e) => e.day).sort()[0] || today;
  const span = Math.max(7, Math.min(30, daysBetween(first < from ? from : first, today) + 1));
  const by = new Map();
  for (const e of spends(s)) { if (e.day < from || e.day > today) continue; const k = clean(e.name); const x = by.get(k) || { name: e.name, times: 0, amount: 0 }; x.times += 1; x.amount += e.amount; by.set(k, x); }
  return [...by.values()].filter((x) => x.times >= 3).map((x) => ({ name: x.name, each: Math.round(x.amount / x.times), week: Math.max(1, Math.min(21, Math.round((x.times / span) * 7))) })).sort((a, b) => b.each * b.week - a.each * a.week).slice(0, 6);
}
export const saveBySkipping = (each, skip) => ({ month: Math.round((each * skip * 52) / 12), year: Math.round(each * skip * 52) });
export const sooner = (goal, extra) => { const left = goal.target - sum(goal.deposits); if (left <= 0 || extra <= 0) return 0; const days = (m) => Math.ceil((left / m) * 30.44); return goal.monthly > 0 ? days(goal.monthly) - days(goal.monthly + extra) : 0; };
export { bare, cycleFor };
