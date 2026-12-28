// Small helpers for building page elements. Text always goes in as text, never as HTML.

const SVG = new Set(["svg", "path", "g", "polygon", "ellipse", "circle", "rect", "line", "text", "tspan", "defs", "clipPath", "use", "symbol", "title"]);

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
