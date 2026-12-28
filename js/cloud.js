// Accounts and syncing. The phone's own copy always comes first; the cloud copy follows it.
import { CLOUD } from "./cloud-config.js";
import * as store from "./store.js";

// Automated tests run against a pretend Firebase on the same computer.
const testing = () => { try { return location.hostname === "localhost" ? JSON.parse(localStorage.getItem("pryzm.testcloud")) : null; } catch { return null; } };
const config = CLOUD || testing();
const WHO = "pryzm.uid";

export const hasCloud = Boolean(config);
let sdk; let auth; let user = null; let starting = null;
let status = "off"; // off, busy, saved, offline, error
let savedAt = 0;
const listeners = new Set();
export const onCloud = (fn) => listeners.add(fn);
const tell = (next) => { if (next) status = next; listeners.forEach((fn) => fn()); };
export const account = () => ({ on: Boolean(user), email: user?.email || "", name: user?.displayName || "", google: Boolean(user?.providerData?.some((p) => p.providerId === "google.com")), status, savedAt });

const remembered = () => { try { return localStorage.getItem(WHO); } catch { return null; } };
const remember = (uid) => { try { if (uid) localStorage.setItem(WHO, uid); else localStorage.removeItem(WHO); } catch { /* private window */ } };

// Loaded only when someone signs in, or already has.
export function start() {
  starting ||= (async () => {
    sdk = await import("../vendor/firebase-auth.js");
    const app = sdk.initializeApp({ apiKey: config.apiKey, authDomain: config.authDomain, projectId: config.projectId });
    auth = sdk.initializeAuth(app, { persistence: [sdk.indexedDBLocalPersistence, sdk.browserLocalPersistence], popupRedirectResolver: sdk.browserPopupRedirectResolver });
    if (config.authEmulator) sdk.connectAuthEmulator(auth, config.authEmulator, { disableWarnings: true });
    await new Promise((ok) => {
      sdk.onAuthStateChanged(auth, (u) => { user = u; ok(); if (!u && remembered()) { remember(null); tell("off"); } });
    });
  })().catch((e) => { starting = null; throw e; });
  return starting;
}

/* ---------- the cloud copy ---------- */

const home = () => `projects/${config.projectId}/databases/(default)/documents`;
const mine = () => `${home()}/people/${user.uid}`;

