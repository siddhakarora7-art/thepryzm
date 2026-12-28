// Pieces shared by every screen: wording, fill-in fields, buttons and the background colour.
import { $, calm, h } from "./dom.js";
import * as m from "./money.js";
import { play } from "./sound.js";
import { PLACES, middleOf, world } from "./world.js";

/* ---------- words ---------- */

export const dateWords = (key) => {
  const d = m.toDate(key);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", ...(sameYear ? {} : { year: "numeric" }) }).replace(/ /g, "\u00a0");
};
export const plural = (n, w) => `${n.toLocaleString("en-IN")} ${w}${n === 1 ? "" : "s"}`;
export const ordinal = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
export const digits = (v) => Math.min(1e8, Number(String(v).replace(/[^\d]/g, "")) || 0);

export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- buttons ---------- */

export const btn = (label, onclick, cls = "") => h("button", { type: "button", class: `btn ${cls}`, onclick }, label);
export const main = (label, onclick) => btn(label, onclick, "btn--main");
export const quiet = (label, onclick) => h("button", { type: "button", class: "quiet", onclick }, label);

// A small card over the page, for one thing at a time.
export function card(title, ...kids) {
  const box = $("#card");
  box.replaceChildren(h("div", { class: "panel-top" }, h("h2", { id: "cardTitle" }, title), h("button", { type: "button", class: "x", "aria-label": "Close", onclick: () => box.close() }, "×")), ...kids.flat().filter(Boolean));
  if (!box.open) box.showModal();
  box.scrollTop = 0;
  return box;
}

/* ---------- fields ---------- */

const ruler = h("span", { class: "ruler", "aria-hidden": "true" });
export function grow(input) {
  if (!input.isConnected) return;
  ruler.textContent = input.selectedOptions?.[0]?.text || input.value || input.placeholder || "0";
  input.parentElement.append(ruler);
  const w = ruler.getBoundingClientRect().width;
  ruler.remove();
  if (w) input.style.width = `calc(${Math.ceil(w)}px + .26em)`;
}

export function blank({ label, value = "", placeholder = "", money = false, max = 40, oninput }) {
  const input = h("input", { class: "blank", type: "text", "aria-label": label, placeholder, maxlength: money ? 11 : max, inputmode: money ? "numeric" : null, autocomplete: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "go" });
  input.value = money && value ? Number(value).toLocaleString("en-IN") : value;
  input.addEventListener("input", () => {
    if (money) {
      const n = digits(input.value);
      input.value = n ? n.toLocaleString("en-IN") : "";
    }
    grow(input);
    play.type(input.value.length);
    oninput?.();
  });
  input.addEventListener("focus", () => setTimeout(() => input.select(), 0));
  requestAnimationFrame(() => grow(input));
  return input;
}

export function wrong(input) {
  input.classList.remove("is-wrong");
  void input.offsetWidth;
  input.classList.add("is-wrong");
  play.sad();
  input.focus();
}

export const money = (input) => h("span", { class: "keep" }, "₹", input);

export function dayPicker(value, label) {
  const sel = h("select", { class: "blank", "aria-label": label }, Array.from({ length: 31 }, (_, i) => h("option", { value: i + 1 }, ordinal(i + 1))));
  sel.value = String(value);
  sel.addEventListener("change", () => grow(sel));
  requestAnimationFrame(() => grow(sel));
  return sel;
}

export function billRows(list, bills) {
  const add = (b = { name: "", amount: "" }, focus = false) => {
    const row = h("li", {},
      h("input", { "aria-label": "Bill name", placeholder: "Rent", maxlength: 40, value: b.name }),
      h("input", { "aria-label": "Bill amount in rupees", placeholder: "₹", inputmode: "numeric", value: b.amount || "" }),
      h("button", { type: "button", class: "x", "aria-label": "Remove this bill", onclick: () => row.remove() }, "×"));
    list.append(row);
    if (focus) row.querySelectorAll("input")[b.name ? 1 : 0].focus();
  };
  bills.forEach((b) => add(b));
  return {
    add,
    read: () => [...list.children].map((r) => {
      const [n, a] = r.querySelectorAll("input");
      return { name: n.value.trim() || "Bill", amount: digits(a.value) };
    }).filter((b) => b.amount),
  };
}

/* ---------- where in the sky we are ---------- */

const root = document.documentElement;
const GROUNDS = { marigold: "#FFB52E", aqua: "#74D3E2", lavender: "#C0B3EF", pink: "#F58DBD", ink: "#0C3B33", paper: "#DCE9E4" };
let now = "marigold";
export const place = () => now;
export const theme = (name) => { $('meta[name="theme-color"]').content = GROUNDS[name] || PLACES[name].sky[0]; };

// from: the element the new sky spreads out of. how: "fly" climbs or sinks there instead.
export function ground(name, from, { how, at } = {}) {
  const before = now;
  now = name;
  theme(name);
  const spot = at || (from ? middleOf(from) : null);
  if (world.ready) {
    root.classList.add("no-fade");
    root.dataset.ground = name;
    requestAnimationFrame(() => root.classList.remove("no-fade"));
    if (how === "fly" && before !== name) play.fly(PLACES[name].height >= PLACES[before].height);
    world.go(name, { how: how || (spot ? "wave" : "fade"), at: spot });
    return;
  }
  if (root.dataset.ground === name) return;
  const flood = $("#flood");
  if (!spot || calm() || !flood.animate) { root.dataset.ground = name; return; }
  const c = `${Math.round(spot.x)}px ${Math.round(spot.y)}px`;
  flood.style.background = GROUNDS[name];
  flood.animate([{ clipPath: `circle(0 at ${c})` }, { clipPath: `circle(150vmax at ${c})` }], { duration: 750, easing: "cubic-bezier(.5,0,.2,1)" }).onfinish = () => {
    root.classList.add("no-fade");
    root.dataset.ground = name;
    requestAnimationFrame(() => root.classList.remove("no-fade"));
  };
}
