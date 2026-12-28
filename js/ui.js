// Pieces shared by every screen: wording, fill-in fields, buttons and the background colour.
import { $, calm, h } from "./dom.js";
import * as m from "./money.js";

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

/* ---------- fields ---------- */

const ruler = h("span", { class: "ruler", "aria-hidden": "true" });
export function grow(input) {
  if (!input.isConnected) return;
  ruler.textContent = input.selectedOptions?.[0]?.text || input.value || input.placeholder || "0";
  input.parentElement.append(ruler);
  input.style.width = `calc(${Math.ceil(ruler.getBoundingClientRect().width)}px + .26em)`;
  ruler.remove();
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

/* ---------- ground colour ---------- */

const root = document.documentElement;

const GROUNDS = { marigold: "#FFB52E", aqua: "#74D3E2", lavender: "#C0B3EF", pink: "#F58DBD", ink: "#0C3B33", paper: "#DCE9E4" };
export function ground(name, from) {
  if (root.dataset.ground === name) return;
  $('meta[name="theme-color"]').content = GROUNDS[name];
  const flood = $("#flood");
  if (!from || calm() || !flood.animate) { root.dataset.ground = name; return; }
  const r = from.getBoundingClientRect();
  const at = `${Math.round(r.left + r.width / 2)}px ${Math.round(r.top + r.height / 2)}px`;
  flood.style.background = GROUNDS[name];
  flood.animate([{ clipPath: `circle(0 at ${at})` }, { clipPath: `circle(150vmax at ${at})` }], { duration: 750, easing: "cubic-bezier(.5,0,.2,1)" }).onfinish = () => {
    root.classList.add("no-fade");
    root.dataset.ground = name;
    requestAnimationFrame(() => root.classList.remove("no-fade"));
  };
}

