// Browsers built into Instagram and friends keep their own storage and can't save files. This finds a way out,
// and carries what someone has already entered with them.
import { h } from "./dom.js";
import { pack, unpack } from "./extras.js";
import * as store from "./store.js";
import { card, main, quiet } from "./ui.js";

const UA = navigator.userAgent;
export const inApp = /Instagram/i.test(UA) ? "Instagram" : /FBAN|FBAV|FB_IAB/i.test(UA) ? "Facebook" : /Snapchat/i.test(UA) ? "Snapchat" : /LinkedInApp/i.test(UA) ? "LinkedIn" : /; wv\)|Line\//i.test(UA) ? "this app" : null;
const android = /android/i.test(UA);
export const outside = android ? "Chrome" : "Safari";

const link = () => {
  const { gone, when, ...mine } = store.snapshot();
  const code = mine.profile ? pack(mine) : "";
  return `www.thepryzm.in/${code && code.length < 60000 ? `#carry=${code}` : ""}`;
};

export const wayOut = (to = link()) => (android ? `intent://${to}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(`https://${to}`)};end` : `x-safari-https://${to}`);

export function openOutside() {
  const to = link();
  location.href = wayOut(to);
  // If the app swallowed that, say how to do it by hand.
  setTimeout(() => { if (!document.hidden) byHand(to); }, 1600);
}

function byHand(to) {
  const said = h("p", { role: "status" });
  card(`Open it in ${outside}`, h("p", {}, `Copy your link, open ${outside}, and paste it in the address bar. Everything you’ve entered is inside the link, so keep it to yourself.`),
    h("div", { class: "row" }, main("Copy my link", async () => { try { await navigator.clipboard.writeText(`https://${to}`); said.textContent = "Copied."; } catch { said.textContent = "Copying is blocked here. Tap the ••• menu and choose “Open in external browser”."; } })), said);
}

// Only into an empty Pryzm: a link must never change one that is already in use.
export function arrive(code) {
  const s = store.state;
  if (s.plan || s.entries.length || s.goals.length) return "busy";
  try {
    const raw = unpack(code);
    if (raw?.v !== 2) return "bad";
    store.takeIn(raw);
    return "ok";
  } catch { return "bad"; }
}

export const cantSave = () => card("One step first", h("p", {}, `${inApp === "this app" ? "This app" : inApp} can’t save files. Open Pryzm in ${outside} and try again there. Everything you’ve entered comes with you.`), h("div", { class: "row" }, main(`Open in ${outside}`, openOutside)));

export function showPicture(canvas) {
  card("Your picture", h("img", { class: "shot", src: canvas.toDataURL("image/jpeg", 0.92), alt: "Your story picture" }), h("p", {}, `Press and hold the picture to save it. If nothing happens, open Pryzm in ${outside} first.`), h("div", { class: "row" }, quiet(`Open in ${outside}`, openOutside)));
}
