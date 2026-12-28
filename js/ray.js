// Ray, the little prism. Everyone can give him a colour and something to wear.
import { h } from "./dom.js";

export const INK = "#0C3B33";

// Lit side, shaded side.
export const COLORS = {
  white: ["#FFFFFF", "#D2EAE4", "White"],
  aqua: ["#74D3E2", "#4DBCCE", "Aqua"],
  lavender: ["#C0B3EF", "#A292E0", "Lavender"],
  pink: ["#F58DBD", "#E56DA6", "Pink"],
  lime: ["#DDE46A", "#C2CB3F", "Lime"],
  marigold: ["#FFC65C", "#F0A92B", "Marigold"],
  gold: ["#FFE27A", "#D9A400", "Golden"], // Won with dares.
};

const petals = (cx, cy, r, n) => {
  let d = "";
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    d += `M${(x + 5.4).toFixed(1)} ${y.toFixed(1)}a5.4 5.4 0 1 0 -10.8 0a5.4 5.4 0 1 0 10.8 0Z`;
  }
  return d;
};

// Shapes are plain path data so the page and the story pictures draw the same thing.
export const WEAR = {
  none: { label: "Nothing", parts: [] },
  shades: {
    label: "Shades",
    parts: [
      { d: "M29 57L90 57", line: INK, w: 5 },
      { d: "M32 57h25v7a9 9 0 0 1-9 9h-7a9 9 0 0 1-9-9zM61 57h25v7a9 9 0 0 1-9 9h-7a9 9 0 0 1-9-9z", fill: INK, line: INK, w: 2 },
      { d: "M37 62l6 0M66 62l6 0", line: "#FFFFFF", w: 3 },
    ],
  },
  cap: {
    label: "Cap",
    parts: [
      { d: "M78 34c14-1 27 1 33 8-10 4-23 3-33-1z", fill: "#E56DA6", line: INK, w: 5 },
      { d: "M36 38C36 14 47 3 60 3s24 11 24 35c-15 5-33 5-48 0z", fill: "#F58DBD", line: INK, w: 5 },
      { d: "M60 4v10", line: INK, w: 4 },
    ],
  },
  phones: {
    label: "Headphones",
    parts: [
      { d: "M26 60C20 -14 100 -14 94 60", line: INK, w: 7 },
      { d: "M19 54h9a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4h-9a6 6 0 0 1-6-6V60a6 6 0 0 1 6-6zM92 54h9a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6h-9a4 4 0 0 1-4-4V58a4 4 0 0 1 4-4z", fill: "#62CFE0", line: INK, w: 5 },
    ],
  },
  flower: {
    label: "Marigold",
    parts: [
      { d: petals(37, 38, 10, 8), fill: "#FF9F1C", line: INK, w: 3 },
      { d: petals(37, 38, 4.6, 5), fill: "#FFC04D" },
    ],
  },
  // The rest are prizes for winning dares.
  crown: {
    label: "Crown",
    parts: [
      { d: "M37 37L33 9l15 13L60 1l12 21L87 9l-4 28z", fill: "#FFC83D", line: INK, w: 5 },
      { d: "M60 26m-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0z", fill: "#F58DBD", line: INK, w: 2.5 },
    ],
  },
  helmet: {
    label: "Space helmet",
    parts: [
      { d: "M60 4a49 49 0 1 1 0 98a49 49 0 1 1 0-98z", fill: "rgba(190,235,245,.26)", line: INK, w: 6 },
      { d: "M27 38a38 38 0 0 1 18-20", line: "#FFFFFF", w: 5 },
      { d: "M18 88h84a5 5 0 0 1 5 5v7a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5v-7a5 5 0 0 1 5-5z", fill: "#FFFFFF", line: INK, w: 5 },
      { d: "M88 96.5h8", line: "#F58DBD", w: 6 },
    ],
  },
  halo: {
    label: "Halo",
    parts: [
      { d: "M32 -3a28 7.5 0 1 0 56 0a28 7.5 0 1 0-56 0z", line: INK, w: 10 },
      { d: "M32 -3a28 7.5 0 1 0 56 0a28 7.5 0 1 0-56 0z", line: "#FFD84D", w: 5 },
    ],
  },
};

let look = { color: "white", wear: "none" };
export const rayLook = () => look;

const wearGroup = (key) => h("g", { class: "wear" }, WEAR[key].parts.map((p) => h("path", { d: p.d, fill: p.fill || "none", stroke: p.line || "none", "stroke-width": p.w || 0, "stroke-linecap": "round", "stroke-linejoin": "round" })));

export function drawRay(own) {
  const eye = (x) => h("g", { class: "eye", transform: `translate(${x} 66)` },
    h("ellipse", { class: "eye-open", rx: 5.6, ry: 7.4 }),
    h("path", { class: "eye-happy", d: "M-7 3 Q0 -7 7 3" }),
    h("path", { class: "eye-shut", d: "M-7 0 Q0 5 7 0" }));
  return h("svg", { class: `ray ${own ? "ray--own" : ""}`, viewBox: "0 0 120 108", "aria-hidden": "true" },
    h("polygon", { class: "ray-body", points: "60,10 112,98 8,98" }),
    h("polygon", { class: "ray-side", points: "60,10 112,98 86,98" }),
    h("polygon", { class: "ray-edge", points: "60,10 112,98 8,98" }),
    h("g", { class: "eyes" }, eye(46), eye(70)),
    wearGroup(own || look.wear));
}

// Change every Ray on the page at once.
export function dressRay(next) {
  look = { color: COLORS[next?.color] ? next.color : "white", wear: WEAR[next?.wear] ? next.wear : "none" };
  const [lit, shade] = COLORS[look.color];
  document.documentElement.style.setProperty("--ray", lit);
  document.documentElement.style.setProperty("--ray-side", shade);
  document.querySelectorAll(".ray:not(.ray--own) .wear").forEach((g) => g.replaceWith(wearGroup(look.wear)));
}
