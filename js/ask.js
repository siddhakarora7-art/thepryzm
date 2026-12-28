// Chillar's brain. Turns a question into an answer using only what is on this device: no server, no guessing.
import { habits, owed, parseSplit, saveBySkipping } from "./extras.js";
import { CATS, addDays, cycleFor, daily, daysBetween, goalDate, rupees, saved, toDate } from "./money.js";

const sum = (l) => l.reduce((t, e) => t + e.amount, 0);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const when = (key) => toDate(key).toLocaleDateString("en-IN", { day: "numeric", month: "long" }).replace(/ /g, "\u00a0");
const spends = (s) => s.entries.filter((e) => e.kind === "spend");
const between = (s, a, b) => spends(s).filter((e) => e.day >= a && e.day < b);
export const upTo = (s, day) => ({ ...s, entries: s.entries.filter((e) => e.day <= day) });

/* ---------- reading what was said ---------- */

const ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const BIG = { hundred: 100, thousand: 1000, lakh: 100000, lakhs: 100000 };

// "two hundred and fifty" to "250", for people who speak instead of type.
export function digitsFromWords(text) {
  const out = []; let run = null; let whole = 0;
  const flush = () => { if (run != null) out.push(String(whole + run)); run = null; whole = 0; };
  const words = String(text).trim().split(/\s+/);
  words.forEach((raw, i) => {
    const w = raw.toLowerCase().replace(/[^a-z]/g, "");
    if (w in ONES && !/\d/.test(raw)) run = (run || 0) + ONES[w];
    else if (w in BIG && run != null) { run = (run || 1) * BIG[w]; if (BIG[w] >= 1000) { whole += run; run = 0; } }
    else if (w === "and" && run != null && (words[i + 1] || "").toLowerCase().replace(/[^a-z]/g, "") in ONES) { /* two hundred and fifty */ } else { flush(); out.push(raw); }
  });
  flush();
  return out.join(" ");
}

function amountIn(text) {
  const all = [...text.matchAll(/(₹|\brs\.?|\binr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|l)?\b\s*(rs\b|rupees?\b|rupaye\b)?/gi)].map((m) => ({ n: Number(m[2].replace(/,/g, "")) * (/^k$/i.test(m[3] || "") ? 1000 : m[3] ? 100000 : 1), money: Boolean(m[1] || m[4]), raw: m[0] })).filter((x) => x.n > 0 && x.n < 1e9);
  const pick = all.filter((x) => x.money);
  return (pick.length ? pick : all).sort((a, b) => b.n - a.n)[0] || null;
}

/* ---------- is this a spend? ---------- */

const NEVER = /\b(otp|cvv|passwords?|passcode|mpin)\b|\b(my|upi|atm|card|bank|debit|credit)\s+(\w+\s+)?pin\b/;
const SPENT = /^(?:i |we |ive |just |also )*(spent|paid|bought|ordered|had|ate|got|took|log|add|gave)\s+/;
// Words that mean someone is talking about something, not reporting a spend.
const UNSURE = /\b(i|im|my|me|is|am|are|will|would|need|want|wants|cost|costs|price|priced|worth|about|if|maybe|lend|lent|borrow|borrowed|owe|owes|loan|emi|number|age|years?|class|grade|sem|semester|iphone|pixel|galaxy|ps|platform|room|tomorrow|later|next)\b/;

