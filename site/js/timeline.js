// The first view: two months of real light, and when your planet would pass in front of the star.
import { closeCard, makeClickable, nearest, pick, pointIn } from "./card.js";
import { calmMotion, clock, showing } from "./clock.js";
import { SHOWN, allReadings, indexAt, middleOf } from "./data.js";
import { describeReading } from "./describe.js";
import { mysteries } from "./dips.js";
import { $ } from "./dom.js";
import { INK, clamp, dot, label, level, line, prepare, ring } from "./draw.js";
import { state, yourPlanet } from "./guess.js";
import { allKnown, hunt } from "./hunt.js";
import { drawBand } from "./jitter.js";
import { isPassing, passesBetween } from "./planets.js";
import { rawRowsLink } from "./raw.js";
import { DAY_AND_MONTH, SHORT_DATE, dateText, levelText } from "./words.js";

export const LEFT = 54; // room for the labels
export const RIGHT = 6;
const TOP = 38; // room for the letters and rings
const LETTERS = 8;
const RINGS = 25;
const BOTTOM = 40; // room for the dates
const REACH = 14; // how close a click has to be to a dot
const HIGHEST = 1700;
const LOWEST = -3000;

// Always the same two months, unless you're looking at a dot from another time.
function shownDays() {
  const { from, to } = SHOWN;
  const chosen = pointIn("timeline");
  const day = chosen ? middleOf(chosen.reading) : from;
  if (day >= from && day <= to) return SHOWN;
  const half = (to - from) / 2;
  return { from: day - half, to: day + half };
}

function timelineScale() {
  const { clientWidth: width, clientHeight: height } = $("timeline");
  const { from, to } = shownDays();
  const right = width - RIGHT;
  const bottom = height - BOTTOM;
  const share = (ppm) => (HIGHEST - clamp(ppm, LOWEST, HIGHEST)) / (HIGHEST - LOWEST);
  return {
    ...{ from, to, right, bottom, width, height },
    x: (day) => LEFT + ((day - from) / (to - from)) * (right - LEFT),
    day: (x) => from + ((x - LEFT) / (right - LEFT)) * (to - from),
    y: (ppm) => TOP + share(ppm) * (bottom - TOP),
  };
}

export function drawTimeline() {
  const { ctx } = prepare("timeline");
  const scale = timelineScale();
  const { right, y } = scale;
  for (const ppm of [1000, 0, -1000, -2000, -3000]) level(ctx, levelText(ppm), LEFT, right, y(ppm));
  drawBand(ctx, INK.soft, { left: LEFT, right, y }, allReadings.expected[indexAt(scale.from)]);
  drawPasses(ctx, scale);
  drawReadings(ctx, scale);
  drawDates(ctx, scale);
  drawKnown(ctx, scale);
  if (hunt.hints && !allKnown()) drawHints(ctx, scale);
}

// ---------- when your planet passes ----------
const yourInk = () => INK[state.planet?.letter ?? "guess"];

function drawPasses(ctx, { x, from, to, bottom, width }) {
  const { pass } = showing();
  const ink = yourInk();
  let free = -Infinity; // where the last date ended
  for (const time of passesBetween(yourPlanet(), from, to)) {
    const on = pass === undefined || Math.abs(pass - time) < 1e-6;
    ctx.globalAlpha = on ? 0.8 : 0.35;
    line(ctx, x(time), RINGS + 5, x(time), bottom + 5, ink, [], on ? 2 : 1.5);
    ctx.globalAlpha = 1;
    ring(ctx, x(time), RINGS, 4.5, ink, on ? 3 : 1.5);
    if (Math.abs(time - state.start) < 1e-6) dot(ctx, x(time), RINGS, 5, ink); // the one the slider holds
    const at = clamp(x(time), LEFT + 14, width - 22);
    if (at - free < 44) continue;
    label(ctx, dateText(time, DAY_AND_MONTH), at, bottom + 14, { ink, size: 12, weight: 650 });
    free = at;
  }
}

// ---------- the readings ----------
function inkOf(day) {
  const planet = hunt.known.find((p) => isPassing(p, day));
  if (planet) return INK[planet.letter];
  return isPassing(yourPlanet(), day) ? yourInk() : INK.reading;
}

