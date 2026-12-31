// The jitter we should expect, next to the jitter we got. TESS counts electrons, and counts vary by chance.
// NASA stores the expected error of every raw row, so we know how far off each dot should typically be.
import { makeClickable, pointIn } from "./card.js";
import { allReadings } from "./data.js";
import { $ } from "./dom.js";
import { INK, label, prepare } from "./draw.js";
import { levelText, signed, whole } from "./words.js";

export const BAR = 100; // how much brightness each bar of the pile covers, in parts per million

const dots = [...allReadings.time.keys()];
// Planets can only make the star darker, so on the bright side jitter is all there is.
const brightSide = allReadings.ppm.filter((ppm) => ppm > 0).sort();
const barOf = (i) => Math.floor(allReadings.ppm[i] / BAR) * BAR;
export const pile = countBy(barOf);
const tallest = Math.max(...pile.values());
const expectedSizes = countBy((i) => Math.round(allReadings.expected[i] / 10) * 10);

function countBy(key) {
  const counts = new Map();
  for (const i of dots) counts.set(key(i), (counts.get(key(i)) ?? 0) + 1);
  return counts;
}

// How many dots should land in a bar around this brightness, if jitter is all there is.
// That's a bell curve for each size of jitter, all added up.
export function expectedAt(ppm) {
  let expected = 0;
  for (const [size, count] of expectedSizes) {
    const share = Math.exp(-((ppm / size) ** 2) / 2) / size / Math.sqrt(2 * Math.PI);
    expected += count * BAR * share;
  }
  return expected;
}

// How often jitter alone puts a dot at least this far off, counted from the real dots on the bright side.
export function howOften(off) {
  const first = brightSide.findIndex((ppm) => ppm >= Math.abs(off));
  if (first < 0) return `none of the ${whole(dots.length)} dots`;
  const rarity = dots.length / 2 / (brightSide.length - first);
  return rarity < 2 ? "most dots" : `1 in ${whole(Math.round(rarity))} dots`;
}

// Fades the way the odds do: bright where a dot should land, gone where it almost never does.
export function drawBand(ctx, ink, { left, right, y }, jitter) {
  const top = y(3 * jitter);
  const bottom = y(-3 * jitter);
  const fade = ctx.createLinearGradient(0, top, 0, bottom);
  for (let away = -3; away <= 3; away += 0.5) {
    const strength = Math.round(110 * Math.exp(-(away ** 2) / 2)).toString(16);
    fade.addColorStop((away + 3) / 6, ink + strength.padStart(2, "0"));
  }
  ctx.fillStyle = fade;
  ctx.fillRect(left, top, right - left, bottom - top);
}

// ---------- the pile ----------
// All the real dots, piled up by brightness, and the curve they should follow.
const DARKEST = -3000;
const BRIGHTEST = 1800;

function pileScale() {
  const { clientWidth: width, clientHeight: height } = $("pile");
  const bottom = height - 24;
  return {
    ...{ width, height, bottom },
    x: (ppm) => 8 + ((ppm - DARKEST) / (BRIGHTEST - DARKEST)) * (width - 16),
    y: (dots) => bottom - (dots / tallest) * (bottom - 12),
    ppm: (x) => DARKEST + ((x - 8) / (width - 16)) * (BRIGHTEST - DARKEST),
  };
}

export function drawPile() {
  const { ctx } = prepare("pile");
  const { bottom, height, x, y } = pileScale();
  const lit = pointIn("pile")?.bar;
  ctx.fillStyle = INK.reading;
  for (const [bar, dots] of pile) {
    if (bar < DARKEST || bar >= BRIGHTEST) continue;
    const top = Math.min(bottom - 1, y(dots)); // even a single dot stays visible
    ctx.globalAlpha = bar === lit ? 1 : 0.5;
    ctx.fillRect(x(bar) + 0.5, top, x(bar + BAR) - x(bar) - 1, bottom - top);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = INK.text;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let ppm = DARKEST; ppm <= BRIGHTEST; ppm += 20) ctx.lineTo(x(ppm), y(expectedAt(ppm)));
  ctx.stroke();
  for (const ppm of [-2000, -1000, 0, 1000]) {
    label(ctx, levelText(ppm), x(ppm), height - 10, { size: 12 });
  }
}

export function startJitter() {
  makeClickable("pile", {
    find(x) {
      const bar = Math.floor(pileScale().ppm(x) / BAR) * BAR;
      return pile.has(bar) ? { bar } : null;
    },
    where({ bar }) {
      const { x, y } = pileScale();
      return { x: x(bar + BAR / 2), y: y(pile.get(bar)), above: true };
    },
    describe: ({ bar }) => describePile(bar),
    step(point, key) {
      const forward = key === "ArrowRight" || key === "ArrowUp";
      const bar = (point?.bar ?? 0) + (forward ? BAR : -BAR);
      return pile.has(bar) ? { bar } : point;
    },
    draw: drawPile,
  });
  drawPile();
}

function describePile(bar) {
  const edge = (ppm) => (ppm ? signed(ppm) : "normal");
  const landed = pile.get(bar);
  const expected = expectedAt(bar + BAR / 2);
  const tooDark = bar < -1000 && landed > 2 * expected + 2;
  return {
    title: "All the dots, piled up by brightness",
    value: `${whole(landed)} landed here`,
    rows: [
      ["Brightness", `${edge(bar)} to ${edge(bar + BAR)}`],
      ["Expected from jitter", `about ${whole(Math.round(expected))}`],
    ],
    note: tooDark
      ? "That's more than jitter can explain, so something else must have darkened the star."
      : `The curve is where all ${whole(dots.length)} dots should land if jitter is all there is, going by the error NASA stores with every raw row.`,
  };
}
