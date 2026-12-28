// What people meet first: their name above the clouds, then the dive. Later visits get a short hello once a day.
import { $, calm, h } from "./dom.js";
import { dayKey, greeting } from "./money.js";
import { rayLook } from "./ray.js";
import { cap } from "./ui.js";

export const FILM_NOTES = [500, 200, 100, 50, 20, 10];
const LANDED = 5.55; // seconds into the film when Ray is whole and looking at you
const SEEN = "pryzm.opened";

let run = null;

// Words that light up one after another.
export const lit = (text, delay = 0) => text.split("\n").flatMap((line, l, all) => {
  const before = all.slice(0, l).join(" ").split(" ").filter(Boolean).length;
  const words = line.split(" ").map((w, i) => h("span", { class: "word", vars: { "--d": `${delay + (before + i) * 105}ms` } }, w));
  return [...words.flatMap((w) => [w, " "]), l < all.length - 1 && h("br")];
});

function begin() {
  const box = $("#sky");
  const { SKIES, skyAt } = run.mod;
  const time = skyAt(new Date().getHours());
  const sky = SKIES[time];
  run.sky = sky;
  box.dataset.ink = sky.ink ? "yes" : "no";
  sky.sky.forEach((c, i) => box.style.setProperty(`--sky${i + 1}`, c));
  $('meta[name="theme-color"]').content = sky.sky[0];
}

async function open(...kids) {
  const box = $("#sky");
  run?.stop?.();
  run = { t0: null, on: true };
  const mine = run;
  box.className = "sky";
  box.style.cssText = "";
  const canvas = h("canvas", { "aria-hidden": "true" });
  const say = h("div", { class: "sky-say", role: "status" });
  Object.assign(mine, { canvas, say, stop: () => { mine.on = false; mine.scene?.end(); removeEventListener("resize", mine.fit); } });
  box.replaceChildren(h("div", { class: "sky-bg" }), canvas, h("div", { class: "sky-white" }), say, ...kids);
  box.hidden = false;
  document.documentElement.classList.add("in-sky");
  $(".bar").inert = true; $("#main").inert = true;
  mine.mod = await import("./sky.js");
  begin();
  try {
    const scene = await mine.mod.makeSky(canvas, { sky: mine.sky, look: rayLook(), notes: FILM_NOTES });
    if (calm()) { scene.frame(0, null); canvas.classList.add("is-in"); return mine; } // One still picture, no film.
    mine.scene = scene;
  } catch { return mine; } // The colours and words are enough on their own.
  if (!mine.on) return mine;
  mine.fit = () => mine.scene.fit();
  addEventListener("resize", mine.fit);
  let last = performance.now();
  const tick = (now) => {
    if (!mine.on) return;
    mine.scene.pace(Math.min(100, now - last));
    last = now;
    const t = mine.t0 == null ? null : (now - mine.t0) / 1000;
    mine.scene.frame(now / 1000, t);
    if (t != null) mine.ontime?.(t);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  canvas.classList.add("is-in");
  return mine;
}

function close(at) {
  const box = $("#sky");
  const mine = run;
  document.documentElement.classList.remove("in-sky");
  $(".bar").inert = false; $("#main").inert = false;
  if (at) { box.style.setProperty("--ox", `${at.x}px`); box.style.setProperty("--oy", `${at.y}px`); }
  box.classList.add(calm() ? "is-fading" : "is-opening");
  $('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue("--ground").trim() || "#FFB52E";
  setTimeout(() => {
    if (run !== mine) return;
    mine.stop();
    box.hidden = true;
    box.replaceChildren();
    run = null;
  }, calm() ? 260 : 900);
}

// Move the page's own Ray to exactly where the film left him, then let him walk to his place.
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
  const mine = run;
  const box = $("#sky");
  box.classList.add("is-diving");
  const lines = [[1.75, `Nice to meet you,\n${name}.`], [3.7, "Your money,\nwhere you can see it."]];
  mine.t0 = performance.now();
  let done = false;
  mine.ontime = (t) => {
    if (lines.length && t > lines[0][0]) mine.say.replaceChildren(h("p", {}, lit(lines.shift()[1])));
    if (t > LANDED && !done) { done = true; ready(mine.scene.landing()); }
  };
  // A tap skips to the moment everything lands.
  const hurry = () => { const t = (performance.now() - mine.t0) / 1000; if (t > 0.5 && t < 4.6) { mine.t0 = performance.now() - 4600; lines.length = 0; mine.say.replaceChildren(); } };
  box.addEventListener("click", hurry);
  addEventListener("keydown", hurry, { once: true });
}

export function askInTheSky({ name, onname, onskip, fanRoot }) {
  const input = h("input", { id: "skyName", type: "text", maxlength: 20, placeholder: "Your name", autocomplete: "given-name", autocapitalize: "words", spellcheck: "false", enterkeyhint: "go", "aria-label": "Your name" });
  input.value = name || "";
  const form = h("form", { class: "sky-form", novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const n = cap(input.value.trim());
    if (!n) {
      form.classList.remove("is-wrong"); void form.offsetWidth; form.classList.add("is-wrong");
      input.focus();
      return;
    }
    if (form.dataset.sent) return;
    form.dataset.sent = "1";
    input.blur();
    $("#sky").focus({ preventScroll: true });
    if (!run?.scene) { onname(n); close(); return; }
    film(n, (landing) => {
      $("#helloStep").classList.add("is-waiting");
      onname(n, true);
      const walk = takeOver(fanRoot, landing);
      close(landing);
      setTimeout(() => { walk(); setTimeout(() => $("#helloStep").classList.remove("is-waiting"), 380); }, 520);
    });
  } }, input, h("button", { type: "submit", class: "btn btn--main" }, "Let me in"));
  const skip = h("button", { type: "button", class: "quiet sky-skip", onclick: () => { onskip(); close(); } }, "Skip setup");
  const mark = h("p", { class: "sky-brand" }, "Pryzm");
  // On a phone this would throw the keyboard over the view, so only with a mouse.
  if (matchMedia("(pointer: fine)").matches) setTimeout(() => input.isConnected && input.focus({ preventScroll: true }), 1700);
  open(mark, skip, h("div", { class: "sky-ask" },
    h("h1", { "aria-label": "See your money before it’s gone." }, h("span", { "aria-hidden": "true" }, lit("See your money\nbefore it’s gone.", 350))),
    h("p", { class: "sky-late" }, "What you can spend today, and a straight answer when something tempts you."),
    form,
    h("p", { class: "sky-late sky-fine" }, "No password, no account. Your answers stay in this browser.")));
}

export function playAgain(name) {
  open().then((mine) => {
    if (!mine.scene) { close(); return; }
    film(name || "friend", (landing) => close(landing));
  });
}

// Once a day, on the first open.
export function sayHello(name, from) {
  let seen = null;
  try { seen = localStorage.getItem(SEEN); localStorage.setItem(SEEN, dayKey()); } catch { return; }
  if (seen === dayKey() || calm()) return;
  const [a, b] = greeting(name, new Date().getHours()).split(", ");
  let gone = false;
  const go = () => { if (gone) return; gone = true; const r = from()?.getBoundingClientRect(); close(r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null); };
  open(h("div", { class: "sky-ask sky-ask--hello" }, h("p", { class: "sky-hello" }, lit(b ? `${a},\n${b}` : a, 80))));
  $("#sky").addEventListener("click", go, { once: true });
  setTimeout(go, 1900);
}

export const markSeen = () => { try { localStorage.setItem(SEEN, dayKey()); } catch { /* private window */ } };
