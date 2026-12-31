// Your made-up planet: how long its year is, when it passes in front of the star, how long it takes to cross, and what
// the real light did each time.
import { SHOWN, allReadings, data, span } from "./data.js";
import { dips } from "./dips.js";
import { clamp } from "./draw.js";
import { hunt } from "./hunt.js";
import { distanceFor, hoursFromPass, passNear, passesBetween } from "./planets.js";
import {
  CROSSINGS,
  SLOTS_PER_DAY,
  hideDips,
  lowerBound,
  makeGuesses,
  scoreGuess,
  scoreMoments,
  scorePass,
  toScore,
} from "./search.js";

export const PLANET_SCORE = 8.5; // for this star, noise alone stays below about 8.3
export const MIN_DAYS = 1;
export const MAX_DAYS = 60; // the timeline shows two months, so a longer year would never come back on it
export const COLUMNS = 48; // each row shows 24 hours, in half-hour cells
export const guesses = makeGuesses(MIN_DAYS, MAX_DAYS, span);
export const COARSE = 3; // trying every third year first is fine: years this close score high together
const MOST_PASSES = 3; // how many to show one by one

const toHalfHour = (day) => Math.round(day * SLOTS_PER_DAY) / SLOTS_PER_DAY;
const BEGINNING = {
  aim: 14, // the year on the slider, in days with two decimals
  chosen: toHalfHour(dips[0].time), // when you want your planet to pass, in days
  hours: 3, // how long it takes to cross the star
  untouched: true, // whether you haven't moved anything yet
  wrong: false, // whether you just locked in something that isn't a planet
};

export const state = {
  ...BEGINNING,
  attempts: 0, // how often you've locked something in
  year: 14, // the exact year we try. It rounds to the one on the slider
  start: 0, // when your planet passes. Its other passes are whole years away
  comesBack: false, // whether something comes back with this year and crossing time, whenever that is
  planet: null, // the planet with this year and these passes, if you know it
  near: null, // the same, but it doesn't have to be exact
  passes: [], // the first few passes on the timeline, in days
  rows: [], // the light on every pass
  average: [], // those rows averaged: { ppm, n } for each column
  score: 0, // how far the light in the box stands out
  dip: null, // how dark it is, and how many readings there are
  moments: [], // the score of every other moment in this year
  light: allReadings, // without the dips of the planets you've found
  scores: CROSSINGS.map(() => new Float64Array(guesses.length)), // for each crossing time, the score of every year
  tried: new Uint8Array(guesses.length), // 1 for the years you tried yourself
};

// The score of every year with your crossing time, 0 for the ones that weren't tried yet.
export const yearScores = () => state.scores[CROSSINGS.indexOf(state.hours)];
export function scoreAt(i) {
  if (!yearScores()[i]) scoreYear(i);
  return yearScores()[i];
}

function scoreYear(i) {
  const best = scoreGuess(guesses[i], state.light, data.noise);
  best.forEach((score, k) => (state.scores[k][i] = score));
}

// ---------- choosing a year and a moment ----------
// A year has to be right to within a minute or so, but a pixel on a slider is worth hours. So a slider picks the best
// spot close by, if anything lines up there. The arrows go exactly where you send them.
const SLIDING = { days: 0.15, hours: 12 };
const EXACT = { days: 0.005, hours: 0.25 }; // what two decimals and half hours leave open
export const BY_EYE = { days: 0.2, hours: 12 }; // on the timeline, you can't see a smaller difference than this

export const slideYear = (aim) =>
  tryPlanet(aim, state.chosen, { ...SLIDING, days: Math.min(SLIDING.days, aim / 100) });
export const slideStart = (start) => tryPlanet(state.aim, start, { ...SLIDING, days: EXACT.days });
export const goTo = (aim, start) => tryPlanet(aim, start, EXACT);
export const crossIn = (hours) => {
  state.hours = clamp(hours, CROSSINGS[0], CROSSINGS.at(-1));
  goTo(state.aim, state.start);
};
export const goToBeginning = () => {
  state.hours = BEGINNING.hours;
  goTo(BEGINNING.aim, BEGINNING.chosen);
  Object.assign(state, BEGINNING);
};

export const isClose = (planet, { aim, start }, { days, hours }) =>
  Math.abs(planet.orbit - aim) <= days && Math.abs(hoursFromPass(planet, start)) <= hours;

function tryPlanet(someYear, someStart, around) {
  const aim = clamp(Math.round(someYear * 100) / 100, MIN_DAYS, MAX_DAYS);
  const start = toHalfHour(clamp(someStart, SHOWN.from, SHOWN.to));
  const known = (reach) => hunt.known.find((p) => isClose(p, { aim, start }, reach)) ?? null;
  const planet = known(around);
  const near = planet ?? known({ days: 0.3, hours: 12 });
  const light = near ? allReadings : state.light; // so you can still see its dips
  const best = bestYear(aim, around.days);
  const comesBack = scoreAt(best) >= PLANET_SCORE;
  let fit = { year: aim, start };
  if (planet) fit = { year: planet.orbit, start: passNear(planet, start) };
  else if (comesBack) fit = lineUp(best, fit, light, around);
  Object.assign(state, { ...fit, planet, near, comesBack, chosen: start, wrong: false });
  state.aim = Math.round(state.year * 100) / 100;
  look(light);
}

