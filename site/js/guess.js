// The made-up planet being tried, and what the real light did each time it would pass in front of the star.
import { allReadings, data, span } from "./data.js";
import { clamp } from "./draw.js";
import { distanceFor } from "./planets.js";
import { DIP_SLOTS, SLOTS_PER_DAY, makeGuesses, scoreGuess } from "./search.js";

export const PLANET_SCORE = 8.5; // for this star, noise alone stays below about 7.5
export const MIN_DAYS = 5;
export const MAX_DAYS = 45;
export const COLUMNS = 48; // each row shows 24 hours, in half-hour cells
export const guesses = makeGuesses(MIN_DAYS, MAX_DAYS, span);

export const state = {
  readings: allReadings, // without the dips we've hidden
  orbit: 20,
  best: null, // the darkest 3 hours of this orbit: { strength, slot }
  dip: null, // how dark they are, and how many readings they hold
  guess: null, // the made-up planet, ready to draw
  rows: [], // the light on each pass
  shown: 0, // how many rows are on screen, while playing pass by pass
  passes: null, // when that playback started
  tried: [], // orbits tried by hand, with their scores
  scores: null, // the scan: one score per guess
  done: 0,
  running: false,
  found: [],
};

const total = new Float64Array(MAX_DAYS * SLOTS_PER_DAY + 4 * DIP_SLOTS);
const seen = new Float64Array(total.length);
export const scoreOrbit = (orbit) => scoreGuess(orbit, state.readings, data.noise, total, seen);

export function tryOrbit(orbit) {
  state.orbit = clamp(orbit, MIN_DAYS, MAX_DAYS);
  state.best = scoreOrbit(state.orbit);
  state.dip = measureDip(state.best.slot);
  state.guess = {
    orbit: state.orbit,
    middle: (state.best.slot + DIP_SLOTS / 2) / SLOTS_PER_DAY,
    distance: distanceFor(state.orbit),
  };
  state.rows = passRows(state.readings, state.guess);
  state.shown = state.rows.length;
  state.passes = null;
  state.tried.push({ orbit: state.orbit, score: state.best.strength });
}

function measureDip(slot) {
  let sum = 0;
  let n = 0;
  for (let s = slot; s < slot + DIP_SLOTS; s++) {
    sum += total[s];
    n += seen[s];
  }
  return { average: sum / n, n };
}

// One row for each time the planet would pass, with 12 hours on either side. Missing readings are NaN.
function passRows({ time, ppm }, { orbit, middle }) {
  const rows = new Map();
  for (let i = 0; i < time.length; i++) {
    const trip = Math.round((time[i] - middle) / orbit);
    const offset = time[i] - middle - trip * orbit;
    const cell = Math.floor((offset + 0.5) * SLOTS_PER_DAY + 1e-6);
    if (cell < 0 || cell >= COLUMNS) continue;
    if (!rows.has(trip)) rows.set(trip, emptyRow(trip));
    rows.get(trip).ppm[cell] = ppm[i];
    rows.get(trip).time[cell] = time[i];
  }
  return [...rows.values()].sort((a, b) => a.trip - b.trip);
}

const emptyRow = (trip) => ({
  trip,
  ppm: new Float64Array(COLUMNS).fill(NaN),
  time: new Float64Array(COLUMNS),
});

export const valuesIn = (rows, cell) => rows.map((row) => row.ppm[cell]).filter(Number.isFinite);

export const averageRows = (rows) =>
  Array.from({ length: COLUMNS }, (_, cell) => {
    const values = valuesIn(rows, cell);
    return values.reduce((sum, ppm) => sum + ppm, 0) / values.length;
  });

export function scoreRows(rows) {
  const middle = rows.flatMap((row) => {
    const from = (COLUMNS - DIP_SLOTS) / 2;
    return [...row.ppm.slice(from, from + DIP_SLOTS)].filter(Number.isFinite);
  });
  if (!middle.length) return 0;
  return -middle.reduce((sum, ppm) => sum + ppm, 0) / Math.sqrt(middle.length) / data.noise;
}

// Averaging many passes shrinks the jitter: four times as many readings, half the jitter.
export function jitterLeft(rows) {
  const readings = rows.reduce((sum, row) => sum + row.ppm.filter(Number.isFinite).length, 0);
  return data.noise / Math.sqrt(Math.max(1, readings / COLUMNS));
}
