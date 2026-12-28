// The sign-in card, and what you see there once you're in.
import * as cloud from "./cloud.js";
import { $, h } from "./dom.js";
import { drawRay } from "./ray.js";
import { play } from "./sound.js";
import { btn, main, quiet } from "./ui.js";
import { world } from "./world.js";

const box = () => $("#account");
// Google refuses to sign people in inside the browsers built into Instagram, Facebook and the like.
const trapped = () => /Instagram|FBAN|FBAV|FB_IAB|Line\/|Snapchat|LinkedInApp|; wv\)/i.test(navigator.userAgent);

const GOOGLE = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.2z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.3-9H4.4v5.7C8 41.1 15.4 46 24 46z"/><path fill="#FBBC05" d="M11.7 28.3a13.3 13.3 0 0 1 0-8.5v-5.7H4.4a22 22 0 0 0 0 19.8z"/><path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.4 2 8 6.9 4.4 14.1l7.3 5.7c1.8-5.2 6.6-9 12.3-9z"/></svg>';

const sayBox = () => h("p", { class: "account-say", role: "alert", hidden: true });
const tell = (el, text) => { el.textContent = text; el.hidden = !text; };

let done = null;

export function openAccount({ isNew = false, onin } = {}) {
  done = onin || null;
  if (cloud.account().on) paintIn(); else paintOut(isNew);
  if (!box().open) box().showModal();
  if (cloud.hasCloud) cloud.start().catch(() => {}); // Ready before they tap, so the Google window isn't blocked.
}

const close = () => box().close();
const top = (title) => h("div", { class: "panel-top" }, h("h2", { id: "accountTitle" }, title), h("button", { type: "button", class: "x", "aria-label": "Close", onclick: close }, "×"));

function busy(on) { box().classList.toggle("is-busy", on); box().querySelectorAll("button, input").forEach((b) => { b.disabled = on; }); }

async function attempt(work, line) {
  tell(line, "");
  busy(true);
  try {
    const state = await work();
    play.win();
    world.rain(30);
    close();
    done?.(state);
  } catch (e) {
    busy(false);
    const why = cloud.explain(e);
    if (why) { tell(line, why); play.sad(); }
  }
}

function paintOut(isNew) {
  const say = sayBox();
  const google = h("button", { type: "button", class: "btn google", onclick: () => attempt(cloud.withGoogle, say) }, h("span", { class: "g" }), "Continue with Google");
  google.firstChild.innerHTML = GOOGLE;
  const email = h("input", { type: "email", name: "email", autocomplete: "username", required: true, inputmode: "email" });
  const pass = h("input", { type: "password", name: "password", autocomplete: isNew ? "new-password" : "current-password", required: true, minlength: isNew ? 8 : null });
  const form = h("form", { class: "fields", novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.value.trim())) { tell(say, "Type your email address."); email.focus(); return; }
    if (!pass.value || (isNew && pass.value.length < 8)) { tell(say, isNew ? "Use at least 8 characters for the password." : "Type your password."); pass.focus(); return; }
    attempt(() => cloud.withEmail(email.value.trim(), pass.value, isNew), say);
  } },
  h("label", { class: "field" }, "Email", email),
  h("label", { class: "field" }, isNew ? "Choose a password (8 characters or more)" : "Password", pass),
  h("button", { type: "submit", class: "btn btn--main" }, isNew ? "Create my account" : "Sign in"));
  const swap = (to) => { const was = email.value; paintOut(to); $("input[type=email]", box()).value = was; };
  box().replaceChildren(top(isNew ? "Keep it on every phone" : "Welcome back"),
    h("div", { class: "account-ray" }, drawRay()),
    h("p", {}, isNew ? "Make an account and your Pryzm follows you to any phone or laptop." : "Sign in and your Pryzm appears on this device."),
    trapped() ? h("p", { class: "account-note" }, "Google sign-in doesn’t work inside this app. Use email here, or open thepryzm.in in your browser.") : google,
    h("p", { class: "account-or" }, trapped() ? "" : "or use email"), form, say,
    h("div", { class: "row" }, quiet(isNew ? "I already have an account" : "Make a new account", () => swap(!isNew)),
      !isNew && quiet("Forgot password?", async () => {
        const to = email.value.trim();
        if (!/^\S+@\S+\.\S+$/.test(to)) { tell(say, "Type your email above first, then tap this again."); email.focus(); return; }
        try { await cloud.resetPassword(to); tell(say, "If that email has an account, a reset link is on its way. Check spam too."); } catch (e) { tell(say, cloud.explain(e)); }
      })),
    h("p", { class: "account-fine" }, "By continuing you agree to the ", h("a", { href: "#privacy", onclick: close }, "privacy notes and terms"), ". If you’re under 18, ask a parent first."));
}

export function statusLine() {
  const a = cloud.account();
  const mins = Math.round((Date.now() - a.savedAt) / 6e4);
  return { busy: "Saving…", saved: `Saved ${mins < 1 ? "just now" : `${mins} min ago`}`, offline: "Offline. It will save when you’re back.", error: "Couldn’t save. Pryzm keeps trying.", off: "" }[a.status];
}

function paintIn() {
  const a = cloud.account();
  const say = sayBox();
  const pass = h("input", { type: "password", autocomplete: "current-password", "aria-label": "Your password" });
  const sure = h("div", { class: "account-delete", hidden: true },
    h("p", {}, "This removes your account and everything saved in it. It can’t be undone."),
    !a.google && h("label", { class: "field" }, "Your password", pass),
    h("div", { class: "row" }, btn("Delete it all", async () => {
      busy(true);
      try { await cloud.deleteAccount(pass.value); close(); done?.(null); } catch (e) { busy(false); tell(say, cloud.explain(e) || "Not deleted."); }
    }, "btn--small btn--danger"), btn("Keep my account", () => { sure.hidden = true; }, "btn--small")));
  box().replaceChildren(top("Your account"), h("div", { class: "account-ray" }, drawRay()),
    h("p", { class: "account-who" }, a.email), h("p", { id: "accountStatus" }, statusLine()),
    h("div", { class: "row" }, main("Save now", () => cloud.sync().catch(() => {})), btn("Sign out", async () => {
      busy(true);
      try { await cloud.leave(); close(); done?.(null); } catch { busy(false); tell(say, "Couldn’t save your latest changes, so you’re still signed in. Try again when you’re online."); }
    })),
    h("p", { class: "account-fine" }, "Signing out clears Pryzm from this device. Your account keeps everything."),
    say, h("div", { class: "row" }, quiet("Delete my account", () => { sure.hidden = false; })), sure);
}

cloud.onCloud(() => { const el = $("#accountStatus"); if (el) el.textContent = statusLine(); });
