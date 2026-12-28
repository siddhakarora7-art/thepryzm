// Ray's dares: small challenges judged from what you log, with something for him to wear when you win.
import { h } from "./dom.js";
import { DARES, PRIZES, dareState, dareText, dealDares, nextPrize, startDay, wins } from "./extras.js";
import * as m from "./money.js";
import { COLORS, WEAR, drawRay } from "./ray.js";
import { play } from "./sound.js";
import * as store from "./store.js";
import { card, main, plural, quiet } from "./ui.js";
import { world } from "./world.js";

const today = () => m.dayKey();
const ray = () => store.state.profile?.ray.name || "Ray";
const prizeName = (p) => (p.kind === "wear" ? `the ${WEAR[p.key].label.toLowerCase()}` : `${COLORS[p.key][2].toLowerCase()} ${ray()}`);
const current = () => store.state.dares.filter((d) => d.status === "on").sort((a, b) => b.at - a.at)[0];

// Has the dare been won or lost since we last looked?
export function judgeDare() {
  const d = current();
  if (!d) return;
  const r = dareState(d, store.state, today());
  if (r.status === "on") return;
  store.change((s) => { const x = s.dares.find((y) => y.id === d.id); x.status = r.status; x.end = today(); });
  if (r.status !== "won") return;
  const prize = PRIZES.find((p) => p.at === wins(store.state));
  setTimeout(() => { play.win(); world.rain(80); }, 250);
  const wear = () => store.change((s) => { s.profile ||= { name: "", life: null, weak: [], ray: { name: "Ray", color: "white", wear: "none" }, skipped: true }; s.profile.ray[prize.kind] = prize.key; });
  const face = h("div", { class: "account-ray" }, drawRay(prize?.kind === "wear" ? prize.key : null));
  if (prize?.kind === "color") { face.style.setProperty("--ray", COLORS[prize.key][0]); face.style.setProperty("--ray-side", COLORS[prize.key][1]); }
  const box = card("You did it.", face, h("p", {}, `${DARES[d.key].title}: done. ${prize ? `You’ve unlocked ${prizeName(prize)}.` : `That’s ${plural(wins(store.state), "dare")} won.`}`), h("div", { class: "row" }, prize ? main("Put it on him", () => { wear(); play.ray("ooh nice"); box.close(); }) : main("Next", () => box.close())));
}

export const onDare = () => Boolean(current());

export function daresPanel(act) {
  const s = store.state;
  const d = current();
  const prize = nextPrize(s);
  const toGo = prize && prize.at - wins(s);
  const reward = prize ? `Win ${toGo === 1 ? "one" : toGo}${wins(s) ? " more" : ""} to unlock ${prizeName(prize)}.` : `You’ve unlocked everything ${ray()} owns.`;
  if (d) {
    const r = dareState(d, s, today());
    const MARK = { done: "✓", now: "", later: "", broke: "×", missed: "×" };
    return h("div", { class: "dare dare--on" }, h("div", {}, h("h2", {}, DARES[d.key].title), h("p", {}, `${dareText(d)}${d.start > today() ? " Starts tomorrow." : ""}`)),
      h("ol", { class: "dots", "aria-label": `${r.days.filter((x) => x.is === "done").length} of ${r.days.length} days done` }, r.days.map((x) => h("li", { class: `is-${x.is}` }, h("i", { "aria-hidden": "true" }, MARK[x.is]), x.day === today() ? "Today" : m.toDate(x.day).toLocaleDateString("en-IN", { weekday: "short" })))),
      h("p", { class: "soft" }, "A day counts once it’s over and you’ve logged something, even if it’s “I spent nothing today”. ", quiet("Give up", () => act("Dare dropped", (x) => { x.dares.find((y) => y.id === d.id).status = "quit"; }))));
  }
  const last = [...s.dares].sort((a, b) => b.at - a.at)[0];
  const lost = last?.status === "lost" && last.end === today();
  return h("div", { class: "dare" }, h("h2", {}, lost ? `${DARES[last.key].title} got you. Go again?` : `${ray()} dares you`), h("p", {}, reward),
    h("div", { class: "dares" }, dealDares(s, today()).map((x) => h("button", { type: "button", class: "dare-card", onclick: () => {
      play.rise(500); setTimeout(() => play.chord("buy"), 480);
      act("Dare accepted", (y) => { y.dares.push({ id: store.uid(), key: x.key, weak: x.weak || null, start: startDay(x, y, today(), new Date().getHours()), end: null, at: Date.now(), status: "on" }); });
    } }, h("b", {}, DARES[x.key].title), h("span", {}, dareText(x))))));
}
