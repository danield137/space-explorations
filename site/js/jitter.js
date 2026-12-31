// The jitter we should expect, next to the jitter we got. TESS counts electrons, and counts vary by chance.
// NASA stores the expected error of every raw row, so we know how far off each dot should typically be.
import { allReadings, middleOf } from "./data.js";
import { INK } from "./draw.js";
import { PLANETS, hoursFromPass } from "./planets.js";
import { signed, whole } from "./words.js";

export const BAR = 100; // how much brightness each bar of the pile covers, in parts per million

// The dots with nothing in front of the star, so only jitter moves them.
export const quiet = [...allReadings.time.keys()].filter((i) =>
  PLANETS.every((p) => Math.abs(hoursFromPass(p, middleOf(i))) > p.hours / 2 + 0.5),
);

const farOff = Float64Array.from(quiet, (i) => Math.abs(allReadings.ppm[i])).sort();
export const barOf = (i) => Math.floor(allReadings.ppm[i] / BAR) * BAR;
export const pile = countBy(barOf);
const tallest = Math.max(...pile.values());
const expectedSizes = countBy((i) => Math.round(allReadings.expected[i] / 10) * 10);

function countBy(key) {
  const counts = new Map();
  for (const i of quiet) counts.set(key(i), (counts.get(key(i)) ?? 0) + 1);
  return counts;
}

// How many of the quiet dots should land in a bar around this brightness.
// That's a bell curve for each size of jitter, all added up.
export function expectedAt(ppm) {
  let dots = 0;
  for (const [size, count] of expectedSizes) {
    const share = Math.exp(-((ppm / size) ** 2) / 2) / size / Math.sqrt(2 * Math.PI);
    dots += count * BAR * share;
  }
  return dots;
}

// How often a dot lands at least this far off with nothing in front of the star, counted from the real dots.
export function howOften(off) {
  const first = farOff.findIndex((far) => far >= Math.abs(off));
  if (first < 0) return "none of the dots";
  const dots = farOff.length - first;
  return dots * 2 > farOff.length
    ? "most dots"
    : `1 in ${whole(Math.round(farOff.length / dots))} dots`;
}

// Fades the way the odds do: bright where a dot should land, gone where it almost never does.
// "shape" draws the outline that reaches a given number of times the expected jitter.
const LAYERS = 30;
const REACHES = Array.from({ length: LAYERS }, (_, k) =>
  Math.sqrt(-2 * Math.log((k + 0.5) / LAYERS)),
);

export function drawGlow(ctx, ink, shape) {
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.018;
  for (const reach of REACHES) {
    ctx.beginPath();
    shape(reach);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The real dots piled up sideways by brightness, and the curve they should follow.
// Returns where each bar is, so it can be clicked.
export function drawPile(ctx, { left, right }, { y, low, high }, { ink, middle, lit }) {
  const length = (dots) => (dots / tallest) * (right - left) * 0.9;
  const bars = [...pile]
    .map(([bar, dots]) => ({ bar, end: left + length(dots), top: y(bar + BAR), bottom: y(bar) }))
    .filter(({ top, bottom }) => bottom - top >= 0.5); // the rest are off the scale
  ctx.fillStyle = INK.reading;
  for (const { bar, end, top, bottom } of bars) {
    ctx.globalAlpha = bar === lit ? 1 : 0.42;
    ctx.fillRect(left, top + 0.5, Math.max(1, end - left), Math.max(1, bottom - top - 1));
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let ppm = high; ppm >= low; ppm -= 20) {
    ctx.lineTo(left + length(expectedAt(ppm - middle)), y(ppm));
  }
  ctx.stroke();
  return bars.map((b) => ({
    pile: b.bar,
    left,
    top: b.top,
    bottom: b.bottom,
    x: b.end,
    y: (b.top + b.bottom) / 2,
  }));
}

export function describePile(bar) {
  const edge = (ppm) => (ppm ? signed(ppm) : "normal");
  return {
    title: "Dots with nothing in front of the star",
    value: `${whole(pile.get(bar))} landed here`,
    rows: [
      ["Brightness", `${edge(bar)} to ${edge(bar + BAR)}`],
      ["Expected", `about ${whole(Math.round(expectedAt(bar + BAR / 2)))}`],
    ],
    note: `The bars are ${whole(quiet.length)} real dots, piled up by brightness. The curve is where they should land, going by the error NASA stores with every raw row.`,
  };
}
