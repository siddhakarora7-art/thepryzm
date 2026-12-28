// What Chillar is allowed to yell about. Everything he says is worked out from the person's own numbers.
import { heavyDay, pace, spike, upTo, when } from "./ask.js";
import { DARES, dareState, habits, owed, wrap } from "./extras.js";
import { addDays, bare, daily, daysBetween, rupees, saved, weakHit } from "./money.js";

const spends = (s, day) => s.entries.filter((e) => e.kind === "spend" && e.day === day);
const dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// Most urgent first. "find" is what he flies to and points at; "loud" means he shouts it.
export function tips(s, view, { today, hour, now }) {
  const out = [];
  const tip = (id, text, o = {}) => out.push({ id, text, loud: false, ...o });
  if (!s.plan) {
    tip("setup", "OYE! I can’t help if I don’t know the numbers. One minute. Go!", { loud: true, act: { label: "Set it up", view: "today", find: "#todayTop .blank", focus: true } });
    tip("tempted", "Something tempting you? Ask Ray first. He’s mean, but he’s right.", { act: { label: "Ask Ray", view: "check", find: "#checkStep .blank", focus: true } });
    return out;
  }
  const d = daily(s, today);
  const logged = s.entries.some((e) => e.day === today) || s.quiet.includes(today);
  const ready = s.decisions.find((x) => x.status === "waiting" && x.until <= now);
  const review = s.decisions.find((x) => x.status === "bought" && x.worth == null && daysBetween(dayOf(x.decided || x.at), today) >= 7);
  const dare = s.dares.find((x) => x.status === "on");
  const debts = owed(s).filter((o) => daysBetween(o.split.day, today) >= 2);
  const goal = s.goals.find((g) => saved(g) < g.target);
  const near = s.goals.find((g) => saved(g) < g.target && saved(g) >= g.target * 0.8);

  if (d.cycle.start === today) tip("payday", "IT’S PAYDAY! Bills first, goals second, THEN chai.", { loud: true });
  if (ready) tip(`wait:${ready.id}`, `TIME’S UP! Still want the ${bare(ready.item)}?`, { loud: true, act: { label: "Decide", view: "today", find: ".prompts" } });
  if (d.leftToday < 0) tip("over", d.leftCycle > 0 ? `STOP! We’re ${rupees(-d.leftToday)} over today. Tomorrow’s only ${rupees(d.tomorrow ?? 0)} now.` : "STOP! The month’s money is gone. Nobody move.", { loud: true });
  const run = pace(s, today);
  if (run?.broke && d.leftCycle > 0) tip("pace", `At this speed we’re broke by ${when(run.broke)}. Payday’s ${when(run.payday)}. Under ${rupees(run.safe)} a day and we’re FINE.`, { loud: true, act: { label: "Where can I cut?", view: "goals", find: "#whatIf" } });
  const yesterday = addDays(today, -1);
  if (hour < 12 && !logged && yesterday >= d.cycle.start && s.entries.some((e) => e.day === yesterday)) {
    const y = daily(upTo(s, yesterday), yesterday).leftToday;
    tip("brief", `Morning! ${rupees(d.forToday)} for today. Yesterday we came in ${rupees(Math.abs(y))} ${y >= 0 ? "under. MORE of that." : "over. Let’s not talk about it."}`, { mood: y >= 0 ? "happy" : "sad" });
  }
  if (dare) {
    const r = dareState(dare, s, today);
    const n = r.days.findIndex((x) => x.is === "now") + 1;
    if (r.status === "on") tip("dare-on", n ? `Day ${n} of ${r.days.length}: “${DARES[dare.key].title}”. Don’t you DARE ruin this.` : `“${DARES[dare.key].title}” starts tomorrow. Stretch first.`, { act: { label: "Show me", view: "today", find: ".dare" } });
  }
  if (review) tip(`worth:${review.id}`, `Be honest. The ${bare(review.item)}. Worth it?`, { act: { label: "Answer", view: "today", find: ".prompts" } });
  if (!logged && hour >= 17) tip("log", "ARRE! You haven’t told me a thing today. What did we spend?", { loud: true, act: { label: "Log it", view: "today", find: "#quick", focus: true } });
  if (d.daysLeft <= 3 && d.leftCycle > 0 && d.cycle.start !== today) tip("nearly", `${d.daysLeft === 1 ? "Payday’s TOMORROW" : `${d.daysLeft} days to payday`} and ${rupees(d.leftCycle)} left. We can DO this.`);
  if (debts.length) { const o = debts[0]; tip(`owed:${o.split.id}`, `${o.person.name} STILL has your ${rupees(o.person.share)}. Want to give them a poke?`, { act: { label: "Poke them", view: "today", find: ".owed" } }); }
  if (near) tip(`near:${near.id}`, `${near.name} is ${Math.floor((saved(near) / near.target) * 100)}% there. SO CLOSE!`, { act: { label: "Look!", view: "goals", find: `[data-id="${near.id}"]` } });
  const jump = spike(s, today);
  if (jump) tip(`spike:${jump.cat}`, `${jump.cat} is at ${rupees(jump.now)}. This time last month? ${rupees(jump.was)}. What HAPPENED?`, { mood: "shock", act: { label: "Show me", view: "month", find: "#monthChart" } });
  const heavy = heavyDay(s, today);
  if (heavy) tip("heavy", `${heavy.name}s cost you about ${rupees(heavy.each)}. EVERY ${heavy.name}. I’ve been watching.`, { mood: "smug" });
  if (!s.goals.length) tip("goal", "What are we even saving FOR? Give me a dream!", { act: { label: "Add a goal", view: "goals", find: "#goalsTop .blank", focus: true } });
  if (wrap(s, d.cycle)) tip("month", "Your month’s ready. Ray has opinions. I’ve seen them. Yikes.", { act: { label: "Play it", view: "month", find: "#monthTop .btn--main" } });
  if (!dare) tip("dare", "You look bored. Take a dare. I DARE you to take a dare.", { act: { label: "Show me", view: "today", find: ".dare" } });
  const [habit] = habits(s, today);
  if (habit) tip("habit", `${habit.name}, ${habit.week} times a week? Want to see what that costs in a YEAR?`, { act: { label: "Scare me", view: "goals", find: "#whatIf" } });
  tip("tempted", "Something tempting you? Ask Ray first. He’s mean, but he’s right.", { act: { label: "Ask Ray", view: "check", find: "#checkStep .blank", focus: true } });
  if (goal && saved(goal) === 0) tip("feed", `${goal.name} has ₹0 in it. Feed it. FEED IT.`, { act: { label: "Feed it", view: "goals", find: `[data-id="${goal.id}"]` } });
  if (!s.splits.length) tip("split", "Paid for everyone again? Make them PAY. Nicely.", { act: { label: "Split a bill", view: "today", find: "#splitBill" } });
  // Things on the page you're already looking at come first among the calm ones.
  return out.map((t, i) => ({ t, k: i + (t.loud ? 0 : 20) - (t.act?.view === view ? 6 : 0) })).sort((a, b) => a.k - b.k).map((x) => x.t);
}

