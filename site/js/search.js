// The search itself. A "guess" is the orbit length of a made-up planet, in days.
export const SLOTS_PER_DAY = 48; // half-hour slots
export const CROSSINGS = [1, 2, 3, 4]; // hours to cross the star. With a year of 60 days, 4 is the most it can take
const MOST_SLOTS = 2 * CROSSINGS.at(-1);

// The stacked light: the sum of the readings in each half-hour slot of the year, and how many there are.
// They stay in this file, instead of being passed around or exported, because that makes Chrome search faster.
const total = new Float64Array(80 * SLOTS_PER_DAY); // more than enough for a year of 60 days
const seen = new Float64Array(total.length);

const STAR_FACTOR = 0.0426; // depends on TOI-700's size and mass (Ofir 2014)
const EDGE = 1e-9; // round orbits put readings right on a slot's edge, where rounding could go either way

// Guesses sit closer together for short orbits, where a small error adds up over more trips.
export function makeGuesses(minDays, maxDays, spanDays) {
  const step = STAR_FACTOR / (spanDays * 2) / 3;
  const from = 1 / Math.cbrt(maxDays);
  const to = 1 / Math.cbrt(minDays);
  const count = Math.floor((to - from) / step) + 1;
  return Float64Array.from({ length: count }, (_, i) => (from + (count - 1 - i) * step) ** -3);
}

// Position of the first value in a sorted list that isn't below the one you're looking for.
export function lowerBound(sorted, value) {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

// Where each unbroken stretch of half-hour readings starts, plus the end.
function findStretches(time) {
  const starts = [0];
  for (let i = 1; i < time.length; i++) {
    const slotsApart = Math.round((time[i] - time[i - 1]) * SLOTS_PER_DAY);
    if (slotsApart !== 1) starts.push(i);
  }
  return Int32Array.from([...starts, time.length]);
}

export const makeReadings = (time, ppm) => ({ time, ppm, stretches: findStretches(time) });

// Cut the timeline into strips one orbit long, stack them, and add up each half-hour slot.
// Readings come on a steady beat, so inside a stretch the next one always lands in the next slot.
// Only the start of each strip needs any maths. The first strip begins at "from", in days.
export function stack(orbit, { time, ppm, stretches }, from = 0) {
  const length = orbit * SLOTS_PER_DAY;
  const offset = from * SLOTS_PER_DAY;
  const slots = Math.floor(length) + 1;
  total.fill(0, 0, slots + MOST_SLOTS);
  seen.fill(0, 0, slots + MOST_SLOTS);
  for (let s = 0; s + 1 < stretches.length; s++) {
    for (let i = stretches[s], end; i < stretches[s + 1]; i = end) {
      const beat = Math.round(time[i] * SLOTS_PER_DAY) - offset;
      const into = beat - length * Math.floor((beat + EDGE) / length);
      const left = Math.max(1, Math.ceil(length - EDGE - into)); // always move on by at least one
      end = Math.min(stretches[s + 1], i + left);
      addRun(ppm, i, end, Math.max(0, Math.floor(into + EDGE)));
    }
  }
  for (let s = 1; s <= slots; s++) seen[s] += seen[s - 1]; // from changes to counts
  return { slots, total, seen };
}

// Adds readings that follow each other. They fill the slots that follow each other, so only the ends need counting:
// from the first slot on there's one reading more, and after the last one there's one less.
function addRun(ppm, i, end, slot) {
  seen[slot]++;
  seen[slot + end - i]--;
  for (; i < end; i++, slot++) total[slot] += ppm[i];
}

// Score a guess by how far its darkest hours stand out from the usual jitter, for every time a crossing can take.
// Stacking is the slow part, so trying all of them takes no longer than trying one.
export function scoreGuess(orbit, readings, noise) {
  const { slots } = stack(orbit, readings);
  return CROSSINGS.map((hours) => slideBox(slots, 2 * hours) / noise);
}

// Slides a box along the strip, one slot at a time, and returns the best score it had.
function slideBox(slots, width) {
  let sum = 0;
  let n = 0;
  for (let s = 0; s < width; s++) {
    sum += total[s];
    n += seen[s];
  }
  let best = -Infinity;
  for (let s = 0; s < slots; s++) {
    if (seen[s]) best = Math.max(best, -sum / Math.sqrt(n));
    sum += total[s + width] - total[s];
    n += seen[s + width] - seen[s];
  }
  return best;
}

// The more readings there are in a box, the less jitter is left.
export const toScore = (sum, n, noise) => (n ? -sum / Math.sqrt(n) / noise : 0);

function scoreSlot(slot, hours, noise) {
  let sum = 0;
  let n = 0;
  for (let k = slot; k < slot + 2 * hours; k++) {
    sum += total[k];
    n += seen[k];
  }
  return toScore(sum, n, noise);
}

// The score of every moment in the year: a crossing that starts at each half-hour slot.
export function scoreMoments(orbit, hours, readings, noise) {
  const { slots } = stack(orbit, readings);
  return Float64Array.from({ length: slots }, (_, s) => scoreSlot(s, hours, noise));
}

// The best score of a planet that passes at a given moment, give or take some slots, and when that is.
// Tries every time a crossing can take, because the one that fits best sits right in the middle of the dip.
export function scorePass(start, orbit, readings, noise, mostSlack = 0) {
  const middle = Math.round((orbit * SLOTS_PER_DAY) / 2); // so the passes are nowhere near the ends of the strip
  stack(orbit, readings, start - middle / SLOTS_PER_DAY);
  const slack = Math.min(mostSlack, middle - CROSSINGS.at(-1));
  let best = { strength: -Infinity };
  for (let late = -slack; late <= slack; late++) {
    for (const hours of CROSSINGS) {
      const strength = scoreSlot(middle + late - hours, hours, noise);
      if (strength > best.strength) best = { strength, start: start + late / SLOTS_PER_DAY };
    }
  }
  return best;
}

// Remove the readings taken while a found planet was in front of the star.
export function hideDips({ time, ppm }, orbit, middle) {
  const keep = [];
  for (let i = 0; i < time.length; i++) {
    const trips = (time[i] - middle) / orbit;
    if (Math.abs(trips - Math.round(trips)) * orbit > 2.75 / 24) keep.push(i);
  }
  return makeReadings(
    Float64Array.from(keep, (i) => time[i]),
    Float64Array.from(keep, (i) => ppm[i]),
  );
}
