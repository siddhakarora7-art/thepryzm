// Pictures sized for an Instagram story. Drawn on the phone, sent nowhere.
import { NOTE_LOOK } from "./fan.js";
import { cantSave, inApp, showPicture } from "./inapp.js";
import { COLORS, WEAR, rayLook } from "./ray.js";
import { bare, breakInto, rupees } from "./money.js";
import { BAND, layout, percent } from "./prism.js";

const W = 1080;
const H = 1920;
const INK = "#0C3B33";

const type = (c, size, weight = 800) => { c.font = `${weight} ${size}px "Anek Latin", sans-serif`; };

function lines(c, text, x, y, max, size, gap = 0.98) {
  const words = text.split(" ");
  let line = "";
  const out = [];
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (c.measureText(next).width > max && line) { out.push(line); line = w; } else line = next;
  }
  out.push(line);
  out.forEach((l, i) => c.fillText(l, x, y + i * size * gap));
  return y + out.length * size * gap;
}

function ray(c, x, y, s, mood, edge = INK) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.lineJoin = "round";
  const tri = (pts, fill, line, width) => {
    c.beginPath(); c.moveTo(...pts[0]); c.lineTo(...pts[1]); c.lineTo(...pts[2]); c.closePath();
    c.lineWidth = width; c.strokeStyle = line; c.stroke();
    if (fill) { c.fillStyle = fill; c.fill(); }
  };
  const [lit, shade] = COLORS[rayLook().color];
  tri([[60, 10], [112, 98], [8, 98]], lit, lit, 7);
  tri([[60, 10], [112, 98], [86, 98]], shade, shade, 5);
  tri([[60, 10], [112, 98], [8, 98]], null, edge, 7);
  c.strokeStyle = INK;
  c.lineWidth = 4.5; c.lineCap = "round";
  for (const ex of [46, 70]) {
    c.beginPath();
    if (mood === "happy") { c.moveTo(ex - 7, 69); c.quadraticCurveTo(ex, 57, ex + 7, 69); c.stroke(); }
    else { c.ellipse(ex, 66, 5.6, 7.4, 0, 0, Math.PI * 2); c.fillStyle = INK; c.fill(); }
  }
  for (const p of WEAR[rayLook().wear].parts) {
    const path = new Path2D(p.d);
    c.lineWidth = p.w || 0;
    if (p.fill) { c.fillStyle = p.fill; c.fill(path); }
    if (p.line) { c.strokeStyle = p.line; c.stroke(path); }
  }
  c.restore();
}

function fan(c, amount, x, y, u) {
  let notes = breakInto(amount).filter((v) => v >= 10);
  if (notes.length > 16) notes = notes.slice(-16);
  const reach = Math.min(136, 17 * (notes.length - 1));
  notes.forEach((v, i) => {
    const look = NOTE_LOOK[v];
    const a = notes.length > 1 ? -reach / 2 + (reach * i) / (notes.length - 1) : 0;
    const w = 66 * u;
    const len = look.len * u;
    c.save();
    c.translate(x, y);
    c.rotate((a * Math.PI) / 180);
    c.translate(-w / 2, -24 * u - len);
    c.shadowColor = "rgba(12,59,51,.28)"; c.shadowBlur = 5 * u;
    c.fillStyle = "#fff";
    c.beginPath(); c.roundRect(-1.6 * u, -1.6 * u, w + 3.2 * u, len + 3.2 * u, 4 * u); c.fill();
    c.shadowBlur = 0;
    c.fillStyle = look.color;
    c.beginPath(); c.roundRect(0, 0, w, len, 3 * u); c.fill();
    c.fillStyle = INK;
    type(c, 25 * u);
    c.fillText(String(v), 5 * u, 25 * u);
    c.restore();
  });
}

function base(color) {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d");
  c.fillStyle = color; c.fillRect(0, 0, W, H);
  c.textBaseline = "alphabetic";
  return [canvas, c];
}

const ready = () => Promise.all([document.fonts.load('800 80px "Anek Latin"', "Aa₹"), document.fonts.load('600 40px "Anek Latin"', "Aa₹")]);

export async function keptStory({ item, price }) {
  await ready();
  const [canvas, c] = base("#F58DBD");
  c.fillStyle = INK;
  type(c, 128);
  const y = lines(c, `I didn’t buy the ${bare(item)}.`, 90, 330, 900, 128);
  type(c, 60, 600);
  c.fillText(`${rupees(price)} stays mine.`, 90, y + 30);
  fan(c, price, W / 2, 1500, 3.05);
  ray(c, W / 2 - 150, 1370, 2.5, "happy");
  type(c, 46, 700);
  c.fillText("Should you buy it?  thepryzm.in", 90, 1800);
  return canvas;
}

