import assert from "node:assert/strict";
import { test } from "node:test";
import { allReadings, data } from "../site/js/data.js";
import { guesses, state, tryOrbit } from "../site/js/guess.js";
import { PLANETS } from "../site/js/planets.js";
import { DIP_SLOTS, SLOTS_PER_DAY, hideDips, scoreGuess } from "../site/js/search.js";

const total = new Float64Array(3000);
const seen = new Float64Array(3000);
const scoreOf = (orbit, readings) => scoreGuess(orbit, readings, data.noise, total, seen);

// The slider moves in hundredths of a day, so every position can be scored in whole numbers.
// That leaves no rounding for a mistake to hide behind.
function exactScore(hundredths) {
  const strip = 12 * hundredths; // in 25ths of a half-hour slot
  const slots = Math.floor(strip / 25) + 1;
  const sum = new Float64Array(slots + DIP_SLOTS);
  const n = new Float64Array(slots + DIP_SLOTS);
  allReadings.time.forEach((time, i) => {
    const slot = Math.floor(((25 * Math.round(time * SLOTS_PER_DAY)) % strip) / 25);
    sum[slot] += allReadings.ppm[i];
    n[slot]++;
  });
  let best = -Infinity;
  for (let s = 0; s < slots; s++) {
    if (!n[s]) continue;
    const add = (values) => values.subarray(s, s + DIP_SLOTS).reduce((a, b) => a + b, 0);
    best = Math.max(best, -add(sum) / Math.sqrt(add(n)) / data.noise);
  }
  return best;
}

// Round orbits such as 5.73 days once made the search loop forever.
test("every slider position finishes with the right score", { timeout: 120_000 }, () => {
  for (let hundredths = 500; hundredths <= 4500; hundredths++) {
    const { strength } = scoreOf(hundredths / 100, allReadings);
    assert.ok(Math.abs(strength - exactScore(hundredths)) < 1e-6, `${hundredths / 100} days`);
  }
});

test("the scan finds all four planets, then only noise", { timeout: 300_000 }, () => {
  let readings = allReadings;
  const found = [];
  for (let round = 0; round < 5; round++) {
    let best = { strength: -Infinity };
    for (const orbit of guesses) {
      const { strength, slot } = scoreOf(orbit, readings);
      if (strength > best.strength) best = { orbit, strength, slot };
    }
    const planet = PLANETS.find((p) => Math.abs(best.orbit / p.orbit - 1) < 1e-3);
    found.push([planet?.letter ?? "noise", best.strength > 8.5]);
    readings = hideDips(readings, best.orbit, best.slot);
  }
  assert.deepEqual(found, [
    ["c", true],
    ["d", true],
    ["b", true],
    ["e", true],
    ["noise", false],
  ]);
});

test("a made-up planet gets one row for each pass, with its dip in the middle", () => {
  const planet = PLANETS.find(({ letter }) => letter === "c");
  tryOrbit(planet.orbit);
  const passes = new Set(state.rows.map(({ trip }) => trip));
  assert.equal(passes.size, state.rows.length);
  for (const { ppm, time } of state.rows) {
    time.forEach((at, cell) => {
      if (Number.isNaN(ppm[cell])) return;
      assert.equal(ppm[cell], allReadings.ppm[allReadings.time.indexOf(at)]);
    });
  }
  const middle = state.guess.middle - planet.middle;
  const hoursOff = (middle - Math.round(middle / planet.orbit) * planet.orbit) * 24;
  assert.ok(Math.abs(hoursOff) < 1, `the dip is ${hoursOff.toFixed(1)} hours from the real pass`);
});