function drawReadings(ctx, { x, y, from, to }) {
  const marked = [];
  ctx.fillStyle = INK.reading;
  ctx.globalAlpha = 0.75;
  for (let i = indexAt(from); allReadings.time[i] < to; i++) {
    const day = middleOf(i);
    const ink = inkOf(day);
    if (ink !== INK.reading) {
      marked.push({ x: x(day), y: y(allReadings.ppm[i]), ink });
      continue;
    }
    ctx.fillRect(x(day) - 1.2, y(allReadings.ppm[i]) - 1.2, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;
  for (const spot of marked) {
    dot(ctx, spot.x, spot.y, 4.2, INK.panel); // sets it apart from the line behind it
    dot(ctx, spot.x, spot.y, 3, spot.ink);
  }
  const chosen = pointIn("timeline");
  if (chosen) drawChosen(ctx, x(middleOf(chosen.reading)), y(allReadings.ppm[chosen.reading]));
}

function drawChosen(ctx, x, y) {
  dot(ctx, x, y, 4, INK.text);
  ring(ctx, x, y, 8, INK.text);
}

function drawDates(ctx, { x, from, to, width, height }) {
  const parts = width > 380 ? 4 : 1;
  for (let i = 0; i <= parts; i++) {
    const day = from + (i / parts) * (to - from);
    const align = i === 0 ? "left" : i === parts ? "right" : "center";
    const text = dateText(day, i ? DAY_AND_MONTH : SHORT_DATE); // the year once is enough
    label(ctx, text, x(day), height - 9, { align, size: 12 });
  }
}

// ---------- what you know, and hints ----------
// A letter above every pass of a planet you know.
function drawKnown(ctx, { x, from, to }) {
  const passes = hunt.known.flatMap((planet) =>
    passesBetween(planet, from, to).map((time) => ({ planet, time })),
  );
  let after = -Infinity; // keeps them apart when two planets pass close together
  for (const { planet, time } of passes.sort((a, b) => a.time - b.time)) {
    after = Math.max(x(time), after + 11);
    label(ctx, planet.letter, after, LETTERS, { ink: INK[planet.letter], size: 14, weight: 700 });
  }
}

// A question mark next to every dip that nothing you know explains.
function drawHints(ctx, { x, y }) {
  for (const { time, darkest } of mysteries()) {
    const at = { x: x(time), y: y(allReadings.ppm[darkest]) };
    ring(ctx, at.x, at.y - 3, 13, INK["?"], 1.5);
    label(ctx, "?", at.x, at.y + 22, { ink: INK["?"], size: 18, weight: 700 });
  }
}

// ---------- clicking ----------
function spotOf(i) {
  const { x, y } = timelineScale();
  return { reading: i, x: x(middleOf(i)), y: y(allReadings.ppm[i]) };
}

let passAt;
const timeline = {
  find(x, y) {
    const { day } = timelineScale();
    const from = indexAt(day(x - REACH));
    const nearby = Array.from({ length: indexAt(day(x + REACH)) - from }, (_, k) =>
      spotOf(from + k),
    );
    const near = nearest(nearby, x, y, REACH);
    return near ? { reading: near.reading } : null;
  },
  where: ({ reading }) => spotOf(reading),
  describe: ({ reading }) => ({ ...describeReading(reading), go: linksFor(reading) }),
  step(point, key) {
    const forward = key === "ArrowRight" || key === "ArrowUp";
    const i = point ? point.reading + (forward ? 1 : -1) : indexAt(state.start);
    return { reading: clamp(i, 0, allReadings.time.length - 1) };
  },
  draw() {
    clock.stale = true;
  },
};

// Planets only make the star dimmer, so any dark dot that nothing you know explains could be your planet passing.
function linksFor(reading) {
  const day = middleOf(reading);
  const isOpen = allReadings.ppm[reading] < 0 && !hunt.known.some((p) => isPassing(p, day));
  const pass = { text: "Make your planet pass here", run: () => passAt(day) };
  return [...(isOpen && !allKnown() ? [pass] : []), rawRowsLink(reading)];
}

export function startTimeline(options) {
  ({ passAt } = options);
  makeClickable("timeline", timeline);
}

// Bring the timeline into view, and show one reading there.
export function showMoment(reading) {
  const { top, bottom } = $("timeline").getBoundingClientRect();
  const inPlace = top > 60 && bottom <= innerHeight;
  const show = () => {
    pick("timeline", { reading }, true);
    $("card").querySelector("button").focus({ preventScroll: true });
  };
  closeCard();
  if (!inPlace) $("timeline").scrollIntoView({ block: "center" });
  if (inPlace || calmMotion) show();
  else setTimeout(show, 700); // once the page is there
}
