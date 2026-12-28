// Splitting a bill: your share is a spend, theirs is money on its way back.
import { $, h } from "./dom.js";
import { MOST_OWED, encodeOwe, isUpi, owed, parseSplit, shares, splitNames, upiLink } from "./extras.js";
import * as m from "./money.js";
import { play } from "./sound.js";
import * as store from "./store.js";
import { btn, cap, card, dateWords, digits, main, quiet } from "./ui.js";
import { world } from "./world.js";

const SITE = "https://www.thepryzm.in/";
const { rupees } = m;
const today = () => m.dayKey();
const from = () => store.state.profile?.name || "";

export function makeSplit({ name, total, who, offset = 0 }, act) {
  const { each, mine } = shares(total, who.length);
  const day = m.addDays(today(), offset);
  const id = store.uid();
  const cat = m.guessCat(name);
  play.coin(3);
  act(`${rupees(each)} each. Your share is logged.`, (s) => {
    s.entries.push({ id: store.uid(), kind: "spend", name, amount: mine, cat: cat === "other" ? "food" : cat, day, at: Date.now() });
    s.splits.push({ id, name, total, day, at: Date.now(), people: who.map((n) => ({ name: n, share: each })) });
  });
  collect(id);
}

export function openSplit(act, preset = {}) {
  const what = h("input", { type: "text", maxlength: 40, placeholder: "Pizza", value: preset.name || "" });
  const total = h("input", { inputmode: "numeric", maxlength: 9, placeholder: "840", value: preset.total || "" });
  const who = h("input", { type: "text", maxlength: 200, placeholder: "Rahul, Aman, Priya", autocapitalize: "words" });
  const line = h("p", { class: "split-line", "aria-live": "polite" }, "Equal shares, worked out for you.");
  const read = () => ({ name: cap(what.value.trim()), total: digits(total.value), who: splitNames(who.value) });
  const tell = () => { const r = read(); if (r.total && r.who.length) { const s = shares(r.total, r.who.length); line.textContent = s.each ? `${rupees(s.each)} each. Pizza night costs you ${rupees(s.mine)}, not ${rupees(r.total)}.`.replace("Pizza night", r.name || "This") : "That’s too little to split."; } };
  [what, total, who].forEach((i) => i.addEventListener("input", tell));
  card("Split a bill", h("form", { class: "fields", novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const r = read();
    const miss = !r.name ? what : !r.total ? total : !r.who.length || !shares(r.total, r.who.length).each ? who : null;
    if (miss) { play.sad(); miss.focus(); return; }
    makeSplit(r, act);
  } }, h("label", { class: "field" }, "What was it?", what), h("label", { class: "field" }, "What you paid in total (₹)", total), h("label", { class: "field" }, "Who with? Leave yourself out", who), line, h("button", { type: "submit", class: "btn btn--main" }, "Split it")),
  h("p", { class: "account-fine" }, "Quicker next time: type “pizza 840 with Rahul, Aman” on Today."));
  what.focus();
}

const askText = (p, x) => `${p.name}, your share of ${x.name.toLowerCase()} is ${rupees(p.share)}.`;
const askUrl = (p, x) => `${SITE}#owe=${encodeOwe({ from: from(), item: x.name, amount: p.share, upi: store.state.upi })}`;

export async function askFor(p, x) {
  const text = askText(p, x); const url = askUrl(p, x);
  if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener");
}

async function qr(text) {
  const make = (await import("../vendor/qrcode.js")).default;
  const code = make(0, "M");
  code.addData(text);
  code.make();
  const n = code.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) if (code.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
  return h("svg", { class: "qr", viewBox: `0 0 ${n + 8} ${n + 8}`, role: "img", "aria-label": "UPI QR code" }, h("rect", { width: n + 8, height: n + 8, fill: "#fff" }), h("path", { d, fill: "#000" }));
}

