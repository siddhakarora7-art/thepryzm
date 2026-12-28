// What people meet first: their name above the clouds, then the dive. Later visits get a short hello once a day.
import { $, calm, h, lit } from "./dom.js";
import { dayKey, greeting } from "./money.js";
import { air, play, soundButton } from "./sound.js";
import { cap, ground, place, theme } from "./ui.js";
import { skyAt, world } from "./world.js";

export const FILM_NOTES = [500, 200, 100, 50, 20, 10];
const LANDED = 5.55; // seconds into the film when Ray is whole and looking at you
const SEEN = "pryzm.opened";
const root = document.documentElement;
const time = () => skyAt(new Date().getHours());

let back = "marigold";

function open(...kids) {
  const box = $("#sky");
  back = place();
  root.classList.add("in-sky");
  $(".bar").inert = true; $("#main").inert = true;
  box.className = "sky";
  box.dataset.time = time();
  root.dataset.sky = time();
  box.replaceChildren(h("div", { class: "sky-say", role: "status" }), ...kids);
  box.hidden = false;
  theme(time());
  world.gate = 1;
  world.stay(time());
}

function shut() {
  const box = $("#sky");
  root.classList.remove("in-sky");
  delete root.dataset.sky;
  $(".bar").inert = false; $("#main").inert = false;
  world.gate = 0;
  box.classList.add("is-fading");
  air(false);
  setTimeout(() => { if (!box.classList.contains("is-fading")) return; box.hidden = true; box.replaceChildren(); }, calm() ? 60 : 420);
}

// Put the page's own Ray exactly where the film left him, then let him walk to his place.
function takeOver(fanRoot, landing) {
  const r = fanRoot.getBoundingClientRect();
  const u = r.width / 372;
  const px = r.left + r.width / 2; const py = r.bottom - 34 * u;
  fanRoot.style.transformOrigin = `50% calc(100% - ${34 * u}px)`;
  fanRoot.style.transition = "none";
  fanRoot.style.transform = `translate(${landing.x - px}px, ${landing.y - py}px) scale(${landing.u / u})`;
  void fanRoot.offsetWidth;
  return () => {
    fanRoot.style.transition = "transform .95s cubic-bezier(.6,.02,.2,1)";
    fanRoot.style.transform = "";
    setTimeout(() => { fanRoot.style.transition = ""; fanRoot.style.transformOrigin = ""; }, 1000);
  };
}

function film(name, ready) {
  const box = $("#sky");
  box.classList.add("is-diving");
  const say = (text) => () => { $(".sky-say", box).replaceChildren(h("p", {}, lit(text))); text.split(/\s+/).forEach((_, i) => setTimeout(() => play.spark(i), i * 105)); };
  const cues = [
    [0.02, () => play.fly(false)], [1.75, say(`Nice to meet you,\n${name}.`)], [3.1, () => play.fly(true)], [3.7, say("Your money,\nwhere you can see it.")],
    ...[4.1, 4.18, 4.26, 4.34, 4.42, 4.5].map((t) => [t, () => play.notes(2)]), [4.68, () => play.coin(2)],
    [LANDED, () => ready(world.landing())],
  ];
  world.onfilm = (t) => { while (cues.length && t >= cues[0][0]) cues.shift()[1](); };
  world.playFilm();
  // A tap skips to the moment everything lands.
  const hurry = () => { if (world.filmAt == null || world.filmAt < 0.5 || world.filmAt > 4.5) return; cues.splice(0, Math.max(0, cues.length - 2)); world.hurryFilm(4.6); };
  box.addEventListener("click", hurry);
  addEventListener("keydown", hurry, { once: true });
}

function land(landing, to) {
  world.endFilm();
  world.pop();
  play.boom(0.5);
  play.chord("buy");
  shut();
  ground(to, null, { at: landing });
}

export function askInTheSky({ name, onname, onskip, onsignin, fanRoot }) {
  const input = h("input", { id: "skyName", type: "text", maxlength: 20, placeholder: "Your name", autocomplete: "given-name", autocapitalize: "words", spellcheck: "false", enterkeyhint: "go", "aria-label": "Your name" });
  input.value = name || "";
  input.addEventListener("input", () => play.type(input.value.length));
  const form = h("form", { class: "sky-form", novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const n = cap(input.value.trim());
    if (!n) {
      form.classList.remove("is-wrong"); void form.offsetWidth; form.classList.add("is-wrong");
      play.sad();
      input.focus();
      return;
    }
    if (form.dataset.sent) return;
    form.dataset.sent = "1";
    input.blur();
    $("#sky").focus({ preventScroll: true });
    if (!world.ready || calm()) { shut(); onname(n); return; }
    film(n, (landing) => {
      $("#helloStep").classList.add("is-waiting");
      land(landing, "lavender");
      onname(n, true);
      const walk = takeOver(fanRoot, landing);
      setTimeout(() => { walk(); setTimeout(() => $("#helloStep").classList.remove("is-waiting"), 380); }, 620);
    });
  } }, input, h("button", { type: "submit", class: "btn btn--main" }, "Let me in"));
  // On a phone this would throw the keyboard over the view, so only with a mouse.
  if (matchMedia("(pointer: fine)").matches) setTimeout(() => input.isConnected && input.focus({ preventScroll: true }), 1700);
  open(h("p", { class: "sky-brand" }, "Pryzm"),
    h("div", { class: "sky-top" }, soundButton(), h("button", { type: "button", class: "quiet", onclick: () => { shut(); onskip(); } }, "Skip setup")),
    h("div", { class: "sky-ask" },
      h("h1", { "aria-label": "See your money before it’s gone." }, h("span", { "aria-hidden": "true" }, lit("See your money\nbefore it’s gone.", 350))),
      h("p", { class: "sky-late" }, "What you can spend today, and a straight answer when something tempts you."),
      form,
      h("div", { class: "sky-late sky-fine", id: "skyAccount" }, onsignin
        ? h("p", {}, "Been here before? ", h("button", { type: "button", class: "quiet", onclick: () => onsignin(input) }, "Sign in"))
        : h("p", {}, "No password needed. Your answers stay in this browser."))));
  // The air starts moving with the first touch; browsers don't allow it sooner.
  const breathe = () => setTimeout(() => { if (root.classList.contains("in-sky")) air(true); }, 120);
  $("#sky").addEventListener("pointerdown", breathe, { once: true });
  $("#sky").addEventListener("keydown", breathe, { once: true });
}

export const leaveSky = shut;

export function playAgain(name) {
  if (!world.ready || calm()) return;
  open(h("div", { class: "sky-top" }, soundButton()));
  air(true);
  const to = back;
  film(name || "friend", (landing) => land(landing, to));
}

// Once a day, on the first open.
export function sayHello(name, from) {
  let seen = null;
  try { seen = localStorage.getItem(SEEN); localStorage.setItem(SEEN, dayKey()); } catch { return; }
  if (seen === dayKey() || calm()) return;
  const [a, b] = greeting(name, new Date().getHours()).split(", ");
  open(h("div", { class: "sky-ask sky-ask--hello" }, h("p", { class: "sky-hello" }, lit(b ? `${a},\n${b}` : a, 80))));
  const to = back;
  let gone = false;
  const go = () => { if (gone) return; gone = true; shut(); requestAnimationFrame(() => ground(to, from() || document.body)); };
  $("#sky").addEventListener("click", go, { once: true });
  setTimeout(go, 1900);
}

export const markSeen = () => { try { localStorage.setItem(SEEN, dayKey()); } catch { /* private window */ } };