export async function monthStory({ split, label }) {
  await ready();
  const [canvas, c] = base(INK);
  c.fillStyle = "#fff";
  type(c, 128);
  const below = lines(c, "Where my month went.", 90, 330, 900, 128);
  type(c, 50, 600);
  c.fillText(label.replace(/\u00a0/g, " "), 90, below + 6);

  const { bands, height } = layout(split.parts, 540);
  const s = Math.min(2.5, 900 / height);
  const top = 760;
  const x0 = 250; const xOut = 640; const xEnd = 700;
  const cy = top + (height * s) / 2;
  const side = 290; const tri = side * 0.866;
  const apex = [x0, cy - tri / 2]; const right = [x0 + side / 2, cy + tri / 2];
  c.fillStyle = "#fff";
  c.beginPath(); c.moveTo(0, cy + 40); c.lineTo(x0 - 50, cy - 6); c.lineTo(x0 - 50, cy + 14); c.lineTo(0, cy + 62); c.fill();
  let run = 0;
  const face = (t) => [apex[0] + (right[0] - apex[0]) * (0.28 + t * 0.5), apex[1] + (right[1] - apex[1]) * (0.28 + t * 0.5)];
  for (const b of bands) {
    const [x1, y1] = face(run); run += b.share; const [x2, y2] = face(run);
    const by = top + b.y * s; const bh = b.size * s; const k = (xOut - x1) * 0.55;
    c.beginPath(); c.moveTo(x1, y1);
    c.bezierCurveTo(x1 + k, y1, xOut - k, by, xOut, by); c.lineTo(xEnd, by); c.lineTo(xEnd, by + bh); c.lineTo(xOut, by + bh);
    c.bezierCurveTo(xOut - k, by + bh, x2 + k, y2, x2, y2); c.closePath();
    if (b.key === "left") { c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 3; c.stroke(); } else { c.fillStyle = BAND[b.key]; c.fill(); }
    c.fillStyle = "#fff";
    type(c, 42, 700); c.fillText(b.name, xEnd + 26, top + b.mid * s + 14);
    const after = xEnd + 40 + c.measureText(b.name).width;
    type(c, 38, 500); c.fillText(percent(b.share).replace("under ", "<"), after, top + b.mid * s + 14);
  }
  ray(c, x0 - 60 * 2.8, cy + tri / 2 - 98 * 2.8, 2.8, "open", "#fff");
  c.fillStyle = "#fff";
  type(c, 46, 700);
  c.fillText("See yours at thepryzm.in", 90, 1800);
  return canvas;
}

// Counts and percentages only: nothing here says how much money anyone has.
export async function wrappedStory({ w, said, rayName }) {
  await ready();
  const [canvas, c] = base(INK);
  c.fillStyle = "#fff";
  type(c, 118);
  let y = lines(c, `My month, according to ${rayName}.`, 90, 330, 900, 118) + 26;
  const facts = [`${Math.round(w.top.share * 100)}% ${w.top.name.toLowerCase()}`, w.often && `${w.often.times} × ${w.often.name.toLowerCase()}`, w.quiet > 0 && `${w.quiet} ${w.quiet === 1 ? "day" : "days"} of spending nothing`, w.won > 0 && `${w.won} ${w.won === 1 ? "dare" : "dares"} won`].filter(Boolean);
  const tint = ["#FFB52E", "#74D3E2", "#C0B3EF", "#F58DBD"];
  type(c, 68, 700);
  facts.forEach((f, i) => { c.fillStyle = tint[i]; c.fillText(f, 90, y + 40 + i * 92); });
  y += 40 + facts.length * 92 + 20;
  c.fillStyle = "#fff";
  type(c, 74);
  const size = 74;
  const probe = said.split(" ");
  let line = ""; const rows = [];
  for (const word of probe) { const next = line ? `${line} ${word}` : word; if (c.measureText(next).width > 760 && line) { rows.push(line); line = word; } else line = next; }
  rows.push(line);
  const top = Math.max(y + 10, 1210 - rows.length * 78);
  const tall = rows.length * 78 + 84;
  c.beginPath(); c.roundRect(90, top, 900, tall, 40); c.fillStyle = "#fff"; c.fill();
  c.beginPath(); c.moveTo(300, top + tall - 4); c.lineTo(400, top + tall - 4); c.lineTo(330, top + tall + 62); c.fill();
  c.fillStyle = INK;
  rows.forEach((r, i) => c.fillText(r, 140, top + 42 + size + i * 78 - 10));
  ray(c, 130, 1400, 2.9, "happy", "#fff");
  c.fillStyle = "#fff";
  type(c, 46, 700);
  c.fillText("Get roasted at thepryzm.in", 90, 1800);
  return canvas;
}

export async function share(canvas, name) {
  if (inApp) { showPicture(canvas); return "shown"; }
  const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png"));
  const file = new File([blob], `${name}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ files: [file] }); return "shared"; } catch (e) { if (e.name === "AbortError") return "cancelled"; }
  }
  saveFile(blob, `${name}.png`);
  return "sent";
}

export function saveFile(blob, name) {
  if (inApp) { cantSave(); return false; }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}
