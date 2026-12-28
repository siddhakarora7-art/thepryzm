// The rules behind Pryzm. No page code in here, so it can be tested on its own.

export const NOTES = [500, 200, 100, 50, 20, 10, 5, 2, 1];

export const CATS = {
  food: "Food",
  travel: "Travel",
  shopping: "Shopping",
  study: "Study",
  fun: "Fun",
  health: "Health",
  other: "Other",
};

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function rupees(value) {
  const n = Math.round(Number(value) || 0);
  return `${n < 0 ? "−" : ""}₹${inr.format(Math.abs(n))}`;
}

export function breakInto(amount) {
  let rest = Math.max(0, Math.round(Number(amount) || 0));
  const out = [];
  for (const v of NOTES) {
    const n = Math.floor(rest / v);
    for (let i = 0; i < n; i += 1) out.push(v);
    rest -= n * v;
  }
  return out;
}

/* ---------- days ---------- */

const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDate = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export function addDays(key, n) {
  const d = toDate(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);

function paydayIn(year, month, payday) {
  const last = new Date(year, month + 1, 0).getDate();
  return dayKey(new Date(year, month, Math.min(payday, last)));
}

// One money month: from the day money arrives to the day before it arrives again.
export function cycleFor(today, payday = 1) {
  const d = toDate(today);
  const here = paydayIn(d.getFullYear(), d.getMonth(), payday);
  if (here <= today) return { start: here, end: paydayIn(d.getFullYear(), d.getMonth() + 1, payday) };
  return { start: paydayIn(d.getFullYear(), d.getMonth() - 1, payday), end: here };
}

const sum = (list, pick = (x) => x.amount) => list.reduce((t, x) => t + (Number(pick(x)) || 0), 0);
const within = (day, c) => day >= c.start && day < c.end;

/* ---------- goals ---------- */

export const saved = (goal) => Math.max(0, sum(goal.deposits || []));

export function goalDate(goal, today) {
  const left = goal.target - saved(goal);
  if (left <= 0) return today;
  if (!(goal.monthly > 0)) return null;
  return addDays(today, Math.ceil((left / goal.monthly) * 30.44));
}

export const goalDelay = (goal, price) => (goal.monthly > 0 ? Math.ceil((price / goal.monthly) * 30.44) : 0);

function goalReserve(goal, cycle, fullPlan) {
  // Savings that existed before the goal did never came out of this month's money.
  const inCycle = Math.max(0, sum((goal.deposits || []).filter((d) => !d.already && within(d.day, cycle))));
  if (!fullPlan) return inCycle;
  const before = sum((goal.deposits || []).filter((d) => d.already || d.day < cycle.start));
  const planned = Math.min(goal.monthly || 0, Math.max(0, goal.target - before));
  return Math.max(inCycle, planned);
}

/* ---------- the daily number ---------- */

function cycleMoney(state, cycle) {
  const { plan } = state;
  // Someone who joins mid-month tells us what they have left. For that month,
  // that figure stands in for income, bills and goals.
  const opening = plan.opening && within(plan.opening.day, cycle) ? plan.opening : null;
  const counts = (e) => within(e.day, cycle) && (!opening || (e.at >= opening.at && e.day >= opening.day));
  const entries = state.entries.filter(counts);
  const extra = sum(entries.filter((e) => e.kind === "income"));
  const spends = entries.filter((e) => e.kind === "spend");
  const goals = opening
    ? state.goals.map((g) => ({ ...g, deposits: (g.deposits || []).filter((d) => (d.at || 0) >= opening.at) }))
    : state.goals;
  return {
    opening,
    income: (opening ? opening.amount : plan.income) + extra,
    bills: opening ? 0 : sum(plan.bills || []),
    reserved: sum(goals, (g) => goalReserve(g, cycle, !opening)),
    // Paid for friends and not back yet: not spent, but not free to use either.
    lent: sum((state.splits || []).filter(counts).flatMap((s) => s.people.filter((p) => !p.paid)), (p) => p.share),
    spends,
  };
}

export function daily(state, today) {
  const cycle = cycleFor(today, state.plan.payday);
  const daysLeft = daysBetween(today, cycle.end);
  const c = cycleMoney(state, cycle);
  const spentToday = sum(c.spends.filter((e) => e.day === today));
  const spentBefore = sum(c.spends) - spentToday;
  const atDawn = c.income - c.bills - c.reserved - c.lent - spentBefore;
  const forToday = Math.floor(Math.max(0, atDawn) / daysLeft);
  const leftCycle = atDawn - spentToday;
  return {
    cycle,
    daysLeft,
    income: c.income,
    bills: c.bills,
    reserved: c.reserved,
    lent: c.lent,
    spentToday,
    forToday,
    leftToday: forToday - spentToday,
    leftCycle,
    tomorrow: daysLeft > 1 ? Math.floor(Math.max(0, leftCycle) / (daysLeft - 1)) : null,
  };
}

export function monthSplit(state, cycle) {
  const c = cycleMoney(state, cycle);
  const parts = [];
  if (c.bills) parts.push({ key: "bills", name: "Bills", amount: c.bills });
  for (const [key, name] of Object.entries(CATS)) {
    const amount = sum(c.spends.filter((e) => e.cat === key));
    if (amount) parts.push({ key, name, amount });
  }
  if (c.reserved) parts.push({ key: "goals", name: "Goals", amount: c.reserved });
  if (c.lent) parts.push({ key: "lent", name: "With friends", amount: c.lent });
  const spent = sum(c.spends);
  const left = c.income - c.bills - c.reserved - c.lent - spent;
  if (left > 0) parts.push({ key: "left", name: "Not spent", amount: left });
  return { total: Math.max(c.income, sum(parts)), income: c.income, spent, left, parts };
}

export function lastDays(state, today, n = 7) {
  return Array.from({ length: n }, (_, i) => {
    const day = addDays(today, i - n + 1);
    return { day, amount: sum(state.entries.filter((e) => e.kind === "spend" && e.day === day)) };
  });
}

export function streak(state, today) {
  const days = new Set([...state.entries.map((e) => e.day), ...(state.quiet || [])]);
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

/* ---------- typing a spend ---------- */

const AMOUNT = /^(\+)?(?:₹|rs\.?|inr)?(\d[\d,]*(?:\.\d+)?|\.\d+)(k)?(?:\/-|₹|rs)?$/i;

export function parseQuick(text) {
  const words = String(text || "").trim().slice(0, 80).split(/\s+/).filter(Boolean);
  let offset = 0;
  let plus = false;
  const rest = words.filter((w) => {
    if (/^(yesterday|yday|kal)$/i.test(w)) { offset = -1; return false; }
    if (/^(₹|rs\.?|inr)$/i.test(w)) return false;
    if (w === "+") { plus = true; return false; }
    return true;
  });
  let at = -1;
  rest.forEach((w, i) => { if (AMOUNT.test(w)) at = i; });
  if (at < 0) return null;
  const [, sign, digits, k] = rest[at].match(AMOUNT);
  const amount = Math.round(Number(digits.replace(/,/g, "")) * (k ? 1000 : 1));
  if (!(amount > 0) || amount > 1e8) return null;
  const name = rest.filter((_, i) => i !== at).join(" ") || (sign || plus ? "Extra money" : "Something");
  return {
    kind: sign || plus ? "income" : "spend",
    name: name[0].toUpperCase() + name.slice(1),
    amount,
    offset,
  };
}

const WORDS = {
  food: "chai tea coffee food lunch dinner breakfast snack snacks momo momos samosa vada pav maggi biryani pizza burger mess canteen tiffin thali dosa idli zomato swiggy grocery groceries blinkit zepto instamart milk fruit fruits juice water cake icecream cafe roll rolls paratha chips cold drink coke 7up restaurant eat kfc dominos mcd",
  travel: "auto uber ola rapido metro bus petrol fuel diesel train cab taxi flight ticket parking toll rickshaw irctc travel scooty bike ride",
  study: "book books print prints printout xerox photocopy course class classes tuition coaching fee fees stationery pen pens notebook exam college lab udemy",
  fun: "movie movies netflix spotify prime hotstar party game games gaming concert gig trip drinks beer bowling pub club date steam cricket turf",
  health: "medicine medicines med meds doctor gym pharmacy haircut salon protein dentist hospital clinic chemist parlour sanitary pads",
  shopping: "clothes shirt tshirt shoes shoe sneakers jeans kurta hoodie dress amazon flipkart myntra meesho ajio nykaa scarf jacket bag watch headphones earphones earbuds phone case charger cover perfume makeup gift gifts skincare",
};
const LOOKUP = new Map(Object.entries(WORDS).flatMap(([cat, w]) => w.split(" ").map((x) => [x, cat])));

export function guessCat(name) {
  for (const w of String(name).toLowerCase().split(/[^a-z0-9]+/)) if (LOOKUP.has(w)) return LOOKUP.get(w);
  return "other";
}

/* ---------- should I buy it? ---------- */

export const QUESTIONS = [
  {
    key: "use",
    ask: "How often would you use it?",
    options: [["daily", "Most days"], ["weekly", "Every week"], ["few", "A few times"], ["once", "Once, for the memory"]],
  },
  {
    key: "have",
    ask: "Do you have something that already does the job?",
    options: [["none", "No"], ["worn", "Yes, but it’s worn out"], ["works", "Yes, and it works"]],
  },
  {
    key: "since",
    ask: "When did you start wanting it?",
    options: [["now", "Today"], ["week", "This week"], ["month", "Weeks ago"]],
  },
  {
    key: "why",
    ask: "What set it off?",
    options: [["need", "I ran into a need"], ["ad", "A reel or an ad"], ["sale", "A sale"], ["friends", "Friends have one"]],
  },
];

export const USES_A_YEAR = { daily: 300, weekly: 50, few: 6 };

export function waitDaysFor(price, income) {
  if (!income) return price < 500 ? 1 : 3;
  const share = price / income;
  return share <= 0.02 ? 1 : share <= 0.2 ? 3 : 7;
}

const RULES = {
  use: {
    daily: [3, "You’d use it most days"],
    weekly: [1, "You’d use it every week"],
    few: [-1, "You’d only use it a few times"],
    once: [1, "It’s for a memory, not a shelf"],
  },
  have: {
    none: [2, "Nothing you own does this job"],
    worn: [1, "The one you have is worn out"],
    works: [-3, "The one you have still works"],
  },
  since: {
    now: [-2, "You’ve wanted it for less than a day"],
    week: [0, null],
    month: [2, "You’ve wanted it for weeks and still do"],
  },
  why: {
    need: [3, "It started with a real need"],
    ad: [-2, "It started with a reel or an ad"],
    sale: [-1, "It started with a sale, not with you"],
    friends: [0, null],
  },
};

const WHY_WORDS = { need: "because you needed it", ad: "after a reel or an ad", sale: "because of a sale", friends: "because friends had one" };

export function judge({ price, answers, income = 0, available = null, decisions = [], daysToMoney = 0, weak = null }) {
  let score = 0;
  const reasons = [];
  const add = (points, text) => {
    score += points;
    if (text) reasons.push({ good: points > 0, text });
  };
  for (const key of ["use", "have", "since", "why"]) {
    const rule = RULES[key][answers[key]];
    if (rule) add(...rule);
  }

  const past = decisions.filter((d) => d.status === "bought" && d.worth != null && d.answers?.why === answers.why).slice(0, 5);
  const regrets = past.filter((d) => d.worth === false).length;
  if (past.length >= 2 && regrets * 2 >= past.length) {
    add(-2, `You regretted ${regrets} of the last ${past.length} things you bought ${WHY_WORDS[answers.why]}`);
  }

  if (weak) add(-1, `You said ${weak} get you`);

  let tooMuch = false;
  if (available != null) {
    const share = available > 0 ? price / available : Infinity;
    if (share > 1) {
      tooMuch = true;
      add(-3, available > 0 ? `It costs more than the ${rupees(available)} you have left this month` : "You have nothing left to spend this month");
    } else if (share > 0.35) add(-2, `It takes ${Math.round(share * 100)}% of what you have left this month`);
    else if (share <= 0.1) add(1, `It’s only ${Math.max(1, Math.round(share * 100))}% of what you have left this month`);
  } else if (income) {
    const share = price / income;
    if (share > 0.5) add(-3, "It takes more than half of a month’s money");
    else if (share > 0.2) add(-2, `It takes ${Math.round(share * 100)}% of a month’s money`);
    else if (share <= 0.05) add(1, "It’s a small part of your month");
  }

  let verdict = score >= 4 ? "buy" : score >= -1 ? "wait" : "skip";
  if (verdict === "buy" && tooMuch) verdict = "wait";
  if (verdict === "buy" && answers.since === "now" && answers.why !== "need") verdict = "wait";
  return { verdict, score, reasons, tooMuch, waitDays: tooMuch && daysToMoney > 0 ? daysToMoney : waitDaysFor(price, income) };
}

// "a DSLR camera" becomes "DSLR camera", so it can follow "the".
export function bare(item) {
  const t = String(item).trim().replace(/^(an?|the|my|some)\s+(?=\S)/i, "");
  return /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
}

/* ---------- making it personal ---------- */

export const LIVES = {
  student: { label: "Studying", bills: ["Mess", "Hostel or PG", "Recharge", "Bus or metro pass", "Subscriptions"], chips: ["Chai 20", "Auto 60", "Canteen 80"] },
  work: { label: "Working", bills: ["Rent", "Electricity", "Wi-Fi", "Recharge", "EMI", "Subscriptions"], chips: ["Coffee 120", "Metro 50", "Lunch 180"] },
  both: { label: "Doing both", bills: ["Rent", "Fees", "Recharge", "Bus or metro pass", "Subscriptions"], chips: ["Chai 20", "Metro 40", "Lunch 120"] },
  between: { label: "Figuring it out", bills: ["Rent", "Recharge", "Wi-Fi", "Subscriptions"], chips: ["Chai 20", "Auto 60", "Lunch 120"] },
};
export const lifeOf = (key) => (Object.hasOwn(LIVES, key ?? "") ? LIVES[key] : LIVES.between);

// "say" completes the sentence "You said ... get you".
export const WEAK = {
  food: { label: "Ordering food", say: "food orders", words: "zomato swiggy pizza burger biryani momos dominos kfc mcdonalds mcd takeaway delivery eatclub", eg: ["biryani", 349] },
  clothes: { label: "Clothes and shoes", say: "clothes and shoes", words: "clothes shirt tshirt shoes shoe sneakers jeans kurta hoodie dress jacket bag watch cap saree lehenga jersey jordans heels", eg: ["sneakers", 3499] },
  gadgets: { label: "Gadgets", say: "gadgets", words: "phone iphone laptop macbook tablet ipad headphones earphones earbuds airpods smartwatch speaker keyboard mouse camera monitor charger powerbank drone", eg: ["headphones", 1899] },
  beauty: { label: "Skincare and makeup", say: "skincare and makeup", words: "serum sunscreen lipstick makeup skincare perfume moisturiser moisturizer kajal foundation nykaa facewash", eg: ["a serum", 699] },
  games: { label: "Games", say: "games", words: "game games ps5 xbox playstation steam console controller skin skins bgmi valorant nintendo", eg: ["a game", 2999] },
  out: { label: "Going out", say: "nights out", words: "concert party club pub trip dinner movie drinks brunch cafe festival tickets ticket", eg: ["a concert ticket", 1999] },
  sales: { label: "Anything on sale", say: "sales", why: "sale", words: "" },
  reels: { label: "Whatever a reel shows me", say: "things you see in reels", why: "ad", words: "" },
};

export function weakHit(weak, item, why) {
  const said = String(item).toLowerCase().split(/[^a-z0-9]+/);
  const hit = (weak || []).find((k) => WEAK[k] && (WEAK[k].why ? WEAK[k].why === why : WEAK[k].words.split(" ").some((w) => said.includes(w))));
  return hit ? WEAK[hit].say : null;
}

export function exampleFor(weak) {
  const [item, price] = (weak || []).map((k) => WEAK[k]?.eg).find(Boolean) || WEAK.gadgets.eg;
  return { item, price };
}

export function greeting(name, hour) {
  const to = name ? `, ${name}` : "";
  if (hour < 5) return `Still up${to}?`;
  return `Good ${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}${to}.`;
}

/* ---------- asking a friend, inside the link itself ---------- */

export function encodeAsk({ item, price }) {
  const bytes = new TextEncoder().encode(JSON.stringify([item, price]));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeAsk(code) {
  try {
    const raw = atob(String(code).replace(/-/g, "+").replace(/_/g, "/"));
    const [item, price] = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    if (typeof item !== "string" || !item.trim() || !Number.isFinite(price) || price <= 0 || price > 1e8) return null;
    return { item: item.trim().slice(0, 40), price: Math.round(price) };
  } catch {
    return null;
  }
}

/* ---------- people who used the first version ---------- */

export function fromOldState(old, today) {
  if (!old || !old.setupComplete) return null;
  const goals = (Array.isArray(old.goals) ? old.goals : [])
    .filter((g) => g && g.name && g.cost > 0)
    .map((g, i) => ({ id: String(g.id || i), name: String(g.name).slice(0, 40), target: Math.round(g.cost), monthly: Math.round(g.monthly) || 0, deposits: [], created: today }));
  return { plan: null, hint: { income: Math.round(old.income) || 0, name: String(old.userName || "").slice(0, 20), ray: String(old.agentName || "").slice(0, 16) }, goals, entries: [], decisions: [], quiet: [] };
}