// Everyone owes the same, so one code on your screen works for the whole table.
export function collect(id) {
  const x = store.state.splits.find((s) => s.id === id);
  if (!x) return;
  const left = x.people.filter((p) => !p.paid);
  const each = left[0]?.share || 0;
  const { upi } = store.state;
  const spot = h("div", { class: "qr-spot" });
  if (upi && each && each <= MOST_OWED) qr(upiLink({ upi, from: from(), amount: each, item: x.name })).then((el) => spot.replaceChildren(el, h("p", {}, `Scan with any UPI app to pay ${rupees(each)} to ${upi}`)));
  const field = h("input", { type: "text", inputmode: "email", autocapitalize: "off", autocomplete: "off", spellcheck: "false", placeholder: "name@okaxis", maxlength: 100, value: upi });
  const bad = h("p", { class: "account-say", role: "alert", hidden: true }, "That doesn’t look like a UPI ID. It has an @ in the middle, like name@okaxis.");
  const save = h("form", { class: "mini", onsubmit: (e) => { e.preventDefault(); const v = field.value.trim(); if (v && !isUpi(v)) { bad.hidden = false; field.focus(); return; } store.change((s) => { s.upi = v; }); collect(id); } }, field, h("button", { type: "submit", class: "btn btn--small btn--main" }, "Save"));
  card(`${rupees(each)} each`, spot,
    h("ul", { class: "lines" }, left.map((p) => h("li", {}, h("span", { class: "what" }, p.name), btn("Ask", () => askFor(p, x), "btn--small")))),
    upi ? h("div", { class: "row" }, quiet("Change my UPI ID", (e) => { e.currentTarget.parentElement.replaceWith(save); field.focus(); })) : h("div", { class: "upi-ask" }, h("label", { class: "field" }, "Add your UPI ID and they can pay in one tap"), save), bad);
}

export function owedList(act) {
  const list = owed(store.state);
  if (!list.length) return null;
  const paid = (x, p) => {
    play.coin(3); play.home();
    world.rain(14);
    act(`${p.name} paid you back`, (s) => {
      const split = s.splits.find((y) => y.id === x.id);
      split.people.find((q) => q.name === p.name && !q.paid).paid = true;
      // From an earlier month, it arrives as new money in this one.
      const c = m.cycleFor(today(), s.plan?.payday || 1);
      const o = s.plan?.opening;
      if (split.day < c.start || (o && o.day >= c.start && split.at < o.at)) s.entries.push({ id: store.uid(), kind: "income", name: `${p.name} paid back`, amount: p.share, cat: "other", day: today(), at: Date.now() });
    });
  };
  return h("div", { class: "owed" }, h("h2", {}, `${rupees(list.reduce((t, o) => t + o.person.share, 0))} is with friends`),
    h("ul", { class: "lines lines--wait" }, list.map(({ split: x, person: p }) => h("li", {}, h("span", { class: "what" }, p.name, h("small", {}, `${x.name}, ${dateWords(x.day)}`)), h("span", { class: "sum" }, rupees(p.share)),
      btn("Ask", () => collect(x.id), "btn--small"), btn("Paid", () => paid(x, p), "btn--small btn--main")))));
}

// What the friend sees when they open the link.
export function oweScreen(q, toast) {
  const who = q.from || "Your friend";
  const tell = `Paid ${rupees(q.amount)} for ${q.item.toLowerCase()}.`;
  const copy = async () => { try { await navigator.clipboard.writeText(q.upi); toast("UPI ID copied"); } catch { toast(q.upi); } };
  const phone = matchMedia("(pointer: coarse)").matches;
  return h("div", { class: "enter" }, h("h1", { class: "huge ask" }, `${who} paid for ${q.item.toLowerCase()}. Your share is ${rupees(q.amount)}.`),
    h("div", { class: "row" }, q.upi && phone && h("a", { class: "btn btn--main", href: upiLink({ upi: q.upi, from: q.from, amount: q.amount, item: q.item }), onclick: () => play.away() }, "Pay with UPI"), q.upi && btn(phone ? "Copy UPI ID" : `Copy ${q.upi}`, copy, phone ? "" : "btn--main"),
      h("a", { class: "btn", href: `https://wa.me/?text=${encodeURIComponent(tell)}`, target: "_blank", rel: "noopener", onclick: () => { play.chord("buy"); world.rain(30); } }, "I’ve paid, tell them")),
    h("p", { class: "note-line", style: "max-width:34em" }, q.upi ? `Only pay if you know ${q.from ? who : "who sent this"}. The money goes straight to ${q.upi}. Pryzm never touches it and can’t get it back.` : `Pay ${who} however you usually do.`),
    h("div", { class: "row" }, h("a", { href: "#check" }, "What is Pryzm?")));
}
export { parseSplit };
