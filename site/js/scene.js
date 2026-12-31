// The opening scene: the system from above, the star up close, and the timeline below them.
import { makeClickable, nearest } from "./card.js";
import { clock, pause } from "./clock.js";
import { drawCloseUp } from "./closeup.js";
import { describePlanet, describeReading } from "./describe.js";
import { $ } from "./dom.js";
import { INK, label, line, prepare } from "./draw.js";
import { describePile } from "./jitter.js";
import { drawOrbits } from "./orbits.js";
import { PLANETS, STAR } from "./planets.js";
import { rawRowsLink } from "./raw.js";
import { drawTimeline } from "./timeline.js";
import { clockText, dateText } from "./words.js";

const WIDE = 680; // narrower than this, the close-up goes below the system

// Where things were last drawn, so they can be clicked.
const spots = { planets: [], readings: [], pile: [] };

export function drawSky() {
  const { ctx, width, height } = prepare("sky");
  for (let i = 0; i < 220; i++) {
    const size = i % 17 ? 1.2 : 2;
    const x = ((i * 0.6180339) % 1) * width;
    const y = ((i * 0.7548777 + 0.31) % 1) * height;
    ctx.fillStyle = `rgba(255,255,255,${0.12 + (i % 7) * 0.07})`;
    ctx.fillRect(x, y, size, size);
  }
}

function tallLayout(width, height) {
  const r = Math.min(width / 2 - 26, 165);
  return {
    orbit: { x: width / 2, y: r + 14, r, foot: r * 2 + 34 },
    lens: { x: width / 2, y: r * 2 + 170, r: 82 },
    light: { left: 50, right: width - 66, top: r * 2 + 290, bottom: height - 46 },
    pile: { left: width - 58, right: width - 2 },
  };
}

function wideLayout(width, height) {
  const r = Math.min(width * 0.26, height / 2 - 24);
  const lens = Math.min(width * 0.13, height * 0.25);
  return {
    orbit: { x: width * 0.29, y: height / 2 - 8, r, foot: height - 24 },
    lens: { x: width * 0.77, y: lens + 40, r: lens },
    light: { left: width * 0.62, right: width * 0.92, top: lens * 2 + 84, bottom: height - 46 },
    pile: { left: width * 0.93, right: width - 2 },
  };
}

function drawStage(t) {
  const { ctx, width, height } = prepare("stage");
  const layout = width < WIDE ? tallLayout(width, height) : wideLayout(width, height);
  const { orbit } = layout;
  if (width >= WIDE) drawZoomLines(ctx, layout);
  nameStar(ctx, orbit); // first, so a planet passing by stays on top
  spots.planets = drawOrbits(ctx, { ...orbit, scale: orbit.r / 0.17 }, t, PLANETS);
  Object.assign(spots, drawCloseUp(ctx, layout, t));
}

function drawZoomLines(ctx, { orbit, lens }) {
  for (const side of [-1, 1]) {
    const from = orbit.y + side * 10;
    line(ctx, orbit.x, from, lens.x, lens.y + side * lens.r, "rgba(255,190,130,.16)");
  }
}

// Two short lines, so the name fits inside the smallest orbit.
function nameStar(ctx, { x, y }) {
  label(ctx, STAR.name, x, y - 67, { ink: INK.text, size: 15, weight: 650 });
  label(ctx, `(${STAR.lightYears} light-years)`, x, y - 50, { size: 12 });
}

export function showOpening() {
  drawStage(clock.t);
  drawTimeline(clock.t);
  $("date").textContent = `${dateText(clock.t)}, ${clockText(clock.t)}`;
}

// ---------- clicking the scene ----------
// A point is one of { planet }, { reading } or { pile }.
function findPoint(x, y) {
  const planet = nearest(spots.planets, x, y, 20);
  if (planet) return { planet: planet.planet.letter };
  const reading = nearest(spots.readings, x, y, 15);
  if (reading) return { reading: reading.reading };
  const bar = spots.pile.find((s) => x > s.left - 4 && y >= s.top && y < s.bottom);
  return bar ? { pile: bar.pile } : null;
}

function spotOf({ planet, pile, reading }) {
  if (pile !== undefined) return spots.pile.find((s) => s.pile === pile);
  if (planet) return spots.planets.find((s) => s.planet.letter === planet);
  return spots.readings.find((s) => s.reading === reading);
}

function describePoint({ planet, pile, reading }) {
  if (pile !== undefined) return describePile(pile);
  if (planet)
    return describePlanet(
      PLANETS.find((p) => p.letter === planet),
      clock.t,
    );
  return { ...describeReading(reading), go: [rawRowsLink(reading)] };
}

export function startScene() {
  makeClickable("stage", {
    find: findPoint,
    where: (point) => ({ x: 0, y: 0, ...spotOf(point), above: !point.planet }),
    describe: describePoint,
    onKeep: pause,
    draw() {
      clock.stale = true;
    },
  });
  drawSky();
}
