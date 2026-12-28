// The month, drawn as light: money goes into the prism white and comes out split.
import { calm, h, tween } from "./dom.js";
import { rupees } from "./money.js";

// Checked for colour-blind separation on the dark green ground. Every band is also labelled.
export const BAND = {
  bills: "#8FAAA2",
  food: "#CE8600",
  travel: "#20A5C2",
  shopping: "#E0508F",
  study: "#93A31A",
  fun: "#8E78D8",
  health: "#C2703A",
  other: "#6F8A83",
  lent: "#5FA99C",
  goals: "#FFFFFF",
  left: "none",
};

export function layout(parts, width) {
  const tight = width < 560;
  const slot = tight ? 34 : 38;
  const tall = tight ? 300 : 340;
  const total = parts.reduce((t, p) => t + p.amount, 0) || 1;
  let y = 10;
  const bands = parts.map((p) => {
    const size = Math.max(2, (p.amount / total) * tall);
    const room = Math.max(size + 3, slot);
    const band = { ...p, share: p.amount / total, size, y: y + (room - size) / 2, mid: y + room / 2 };
    y += room;
    return band;
  });
  const height = Math.max(y + 10, 180);
  const lift = (height - y) / 2 - 5;
  bands.forEach((b) => { b.y += lift; b.mid += lift; });
  const side = tight ? 74 : 128;
  const cx = tight ? 62 : width * 0.24;
  const cy = height / 2;
  return { bands, height, side, cx, cy, out: tight ? width * 0.5 : width * 0.66, end: tight ? width * 0.56 : width * 0.76, tight };
}

export function drawMonth(root, split, { animate = true } = {}) {
  const width = Math.max(280, root.clientWidth);
  const { bands, height, side, cx, cy, out, end, tight } = layout(split.parts, width);
  const tri = side * 0.866;
  const apex = [cx, cy - tri / 2];
  const right = [cx + side / 2, cy + tri / 2];
  const left = [cx - side / 2, cy + tri / 2];
  // Bands leave the right face of the prism, stacked in proportion.
  const face = (t) => [apex[0] + (right[0] - apex[0]) * (0.28 + t * 0.5), apex[1] + (right[1] - apex[1]) * (0.28 + t * 0.5)];
  let run = 0;
  const clip = h("rect", { x: cx, y: 0, width: 0, height });
  const beam = h("polygon", { class: "beam", points: `0,${cy + 16} ${cx - side * 0.2},${cy - 4} ${cx - side * 0.2},${cy + 5} 0,${cy + 25}` });
  // Specks of light travel along each band; busier bands carry more of them.
  const specks = (d, n, secs, fill) => (calm() ? [] : Array.from({ length: n }, (_, i) => h("circle", { class: "speck", r: 1.3 + ((i * 7) % 5) * 0.22, fill },
    h("animateMotion", { path: d, dur: `${(secs * (0.85 + ((i * 13) % 10) / 30)).toFixed(2)}s`, begin: `${(-(secs * i) / n).toFixed(2)}s`, repeatCount: "indefinite" }))));
  const shapes = bands.map((b) => {
    const [x1, y1] = face(run);
    run += b.share;
    const [x2, y2] = face(run);
    const bend = (out - x1) * 0.55;
    const d = `M${x1} ${y1} C${x1 + bend} ${y1} ${out - bend} ${b.y} ${out} ${b.y} L${end} ${b.y} L${end} ${b.y + b.size} L${out} ${b.y + b.size} C${out - bend} ${b.y + b.size} ${x2 + bend} ${y2} ${x2} ${y2} Z`;
    return h("g", { class: `band band--${b.key}`, tabindex: 0, role: "listitem", "aria-label": `${b.name}: ${rupees(b.amount)}, ${percent(b.share)}` },
      h("path", { d, fill: BAND[b.key] }),
      [0.25, 0.5, 0.75].flatMap((lane) => {
        if (b.size < 9 && lane !== 0.5) return [];
        const from = y1 + (y2 - y1) * lane; const to = b.y + b.size * lane; const fx = x1 + (x2 - x1) * lane;
        return specks(`M${fx} ${from} C${fx + bend} ${from} ${out - bend} ${to} ${out} ${to} L${end} ${to}`, Math.min(4, 1 + Math.round(b.share * 9)), 2.6 + lane, b.key === "goals" ? "#8E78D8" : "#fff");
      }),
      h("text", { class: "band-name", x: end + (tight ? 9 : 16), y: b.mid - 2 }, b.name),
      h("text", { class: "band-sum", x: end + (tight ? 9 : 16), y: b.mid + (tight ? 14 : 16) }, `${rupees(b.amount)}, ${percent(b.share)}`));
  });
  const svg = h("svg", { class: "prism-chart", viewBox: `0 0 ${width} ${height}`, width, height, role: "list", "aria-label": "Where the money went" },
    h("defs", {}, h("clipPath", { id: "reveal" }, clip)),
    beam,
    specks(`M0 ${cy + 20} L${cx - side * 0.2} ${cy}`, 5, 1.1, "#FFB52E"),
    h("g", { "clip-path": "url(#reveal)" }, shapes),
    h("polygon", { class: "prism-glass", points: [apex, right, left].map((p) => p.join()).join(" ") }),
    [-0.13, 0.09].map((x) => h("ellipse", { class: "prism-eye", cx: cx + side * x, cy: cy + tri * 0.17, rx: side * 0.047, ry: side * 0.062 })));
  root.replaceChildren(svg);
  const show = (t) => {
    clip.setAttribute("width", width * t);
  };
  if (!animate) { show(1); return; }
  beam.style.transform = "scaleX(0)";
  tween(320, (t) => { beam.style.transform = `scaleX(${t})`; }, (t) => t);
  setTimeout(() => tween(900, show, (t) => 1 - (1 - t) ** 2), 280);
}

export const percent = (share) => (share > 0 && share < 0.01 ? "under 1%" : `${Math.round(share * 100)}%`);
