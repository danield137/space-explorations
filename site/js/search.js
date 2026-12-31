// The search itself. A "guess" is the orbit length of a made-up planet, in days.
export const SLOTS_PER_DAY = 48; // half-hour slots
export const DIP_SLOTS = 6; // look for the darkest 3 hours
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
// Only the start of each strip needs any maths.
export function stack(orbit, { time, ppm, stretches }, total, seen) {
  const length = orbit * SLOTS_PER_DAY;
  const slots = Math.floor(length) + 1;
  total.fill(0, 0, slots + DIP_SLOTS);
  seen.fill(0, 0, slots + DIP_SLOTS);
  for (let s = 0; s + 1 < stretches.length; s++) {
    for (let i = stretches[s]; i < stretches[s + 1];) {
      const beat = Math.round(time[i] * SLOTS_PER_DAY);
      const into = beat - length * Math.floor((beat + EDGE) / length);
      const left = Math.max(1, Math.ceil(length - EDGE - into)); // always move on by at least one
      const end = Math.min(stretches[s + 1], i + left);
      for (let slot = Math.max(0, Math.floor(into + EDGE)); i < end; i++, slot++) {
        total[slot] += ppm[i];
        seen[slot]++;
      }
    }
  }
  return slots;
}

// Score a guess by how far its darkest 3 hours stand out from the usual jitter.
export function scoreGuess(orbit, readings, noise, total, seen) {
  const slots = stack(orbit, readings, total, seen);
  let strength = -Infinity;
  let slot = 0;
  for (let s = 0; s < slots; s++) {
    if (!seen[s]) continue;
    let sum = 0;
    let n = 0;
    for (let k = s; k < s + DIP_SLOTS; k++) {
      sum += total[k];
      n += seen[k];
    }
    const score = -sum / Math.sqrt(n) / noise;
    if (score > strength) {
      strength = score;
      slot = s;
    }
  }
  return { strength, slot };
}

// Remove the readings taken while a found planet was in front of the star.
export function hideDips({ time, ppm }, orbit, slot) {
  const middle = (slot + DIP_SLOTS / 2) / SLOTS_PER_DAY;
  const keep = [];
  for (let i = 0; i < time.length; i++) {
    const gap = Math.abs(time[i] - orbit * Math.floor(time[i] / orbit) - middle);
    if (Math.min(gap, orbit - gap) > 2.75 / 24) keep.push(i);
  }
  return makeReadings(
    Float64Array.from(keep, (i) => time[i]),
    Float64Array.from(keep, (i) => ppm[i]),
  );
}