// What he says the moment you log something. Mostly nothing, or it stops being funny.
export function react(e, s, today) {
  if (e.kind === "income") return { text: "MONEY! Come to Chillar!", mood: "happy", loud: true };
  const same = spends(s, today).filter((x) => x.name.toLowerCase() === e.name.toLowerCase()).length;
  if (same >= 3) return { text: `${e.name} number ${same} today. Number ${same}!`, mood: "shock", loud: true };
  const left = s.plan ? daily(s, today).leftToday : null;
  if (left != null && left < 0 && left + e.amount >= 0) return { text: `And THAT one put us over. By ${rupees(-left)}.`, mood: "shock", loud: true };
  const weak = weakHit(s.profile?.weak, e.name, "");
  if (weak) return { text: `You SAID ${weak} get you. I was there!`, mood: "smug" };
  if (/zomato|swiggy|domino|kfc|mcd/i.test(e.name)) return { text: "The kitchen is RIGHT there.", mood: "smug" };
  if (e.amount >= 1000) return { text: `${rupees(e.amount)}?! I need to sit down.`, mood: "shock", loud: true };
  if (e.amount <= 10) return { text: "Every rupee counts. I should know. I AM one.", mood: "happy" };
  return null;
}

export const onVerdict = (v) => ({ skip: { text: "HA! Told you he’s mean.", mood: "smug" }, buy: { text: "Ray said YES? Screenshot it. That never happens.", mood: "shock", loud: true }, wait: { text: "We wait. I’ll be counting. LOUDLY.", mood: "smug" } })[v];

export const POKED = ["Hey! I’m legal tender!", "I’m worth EVERY rupee.", "Boop. Now go save something.", "I used to buy a toffee, you know. ONE toffee.", "Don’t spend me. I have a family.", "Paisa vasool, that’s me."];

export const TOUR = [
  { text: "Spent something? Type it HERE. Like “chai 20”. That’s it.", view: "today", find: "#quick" },
  { text: "Paid for the whole table? Split it here. They scan, you get paid.", view: "today", find: "#splitBill" },
  { text: "Ray’s dares. Win one and he gets a CROWN.", view: "today", find: ".dare" },
  { text: "Want to buy something? Ask Ray here FIRST. Always first.", view: "check", find: "#checkStep .blank" },
  { text: "Your dreams go here. Feed them.", view: "goals", find: "#goalsTop .blank, #goalsTop .btn" },
  { text: "And your roast lives up here. In SPACE. Off you go!", view: "month", find: "#monthTop h1" },
];
