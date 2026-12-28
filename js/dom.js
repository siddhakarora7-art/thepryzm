// Small helpers for building page elements. Text always goes in as text, never as HTML.

const SVG = new Set(["svg", "path", "g", "polygon", "ellipse", "circle", "rect", "line", "text", "tspan", "defs", "clipPath", "use", "symbol", "title", "animateMotion"]);

export function h(tag, props = {}, ...kids) {
  const el = SVG.has(tag) ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "vars") for (const [name, val] of Object.entries(v)) el.style.setProperty(name, val);
    else if (k === "value" && "value" in el) el.value = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function tween(ms, step, ease = (t) => 1 - (1 - t) ** 3) {
  if (calm()) { step(1); return () => {}; }
  const from = performance.now();
  let id = requestAnimationFrame(function tick(now) {
    const t = Math.min(1, Math.max(0, now - from) / ms);
    step(ease(t));
    if (t < 1) id = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(id);
}

const running = new WeakMap();
export function countTo(el, to, format) {
  const from = running.get(el)?.now ?? to;
  running.get(el)?.stop?.();
  const rec = { now: from };
  running.set(el, rec);
  if (from === to) { el.textContent = format(to); return; }
  rec.stop = tween(520, (t) => {
    rec.now = Math.round(from + (to - from) * t);
    el.textContent = format(rec.now);
  });
}

// Words that light up one after another.
export const lit = (text, delay = 0, gap = 105) => text.split("\n").flatMap((line, l, all) => {
  const before = all.slice(0, l).join(" ").split(" ").filter(Boolean).length;
  const words = line.split(" ").map((w, i) => h("span", { class: "word", vars: { "--d": `${delay + (before + i) * gap}ms` } }, w));
  return [...words.flatMap((w, i) => (i < words.length - 1 ? [w, " "] : [w])), l < all.length - 1 && h("br")];
}).filter(Boolean);

// Give a plain heading that entrance. Headings with fields in them are left alone.
export function kinetic(title, cls = "") {
  if (!title || title.children.length || calm()) return;
  const text = title.textContent;
  title.replaceChildren(...lit(text, cls ? 60 : 40, cls ? 90 : 45));
  if (cls) title.classList.add(cls);
}
