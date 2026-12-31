// Small helpers for drawing on a canvas.
import { $ } from "./dom.js";

export const INK = {
  text: "#eef2f9",
  soft: "#a9b8cf",
  grid: "rgba(170,190,220,.2)",
  orbit: "rgba(190,205,235,.28)",
  cell: "#1d2a45",
  panel: "#111a30",
  reading: "#8ecbff",
  dip: "#ff9d3c",
  guess: "#ff9d3c",
  handle: "#ffb454",
  good: "#4ade80",
  b: "#5cc8ff",
  c: "#ff7ab8",
  d: "#45dfa4",
  e: "#b79cff",
  "?": "#ffe27a",
};

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

// Clears a canvas and matches it to its size on the page. Everything is then drawn in page pixels.
export function prepare(id) {
  const canvas = $(id);
  const ctx = canvas.getContext("2d");
  const { clientWidth: width, clientHeight: height } = canvas;
  const scale = window.devicePixelRatio || 1;
  const wide = Math.round(width * scale);
  const tall = Math.round(height * scale);
  if (canvas.width !== wide || canvas.height !== tall) {
    canvas.width = wide;
    canvas.height = tall;
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.textBaseline = "middle";
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  return { ctx, width, height };
}

// With "halo", the text stays readable on top of lines.
export function label(ctx, text, x, y, options = {}) {
  const { align = "center", ink = INK.soft, size = 13, weight = 500, halo = false } = options;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  if (halo) {
    ctx.strokeStyle = INK.panel;
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.textAlign = align;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = ink;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

export function line(ctx, x1, y1, x2, y2, ink = INK.grid, dash = [], width = 1) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
}

// A grid line with its name on the left.
export function level(ctx, text, left, right, y) {
  line(ctx, left, y, right, y);
  label(ctx, text, left - 8, y, { align: "right", size: 12 });
}

export function dot(ctx, x, y, radius, ink) {
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fill();
}

export function ring(ctx, x, y, radius, ink, width = 2) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.stroke();
}
