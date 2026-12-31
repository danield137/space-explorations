// Every reading over time, below the opening scene. Drag it to move through time, or click a dot for its values.
import { chosenReading, closeCard, makeClickable, nearest, pick } from "./card.js";
import { calmMotion, clock, goTo } from "./clock.js";
import { allReadings, indexAt, middleOf } from "./data.js";
import { describeReading } from "./describe.js";
import { $ } from "./dom.js";
import { INK, clamp, dot, label, level, line, prepare, ring } from "./draw.js";
import { PLANETS, hoursFromPass, passesBetween } from "./planets.js";
import { rawRowsLink } from "./raw.js";
import { DAY_AND_MONTH, dateText, levelText } from "./words.js";

const LEFT = 56; // room for the labels
const REACH = 14; // how close a click has to be to a dot
const HIGHEST = 1500;
const LOWEST = -3200;

function timelineScale() {
  const { clientWidth: width, clientHeight: height } = $("timeline");
  const { from, to } = clock.view;
  const room = width - LEFT - 18;
  return {
    x: (day) => LEFT + ((day - from) / (to - from)) * room,
    day: (x) => clamp(from + ((x - LEFT) / room) * (to - from), from, to),
    y: (ppm) => 22 + ((HIGHEST - clamp(ppm, LOWEST, HIGHEST)) / (HIGHEST - LOWEST)) * (height - 50),
  };
}

export function drawTimeline(t) {
  const { ctx, width, height } = prepare("timeline");
  const scale = timelineScale();
  for (const ppm of [0, -2000]) level(ctx, levelText(ppm), LEFT, width, scale.y(ppm));
  drawCrossings(ctx, scale, height);
  drawReadings(ctx, scale, t);
  drawDates(ctx, scale, width, height);
  line(ctx, scale.x(t), 18, scale.x(t), height - 24, INK.text, [], 2);
  dot(ctx, scale.x(t), height - 24, 5, INK.text);
}

function drawCrossings(ctx, { x }, height) {
  const { from, to } = clock.view;
  const crossings = PLANETS.flatMap(({ letter, ...planet }) =>
    passesBetween(planet, from, to).map((time) => ({ letter, time })),
  ).sort((a, b) => a.time - b.time);
  let after = -Infinity; // keeps the letters apart when two planets cross close together
  for (const { letter, time } of crossings) {
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = INK[letter];
    ctx.fillRect(x(time) - 2.5, 20, 5, height - 46);
    ctx.globalAlpha = 1;
    after = Math.max(x(time), after + 12);
    label(ctx, letter, after, 9, { ink: INK[letter], size: 14, weight: 700 });
  }
}

function drawReadings(ctx, { x, y }, t) {
  const { from, to } = clock.view;
  const inside = (planet, day) => Math.abs(hoursFromPass(planet, day)) < planet.hours / 2 - 0.2;
  for (let i = indexAt(from); allReadings.time[i] < to; i++) {
    const planet = PLANETS.find((p) => inside(p, middleOf(i)));
    const size = planet ? 4 : 2.2;
    ctx.globalAlpha = middleOf(i) <= t ? 0.95 : 0.4;
    ctx.fillStyle = planet ? INK[planet.letter] : INK.reading;
    ctx.fillRect(x(middleOf(i)) - size / 2, y(allReadings.ppm[i]) - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
  const chosen = chosenReading();
  if (chosen === undefined || allReadings.time[chosen] < from || allReadings.time[chosen] >= to)
    return;
  dot(ctx, x(middleOf(chosen)), y(allReadings.ppm[chosen]), 4, INK.reading);
  ring(ctx, x(middleOf(chosen)), y(allReadings.ppm[chosen]), 8, INK.text);
}

function drawDates(ctx, { x }, width, height) {
  const { from, to } = clock.view;
  const step = width < 560 ? 14 : 7;
  for (let day = Math.ceil(from / step) * step; day < to; day += step) {
    const at = clamp(x(day), LEFT + 18, width - 22);
    label(ctx, dateText(day, DAY_AND_MONTH), at, height - 9, { size: 12 });
  }
}

// ---------- clicking and dragging ----------
function spotOf(i) {
  const { x, y } = timelineScale();
  return { reading: i, x: x(middleOf(i)), y: y(allReadings.ppm[i]) };
}

let drag = null;
const chart = {
  find(x, y) {
    if (drag?.moved) return null;
    const { day } = timelineScale();
    const from = indexAt(day(x - REACH));
    const nearby = Array.from({ length: indexAt(day(x + REACH)) - from }, (_, k) =>
      spotOf(from + k),
    );
    const near = nearest(nearby, x, y, REACH);
    return near ? { reading: near.reading } : null;
  },
  where: ({ reading }) => spotOf(reading),
  describe: ({ reading }) => ({ ...describeReading(reading), go: [rawRowsLink(reading)] }),
  step(point, key) {
    const forward = key === "ArrowRight" || key === "ArrowUp";
    const i = point ? point.reading + (forward ? 1 : -1) : indexAt(clock.t);
    return { reading: clamp(i, 0, allReadings.time.length - 1) };
  },
  onKeep: ({ reading }) => goTo(middleOf(reading)),
  onClick(point, e) {
    if (drag?.moved) return;
    if (point) return pick("timeline", point, true);
    closeCard();
    goTo(timelineScale().day(e.offsetX));
  },
  draw() {
    clock.stale = true;
  },
};

function followDrag(e) {
  if (!e.buttons || !drag) return;
  if (!drag.moved && Math.abs(e.offsetX - drag.from) < 5) return;
  if (!drag.moved) closeCard();
  drag.moved = true;
  goTo(timelineScale().day(e.offsetX));
}

export function startTimeline() {
  const canvas = $("timeline");
  makeClickable("timeline", chart);
  canvas.addEventListener("pointerdown", (e) => {
    drag = { from: e.offsetX, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", followDrag);
  for (const end of ["pointerup", "pointercancel"]) {
    // The click event comes after this, and it needs to know there was a drag.
    canvas.addEventListener(end, () => setTimeout(() => (drag = null)));
  }
}

// Scroll up to the opening scene and show one reading there.
export function showMoment(reading) {
  closeCard();
  goTo(middleOf(reading));
  window.scrollTo({ top: 0 });
  setTimeout(() => pick("timeline", { reading }, true), calmMotion ? 50 : 700); // once the page is there
}