async function call(method, path, body) {
  const res = await fetch(`${config.firestore || "https://firestore.googleapis.com"}/v1/${path}`, { method, cache: "no-store", headers: { Authorization: `Bearer ${await user.getIdToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
  if (res.status === 404) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error?.message || res.statusText), { status: res.status, code: data.error?.status });
  return data;
}

const tidy = (s) => { const { v, hint, ...rest } = store.clean(s); return JSON.stringify({ v: 2, hint, ...rest }); };

const SYNCED = "pryzm.synced";
function known(uid) { try { if (uid) localStorage.setItem(SYNCED, uid); return localStorage.getItem(SYNCED) === user?.uid; } catch { return false; } }
async function gone() {
  await sdk.signOut(auth).catch(() => {});
  user = null;
  remember(null);
  store.forget();
  tell("off");
}

let running = null; let again = false;
export function sync() {
  if (!user) return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => {
    tell("busy");
    try {
      // If another phone saves in between, take that in and try once more.
      for (let turn = 0; ; turn += 1) {
        const found = await call("GET", mine());
        // It was here before and now it isn't: was the account deleted on another phone?
        if (!found && known()) await user.reload();
        let theirs = null;
        try { theirs = found && JSON.parse(found.fields.state.stringValue); } catch { /* unreadable copy: replace it */ }
        const both = theirs ? store.takeIn(theirs) : store.state;
        const text = tidy(both);
        if (theirs && tidy(theirs) === text) break;
        // Only save over the exact copy we just read.
        const only = found ? { updateTime: found.updateTime } : { exists: false };
        try {
          await call("POST", `${home()}:commit`, { writes: [{ currentDocument: only, update: { name: mine(), fields: { state: { stringValue: text }, saved: { timestampValue: new Date().toISOString() } } } }] });
          break;
        } catch (e) {
          if (turn >= 5 || !(e.status === 409 || e.status === 412 || e.code === "FAILED_PRECONDITION" || e.code === "ABORTED" || e.code === "ALREADY_EXISTS")) throw e;
          await new Promise((ok) => setTimeout(ok, 120 + Math.random() * 300 * (turn + 1)));
        }
      }
      savedAt = Date.now();
      known(user.uid);
      tell("saved");
    } catch (e) {
      if (["auth/user-not-found", "auth/user-token-expired", "auth/invalid-user-token", "auth/user-disabled"].includes(e.code)) { await gone(); return; }
      tell(navigator.onLine === false || e instanceof TypeError ? "offline" : "error");
      throw e;
    } finally { running = null; }
  })();
  running.catch(() => {}).then(() => { if (again) { again = false; sync().catch(() => {}); } });
  return running;
}

let soon;
const later = (ms) => { clearTimeout(soon); soon = setTimeout(() => sync().catch(() => {}), ms); };
store.onEdit(() => { if (user) later(1200); });
addEventListener("online", () => later(200));
document.addEventListener("visibilitychange", () => { if (!user) return; if (document.hidden) { clearTimeout(soon); sync().catch(() => {}); } else later(150); });
setInterval(() => { if (user && !document.hidden) later(0); }, 90000);

/* ---------- signing in and out ---------- */

async function arrive() {
  // This phone was last used by someone else: their notes are not yours.
  if (remembered() && remembered() !== user.uid) store.forget();
  remember(user.uid);
  await sync();
  return store.state;
}

export async function withGoogle() {
  await start();
  const provider = new sdk.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  user = (await sdk.signInWithPopup(auth, provider)).user;
  return arrive();
}

export async function withEmail(email, password, isNew) {
  await start();
  user = (await (isNew ? sdk.createUserWithEmailAndPassword : sdk.signInWithEmailAndPassword)(auth, email, password)).user;
  return arrive();
}

export async function resetPassword(email) { await start(); await sdk.sendPasswordResetEmail(auth, email); }

export async function leave() {
  await sync(); // Never leave with something unsaved.
  await gone();
}

export async function deleteAccount(password) {
  // Prove it's you first, so the data and the account always go together.
  if (account().google) await sdk.reauthenticateWithPopup(user, new sdk.GoogleAuthProvider());
  else await sdk.reauthenticateWithCredential(user, sdk.EmailAuthProvider.credential(user.email, password));
  clearTimeout(soon);
  await running?.catch(() => {});
  await call("DELETE", mine());
  await sdk.deleteUser(user);
  await gone();
}

export function resume() {
  if (!hasCloud || !remembered()) return Promise.resolve(false);
  tell("busy");
  return start().then(() => (user ? arrive().then(() => true) : false)).catch(() => { if (status === "busy") tell("offline"); return Boolean(user); });
}

const SAY = {
  "auth/invalid-credential": "That email and password don’t match.",
  "auth/wrong-password": "That email and password don’t match.",
  "auth/user-not-found": "That email and password don’t match.",
  "auth/email-already-in-use": "That email already has an account. Sign in instead.",
  "auth/invalid-email": "That doesn’t look like an email address.",
  "auth/weak-password": "Use at least 8 characters for the password.",
  "auth/password-does-not-meet-requirements": "Use at least 8 characters for the password.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes, then try again.",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this page, or use email.",
  "auth/popup-closed-by-user": "",
  "auth/cancelled-popup-request": "",
  "auth/user-cancelled": "",
  "auth/user-mismatch": "That’s a different Google account. Choose the one you signed in with.",
  "auth/user-disabled": "This account has been turned off. Write to thepryzm.helpline@gmail.com.",
};
export const explain = (e) => (e?.code in SAY ? SAY[e.code] : navigator.onLine === false || e instanceof TypeError ? SAY["auth/network-request-failed"] : "Something went wrong on our side. Try again in a moment.");