// One thing and one amount, or nothing if it isn't plainly a spend.
function reading(part) {
  const low = part.toLowerCase().replace(/[’']/g, "").trim();
  const a = amountIn(low);
  if (!a) return null;
  const from = low.match(/^(?:i |we |ive |just )*(?:got|received|recieved)\s+(?:₹|rs\.?\s*)?\d\S*\s*(?:rs|rupees)?\s*(?:from\s+)?(.*)$/) || low.match(/^(?:i |we )*(?:received|recieved)\s+(.*)$/);
  const gift = low.match(/^(.{2,20}?)\s+(?:gave|sent|transferred)\s+(?:me\s+)?(?:₹|rs\.?\s*)?\d/);
  const plus = /(^|\s)\+\s*(₹|rs)?\s*\d/.test(low);
  const verb = SPENT.test(low);
  const yesterday = /\b(yesterday|yday|kal)\b/.test(low);
  const income = plus || Boolean(from) || (Boolean(gift) && !/^(i|we)\b/.test(gift[1]));
  let name = (gift && income && !plus ? gift[1] : low.replace(SPENT, "").replace(/^(received|recieved)\s+/, "").replace(a.raw.trim(), " "));
  name = name.replace(/[₹+]/g, " ").replace(/\b(yesterday|yday|kal|today|aaj|rupees?|rupaye|rs|inr)\b/g, " ").replace(/\s+(was|for|on|worth|cost|se gaya|se gayi|ka|ke|ki|liya|diya|khaya|of|at|to|from|me)\s*$/, " ").replace(/\s+/g, " ").trim();
  name = name.replace(/^(for|on|to|from|a|an|the|some|of)\s+(?:(a|an|the|some)\s+)?/, "").replace(/\s+(was|for|on|worth|se gaya|se gayi|ka|ke|ki|liya|diya|khaya|of|at|to|from|me)$/, "").trim();
  if (!/\p{L}/u.test(name)) return { amount: Math.round(a.n), name: "", income };
  const sure = name.split(" ").length <= 4 && !(verb || income ? false : UNSURE.test(low));
  name = name[0].toUpperCase() + name.slice(1);
  return { amount: Math.round(a.n), name, income, sure, text: `${yesterday ? "yesterday " : ""}${name} ${income ? "+" : ""}${Math.round(a.n)}` };
}

// Plain sums only, read left to right with the usual order. Never runs text as code.
export function sumUp(text) {
  const t = text.toLowerCase().replace(/[₹,]/g, "").replace(/\brs\.?\b/g, "").replace(/×|\bx\b|\btimes\b|\binto\b/g, "*").replace(/÷|\bdivided by\b/g, "/").replace(/\bplus\b/g, "+").replace(/\bminus\b/g, "-").replace(/^(what'?s|what is|calculate|how much is)\s+/, "").replace(/[?=]+\s*$/, "").trim();
  let m = t.match(/^(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(off|of|on|tip on)\s*(\d+(?:\.\d+)?)$/) || t.match(/^(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(discount on)\s*(\d+(?:\.\d+)?)$/);
  if (m) { const p = Number(m[1]); const n = Number(m[3]); const cut = (n * p) / 100; return /off|discount/.test(m[2]) ? { value: n - cut, note: `You save ${rupees(cut)}.` } : /tip/.test(m[2]) ? { value: cut, note: `${rupees(n + cut)} in all.` } : { value: cut, note: "" }; }
  m = t.match(/^(?:split|divide)\s+(\d+(?:\.\d+)?)\s+(?:by|in|into|between|among|for)\s+(\d+)(?:\s+(?:people|friends|of us|ways))?$/);
  if (m && Number(m[2]) > 0) return { value: Number(m[1]) / Number(m[2]), note: "Each." };
  if (!/^[\d.+\-*/() ]+$/.test(t) || !/\d\s*[+\-*/]\s*\(?\s*\d/.test(t)) return null;
  const tokens = t.match(/\d+(?:\.\d+)?|[+\-*/()]/g); let i = 0;
  const atom = () => { if (tokens[i] === "(") { i += 1; const v = add(); if (tokens[i] !== ")") throw 0; i += 1; return v; } if (tokens[i] === "-") { i += 1; return -atom(); } const v = Number(tokens[i]); if (Number.isNaN(v)) throw 0; i += 1; return v; };
  const mul = () => { let v = atom(); while (tokens[i] === "*" || tokens[i] === "/") { const op = tokens[i]; i += 1; const r = atom(); v = op === "*" ? v * r : v / r; } return v; };
  const add = () => { let v = mul(); while (tokens[i] === "+" || tokens[i] === "-") { const op = tokens[i]; i += 1; const r = mul(); v = op === "+" ? v + r : v - r; } return v; };
  try { const value = add(); return i === tokens.length && Number.isFinite(value) ? { value, note: "" } : null; } catch { return null; }
}

function period(t, s, today) {
  const c = cycleFor(today, s.plan?.payday || 1);
  const monday = addDays(today, -((toDate(today).getDay() + 6) % 7));
  const tomorrow = addDays(today, 1);
  if (/\btoday\b|\baaj\b/.test(t)) return { a: today, b: tomorrow, say: "today" };
  if (/\byesterday\b|\bkal\b/.test(t)) return { a: addDays(today, -1), b: today, say: "yesterday" };
  if (/\blast week\b/.test(t)) return { a: addDays(monday, -7), b: monday, say: "last week" };
  if (/\bweek\b|\bhafta\b/.test(t)) return { a: monday, b: tomorrow, say: "this week" };
  if (/\blast month\b/.test(t)) { const p = cycleFor(addDays(c.start, -1), s.plan?.payday || 1); return { a: p.start, b: p.end, say: "last month" }; }
  return { a: c.start, b: tomorrow, say: "this month" };
}

const CAT_WORDS = { food: "food eating eat khana meals", travel: "travel transport commute commuting", shopping: "shopping", study: "study studies studying education", fun: "fun entertainment", health: "health medical", other: "other" };
const catIn = (t) => Object.keys(CAT_WORDS).find((k) => CAT_WORDS[k].split(" ").some((w) => new RegExp(`\\b${w}\\b`).test(t)));

/* ---------- looking ahead and back ---------- */

// How long the money lasts at the speed of the last week. Quiet until there are enough days to be fair.
export function pace(s, today) {
  if (!s.plan) return null;
  const d = daily(s, today);
  const from = [d.cycle.start, s.plan.opening?.day || "", addDays(today, -6)].sort().pop();
  const days = daysBetween(from, today) + 1;
  const list = between(s, from, addDays(today, 1));
  const seen = new Set([...list.map((e) => e.day), ...s.quiet.filter((x) => x >= from && x <= today)]).size;
  if (days < 4 || seen < 3) return null;
  const perDay = sum(list) / days;
  const lasts = perDay > 0 ? Math.floor(Math.max(0, d.leftCycle) / perDay) : 9999;
  const over = Math.max(0, d.leftCycle) - perDay * d.daysLeft;
  return { perDay: Math.round(perDay), lasts, broke: lasts < d.daysLeft ? addDays(today, lasts) : null, payday: d.cycle.end, daysLeft: d.daysLeft, spare: Math.round(over), seen, days, safe: d.daysLeft ? Math.floor(Math.max(0, d.leftCycle) / d.daysLeft) : 0 };
}

// A category running well ahead of the same point last month.
export function spike(s, today) {
  if (!s.plan) return null;
  const c = cycleFor(today, s.plan.payday); const n = daysBetween(c.start, today) + 1;
  if (n < 5) return null;
  const p = cycleFor(addDays(c.start, -1), s.plan.payday);
  const now = between(s, c.start, addDays(today, 1)); const was = between(s, p.start, addDays(p.start, n));
  return Object.keys(CATS).filter((k) => k !== "other").map((k) => ({ cat: CATS[k], now: sum(now.filter((e) => e.cat === k)), was: sum(was.filter((e) => e.cat === k)) })).filter((x) => x.was >= 200 && x.now >= x.was * 1.5 && x.now - x.was >= 300).sort((a, b) => (b.now - b.was) - (a.now - a.was))[0] || null;
}

// The day of the week that costs the most, if one really stands out over four weeks.
export function heavyDay(s, today) {
  const list = between(s, addDays(today, -27), addDays(today, 1));
  const first = list.map((e) => e.day).sort()[0];
  if (list.length < 12 || !first || daysBetween(first, today) < 20) return null;
  const by = Array(7).fill(0); list.forEach((e) => { by[toDate(e.day).getDay()] += e.amount; });
  const all = by.reduce((a, b) => a + b, 0); const top = by.indexOf(Math.max(...by)); const rest = (all - by[top]) / 6;
  return by[top] >= rest * 2 ? { name: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][top], each: Math.round(by[top] / 4) } : null;
}

/* ---------- answering ---------- */

const SETUP = { text: "I don’t know your numbers yet! Tell me what you get in a month and I can answer that.", act: { label: "Set it up", view: "today", find: "#todayTop .blank", focus: true } };
const show = (view, find, label = "Show me", focus) => ({ label, view, find, focus });

export function leftLine(s, today) {
  if (!s.plan) return "";
  const d = daily(s, today);
  return d.leftToday >= 0 ? `${rupees(d.leftToday)} left today.` : `We’re ${rupees(-d.leftToday)} over today.`;
}

export function suggestions(s, today) {
  if (!s.plan) return ["20% off 1499", "What can you do?"];
  const d = daily(s, today); const round = Math.max(100, Math.round(d.forToday / 100) * 100);
  const [h] = habits(s, today);
  return [`Can I afford ${rupees(round)}?`, "How am I doing?", h ? `How much on ${h.name}?` : "Where did it go?", "20% off 1499"];
}

export function ask(input, s, { today }) {
  const said = digitsFromWords(input);
  const t = said.toLowerCase().replace(/[’']/g, "").replace(/[?!.]+(\s|$)/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return { text: "Say something! I’m a coin, not a mind reader." };
  if (NEVER.test(t)) return { text: "STOP! Never tell ANYONE your PIN, OTP or password. Not even a coin. I haven’t saved it.", mood: "shock", loud: true };
  const amount = Math.round(amountIn(t)?.n || 0);
  const question = /\?\s*$/.test(input) || /^(how|hows|what|whats|where|wheres|when|whens|who|whos|can|could|should|do|did|does|am|is|are|will|which|show|aaj kitna|mera kitna|kitna|kitne|kab|kaha)\b/.test(t);

  if (/^(please )?(go away|get lost|leave me alone|bye+|(hide|disappear|leave)( yourself| chillar)?|remove (yourself|chillar)|jao|bhag( ja)?|chale? jao?)$/.test(t)) return { do: { type: "away" } };
  if (/^(shut up|quiet|chup|be quiet|stop yelling|shh+)\b/.test(t)) return { do: { type: "quiet" } };
  if (/^(hi+|hey+|hello|oye|yo|namaste|sup)\b/.test(t) && !amount && t.split(" ").length < 4) return { text: "OYE! Ask me something. “Can I afford 500?” Go on.", mood: "happy" };
  if (/^(thanks?|thank you|thx|shukriya|love you|i love you|good (boy|job|coin))\b/.test(t)) return { text: "Stop it. You’ll make me shine.", mood: "happy" };
  if (/\b(who|what) are you\b|\byour name\b/.test(t)) return { text: "Chillar! Loose change. Ray judges, I yell. Somebody has to.", mood: "happy" };
  if (/\bwhat can (you|i)\b|^help$|\bhow do you work\b/.test(t)) return { text: "Tell me “chai 20” and I log it. Ask “can I afford 500”, “how much on food this week”, “when do we go broke”, “who owes me”, or “20% off 1499”.", mood: "happy" };

  const total = sumUp(said);
  if (total) return { text: total.note === "Each." ? `${rupees(total.value)} each.` : `${rupees(total.value)}. ${total.note}`.trim(), mood: "happy" };

  // Fixing the last thing.
  if (/^(undo|oops|delete (that|the last|last)|remove (that|the last|last)|cancel that|galat)\b/.test(t)) {
    const last = [...s.entries].sort((a, b) => b.at - a.at)[0];
    return last ? { do: { type: "undo", id: last.id }, text: `Gone. ${last.name}, ${rupees(last.amount)}. Never happened.` } : { text: "There’s nothing to undo." };
  }
  if (amount && /^(no[, ]+)?(make (it|that)|change (it|that) to|it was|actually|sorry)\b/.test(t)) {
    const last = [...s.entries].sort((a, b) => b.at - a.at)[0];
    return last ? { do: { type: "edit", id: last.id, amount }, text: `Fixed. ${last.name} is ${rupees(amount)} now.` } : { text: "Fix what? You haven’t logged anything." };
  }

  // Into a goal.
  const goalNamed = s.goals.find((g) => g.name.toLowerCase().split(/\s+/).some((w) => w.length > 2 && new RegExp(`\\b${w.replace(/[^\p{L}\p{N}]/gu, "")}\\b`, "u").test(t)));
  if (!question && /\b(didnt|did not|skipped|skip|resisted|avoided|almost (bought|spent|ordered))\b/.test(t)) {
    const g = amount && s.goals.find((x) => saved(x) < x.target);
    return g ? { text: `GOOD. I’ve logged nothing. Put that ${rupees(amount)} into ${g.name} instead?`, mood: "happy", do: { type: "goal", id: g.id, amount, confirm: true } } : { text: `GOOD. I’ve logged nothing.${amount ? ` ${rupees(amount)} is still ours.` : ""}`, mood: "happy" };
  }
  if (!question && /^(call|remind|meet|wake|text|message|alarm|set (an )?alarm)\b|^(i am|im) \d/.test(t)) return { text: "I’m a coin, not a calendar. I only speak money. Try one of these:", lost: true };
  if (amount && !question && (/\b(budget|salary|income|stipend|pocket money|rent|emi)\b.*\b(is|are|of|to)\b/.test(t) || /\bi (earn|make|get)\b/.test(t) || /^(set )?(my )?(budget|income|salary)\b/.test(t))) return { text: "That belongs in your plan! Put it there and I’ll count it properly every month.", act: { label: "Open Settings", settings: true } };
  if (amount && !question && /\bowes? me\b/.test(t)) return { text: "I keep track when you split a bill. Tell me what you paid for, like “pizza 400 with Rahul”.", act: show("today", "#splitBill", "Split a bill") };
  if (amount && !question && /\b(i|we) owe\b/.test(t)) return { text: `I can’t track what YOU owe yet. When you pay it, tell me “paid Rahul ${amount}” and I’ll log it.` };
  if (amount && !question && /^(i |ive |we )*(put|add|save|saved|move|keep)\b/.test(t) && (goalNamed || /\bgoal\b|\bsaved?\b/.test(t))) {
    const g = goalNamed || s.goals.find((x) => saved(x) < x.target);
    return g ? { text: `Put ${rupees(amount)} into ${g.name}?`, do: { type: "goal", id: g.id, amount, confirm: true } } : { text: "Save it for WHAT? Make a goal first.", act: show("goals", "#goalsTop .blank", "Add a goal", true) };
  }

  if ((!goalNamed || amount) && /\bafford\b|\b(can|could|should) i (buy|spend|get|take|order|have)\b|^(i |im |we )*(want|need|wanna|planning|thinking|wish)\b.*\d|^do (i|we) have \D{0,6}\d|^is \D{0,4}\d+ (too much|ok|okay|fine)\b|\bkharid|\ble (lu|sakta|sakti)\b/.test(t)) {
    if (!s.plan) return SETUP;
    if (!amount) return { text: "How much is it? Try “can I afford 500”." };
    const d = daily(s, today);
    const item = (t.match(/\b(?:afford|buy|buying|get|getting|order|take|have|want|need)\s+(?:a |an |the |some |new )*([a-z][a-z ]{1,30}?)(?:\s+(?:for|at|worth|of|which|thats|its|costing)\b|\s*(?:₹|rs|\d)|$)/) || [])[1];
    const act = { label: "Ask Ray properly", ray: { item: (item || "").trim() || "this", price: amount } };
    if (amount <= d.leftToday) return { text: `YES. It fits in today. You’d still have ${rupees(d.leftToday - amount)}.`, mood: "happy", act: amount >= 300 ? act : null };
    if (amount <= d.leftCycle) {
      const after = d.daysLeft > 1 ? Math.floor((d.leftCycle - amount) / (d.daysLeft - 1)) : 0;
      return { text: d.daysLeft > 1 ? `You CAN. But then it’s ${rupees(after)} a day until ${when(d.cycle.end)}, instead of ${rupees(d.tomorrow)}. Still want it?` : `You CAN, and payday’s tomorrow. It leaves ${rupees(d.leftCycle - amount)}.`, mood: "smug", act };
    }
    return { text: d.leftCycle > 0 ? `NOPE. We have ${rupees(d.leftCycle)} until ${when(d.cycle.end)}. That’s it. That’s the lot.` : `NOPE. This month’s money is already gone. Payday’s ${when(d.cycle.end)}.`, mood: "shock", loud: true, act: { label: "Save up for it", goal: { name: (item || "").trim(), target: amount } } };
  }

  const back = amount && !question && t.match(/^(.{2,20}?)\s+(?:paid|returned|gave)(?:\s+(?:me|back|it))+\b/);
  if (back && !/^(i|we)$/.test(back[1])) {
    const who = back[1][0].toUpperCase() + back[1].slice(1);
    const known = owed(s).some((o) => o.person.name.toLowerCase() === back[1]);
    if (known) return { text: `FINALLY. Tick ${who} off here and I’ll count it.`, mood: "happy", act: show("today", ".owed", "Tick them off") };
    if (/\bpaid|returned|back\b/.test(t)) return { text: `${who} isn’t on my list. Add ${rupees(amount)} to this month’s money?`, maybe: { log: `${who} +${amount}`, yes: "Add it" } };
  }

  if (/\bow(e|es|ed|ing)\b|\budhar\b|\bpaid me\b|\bpay me\b/.test(t)) {
    const list = owed(s);
    if (!list.length) return { text: "Nobody owes you a rupee. Clean slate.", mood: "happy" };
    const by = new Map(); list.forEach((o) => by.set(o.person.name, (by.get(o.person.name) || 0) + o.person.share));
    const names = [...by].sort((a, b) => b[1] - a[1]);
    return { text: `${rupees(names.reduce((x, n) => x + n[1], 0))} is out there. ${names.slice(0, 3).map(([n, a]) => `${n}: ${rupees(a)}`).join(", ")}${names.length > 3 ? `, and ${names.length - 3} more` : ""}.`, act: show("today", ".owed", "Poke them") };
  }

  if (/\bpay ?day\b|\bsalary\b|\bnext money\b|\bget paid\b/.test(t)) {
    if (!s.plan) return SETUP;
    const d = daily(s, today);
    return { text: `${when(d.cycle.end)}. ${d.daysLeft === 1 ? "That’s TOMORROW!" : `${plural(d.daysLeft, "day")} to go`}${d.daysLeft === 1 ? "" : `, with ${rupees(Math.max(0, d.leftCycle))} to last us.`}`, mood: "happy" };
  }

  if (/\bbroke\b|\brun(ning)? out\b|\bhow am i\b|\bhow are we\b|\bam i (ok|okay|good|fine|on track)\b|\bon track\b|\bkhatam\b|\blast (till|until)\b|\bmake it (to|till)\b/.test(t)) {
    if (!s.plan) return SETUP;
    const p = pace(s, today); const d = daily(s, today);
    if (d.leftCycle <= 0) return { text: `This month’s money is gone. ${plural(d.daysLeft, "day")} to payday. Chai at home, then.`, mood: "shock" };
    if (!p) return { text: `${rupees(d.leftCycle)} for ${plural(d.daysLeft, "day")}. Log a few more days and I’ll tell you if we make it.` };
    if (p.broke) return { text: `At ${rupees(p.perDay)} a day, we’re broke by ${when(p.broke)}. Payday’s ${when(p.payday)}. Keep it under ${rupees(p.safe)} a day and we make it.`, mood: "shock", loud: true, act: show("goals", "#whatIf", "Where can I cut?") };
    return { text: `We’re GOOD. About ${rupees(p.perDay)} a day, so we reach payday with roughly ${rupees(p.spare)} to spare.${p.seen < p.days * 0.6 ? ` But you only logged ${p.seen} of the last ${p.days} days, so don’t trust me yet.` : ""}`, mood: "happy" };
  }

  if (/\bhow much (have|did|do) (i|we) saved?\b|\bmy savings\b|\btotal saved?\b/.test(t)) {
    const all = s.goals.reduce((x, g) => x + saved(g), 0);
    return all ? { text: `${rupees(all)}, across ${plural(s.goals.length, "goal")}. That’s REAL money.`, mood: "happy", act: show("goals", "#goalsTop h1", "Show me") } : { text: "Nothing in your goals yet. Even ₹50 is a start.", act: show("goals", "#goalsTop .blank", "Add a goal", true) };
  }
  if (/^what (should|do|can) (i|we) do\b|\b(any )?(tip|advice|suggest)\w*\b|\bwhat now\b/.test(t) && !amount) return { do: { type: "tip" } };
  if (/\b(save|cut|reduce|bachat|spend less)\b/.test(t) && !amount) {
    const [h] = habits(s, today);
    if (!h) return { text: "Log a week or two first. Then I’ll find the leaks. There are ALWAYS leaks." };
    const n = Math.max(1, Math.round(h.week / 2)); const r = saveBySkipping(h.each, n);
    return { text: `${h.name}. ${h.week} a week, ${rupees(h.each)} each. Skip ${n} and that’s ${rupees(r.month)} a month back.`, mood: "smug", act: show("goals", "#whatIf", "Play with it") };
  }

  if (/\bbills?\b|\brent\b/.test(t) && question) {
    if (!s.plan) return SETUP;
    if (!s.plan.bills.length) return { text: "You haven’t told me about any bills. Add them in Settings and I’ll keep that money safe." };
    return { text: `${rupees(sum(s.plan.bills))} a month. ${s.plan.bills.slice(0, 4).map((b) => `${b.name}: ${rupees(b.amount)}`).join(", ")}. Already set aside.` };
  }

  if (/\bgoals?\b|\bwhen (will|can|do) i\b/.test(t) || (goalNamed && question)) {
    const g = goalNamed || s.goals.find((x) => saved(x) < x.target);
    if (!g) return { text: "No goals yet. What are we saving FOR?", act: show("goals", "#goalsTop .blank", "Add a goal", true) };
    if (saved(g) >= g.target) return { text: `${g.name} is DONE. Go get it!`, mood: "happy", loud: true };
    const date = goalDate(g, today);
    return { text: `${g.name}: ${rupees(saved(g))} of ${rupees(g.target)}. ${date ? `At this pace, ${toDate(date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.` : "It has no monthly amount, so I can’t give you a date."}`, act: show("goals", `[data-id="${g.id}"]`, "Feed it") };
  }

  const p = period(t, s, today);
  const logged = question || (!amount && /\b(spent|spend|spending|spends|total|kharcha?)\b/.test(t));
  if (logged && /\b(where|biggest|most|top|breakdown|kaha)\b/.test(t)) {
    const list = between(s, p.a, p.b);
    if (!list.length) return { text: `Nothing logged ${p.say}.` };
    const cats = Object.keys(CATS).map((k) => [CATS[k], sum(list.filter((e) => e.cat === k))]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
    const big = [...list].sort((a, b) => b.amount - a.amount)[0];
    return { text: `${rupees(sum(list))} ${p.say}. ${cats.slice(0, 3).map(([n, a]) => `${n}: ${rupees(a)}`).join(", ")}. Biggest single hit: ${big.name}, ${rupees(big.amount)}.`, act: show("month", "#monthChart", "See it all") };
  }
  const have = /\b(left|remaining|balance|bacha|bache)\b|\b(do|have) (i|we) (have|got)\b|\bmoney (do|have) (i|we)\b|\bpaisa hai\b/.test(t);
  if (logged && !have && /\b(spent|spend|spending|spends|much|many|total|kharcha?|cost)\b/.test(t)) {
    const list = between(s, p.a, p.b);
    const cat = catIn(t);
    const words = t.replace(/\b(what|whats|which|about|too|any|all|there|kitna|kitne|hua|hui|hai|mera|mere|pe|par|expense|expenses|how|much|many|did|do|have|has|i|we|me|my|spend|spent|spending|spends|on|for|in|the|a|this|last|week|month|today|yesterday|total|times|is|was|it|cost|so|far|money|of|kharcha?|aaj|kal|been)\b/g, " ").trim().split(/\s+/).filter((w) => w.length > 1);
    const item = !cat && words.length ? words : null;
    const mine = cat ? list.filter((e) => e.cat === cat) : item ? list.filter((e) => item.every((w) => e.name.toLowerCase().includes(w.replace(/s$/, "")))) : list;
    const what = cat ? CATS[cat].toLowerCase() : item ? item.join(" ") : "";
    if (!mine.length) return { text: what ? `I can’t see any ${what} ${p.say}.` : `Nothing logged ${p.say}.` };
    return { text: `${rupees(sum(mine))}${what ? ` on ${what}` : ""} ${p.say}, across ${plural(mine.length, "spend")}.`, mood: mine.length >= 5 ? "smug" : "", act: show("month", "#monthChart", "See the month") };
  }

  if (have || /\b(budget|spend today|daily number)\b/.test(t) || /^kitna\b/.test(t)) {
    if (!s.plan) return SETUP;
    const d = daily(s, today);
    return { text: `${leftLine(s, today)} ${rupees(Math.max(0, d.leftCycle))} until ${when(d.cycle.end)}, ${plural(d.daysLeft, "day")} away.` };
  }

  // Not a question: maybe something to log. Only what is plainly a spend goes in; anything else gets asked about.
  if (!question && amount) {
    if (parseSplit(said)) return { do: { type: "log", items: [said] } };
    const parts = said.split(/\s*(?:,(?!\d)|&|\band\b|\baur\b)\s*/i).filter(Boolean).map(reading);
    if (parts.length > 1 && parts.length <= 6 && parts.every((x) => x?.sure)) return { do: { type: "log", items: parts.map((x) => x.text) } };
    const one = reading(said);
    if (one && !one.name) return { text: `${rupees(one.amount)} on what? Try “chai ${one.amount}”.` };
    if (one?.sure) return { do: { type: "log", items: [one.text] } };
    if (one) return { text: `Did we SPEND ${rupees(one.amount)}, or are you just thinking about it?`, maybe: { log: one.text, price: one.amount } };
  }

  return { text: "That one went over my head. I only speak money. Try one of these:", lost: true };
}