// Tries every third year around the one you want, then the ones around the best of those.
function bestYear(aim, reach) {
  const from = lowerBound(guesses, aim - reach);
  const to = lowerBound(guesses, aim + reach);
  const tried = [];
  for (let i = from; i < to; i += COARSE) tried.push(i);
  tried.sort((a, b) => scoreAt(b) - scoreAt(a));
  let best = tried[0];
  for (const i of tried.slice(0, 4)) {
    for (let k = Math.max(from, i - 2); k <= Math.min(to - 1, i + 2); k++) {
      if (scoreAt(k) > scoreAt(best)) best = k;
    }
  }
  for (const i of tried) state.tried[i] = 1;
  state.tried[best] = 1;
  return best;
}

// From one year we try to the next, the last pass moves by more than an hour. A planet that crosses in an hour needs
// better than that. So this looks in between, for the year and the moment where your passes meet the dips best.
const FINER = 4;
function lineUp(i, { year: aim, start }, light, { days, hours }) {
  const gap = Math.abs(guesses[i] - guesses[i ? i - 1 : 1]);
  const slack = Math.floor((hours * SLOTS_PER_DAY) / 24);
  let best = { strength: PLANET_SCORE, year: guesses[i], start }; // your planet stays put if nothing lines up
  for (let k = -FINER; k <= FINER; k++) {
    const year = guesses[i] + (k / FINER) * gap;
    if (Math.abs(year - aim) > days) continue;
    const pass = scorePass(start, year, light, data.noise, slack);
    if (pass.strength > best.strength) best = { ...pass, year };
  }
  return { year: best.year, start: best.start };
}

// What the real light did each time your planet passed.
function look(light) {
  const { hours, year } = state;
  state.moments = scoreMoments(year, hours, light, data.noise);
  state.rows = passRows(light, yourPlanet());
  state.average = averageOf(state.rows);
  state.passes = passesBetween(yourPlanet(), SHOWN.from, SHOWN.to).slice(0, MOST_PASSES);
  state.dip = measureDip(state.average, COLUMNS / 2 - hours, 2 * hours);
  state.score = state.dip.score;
}

export const yourPlanet = () => ({
  orbit: state.year,
  middle: state.start,
  hours: state.hours,
  distance: distanceFor(state.year),
});

export const linesUp = () => state.score >= PLANET_SCORE;

// How dark a few cells of a row are, how many readings they hold, and how far they stand out.
export function measureDip(row, first, cells) {
  let sum = 0;
  let n = 0;
  for (const cell of row.slice(first, first + cells)) {
    if (!cell.n) continue;
    sum += cell.ppm * cell.n;
    n += cell.n;
  }
  return { average: sum / n, n, score: toScore(sum, n, data.noise) };
}

// Takes the planets you've found out of the light, so their dips don't get in the way of the others.
// Years that stood out because of them don't anymore, so those scores are worked out again.
export function hideFinds() {
  state.light = hunt.finds.reduce(
    (readings, { planet }) => hideDips(readings, planet.orbit, planet.middle),
    allReadings,
  );
  for (let i = 0; i < guesses.length; i++) {
    if (state.scores.some((scores) => scores[i] > PLANET_SCORE - 1.5)) scoreYear(i);
  }
}

export function forgetScores() {
  state.attempts = 0;
  for (const scores of state.scores) scores.fill(0);
  state.tried.fill(0);
}

// ---------- one row for each pass ----------
// 12 hours on either side. Missing readings are NaN.
function passRows({ time, ppm }, { orbit, middle }) {
  const rows = new Map();
  for (let i = 0; i < time.length; i++) {
    const trip = Math.round((time[i] - middle) / orbit);
    const offset = time[i] - middle - trip * orbit;
    const cell = Math.floor((offset + 0.5) * SLOTS_PER_DAY + 1e-6);
    if (cell < 0 || cell >= COLUMNS) continue;
    if (!rows.has(trip)) rows.set(trip, emptyRow(middle + trip * orbit));
    rows.get(trip).ppm[cell] = ppm[i];
    rows.get(trip).time[cell] = time[i];
  }
  return [...rows.values()].sort((a, b) => a.pass - b.pass);
}

// "pass" is when the planet is in the middle of the star, in days.
const emptyRow = (pass) => ({
  pass,
  ppm: new Float64Array(COLUMNS).fill(NaN),
  time: new Float64Array(COLUMNS),
});

function averageOf(rows) {
  return Array.from({ length: COLUMNS }, (_, cell) => {
    let sum = 0;
    let n = 0;
    for (const { ppm } of rows) {
      if (Number.isNaN(ppm[cell])) continue;
      sum += ppm[cell];
      n++;
    }
    return { ppm: sum / n, n };
  });
}

export const rowOf = (pass) => state.rows.find((row) => Math.abs(row.pass - pass) < 1e-6);
