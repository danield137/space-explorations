import assert from "node:assert/strict";
import { test } from "node:test";
import { allReadings, data } from "../site/js/data.js";
import * as guess from "../site/js/guess.js";
import { PLANETS, hoursFromPass, passNear, planetAt } from "../site/js/planets.js";
import { CROSSINGS, SLOTS_PER_DAY, hideDips, scoreGuess, scorePass } from "../site/js/search.js";

const { COARSE, MAX_DAYS, MIN_DAYS, goTo, guesses, state } = guess;
const scoreOf = (year, readings) => scoreGuess(year, readings, data.noise);

// The slider moves in hundredths of a day, so every position can be scored in whole numbers.
// That leaves no rounding for a mistake to hide behind.
function exactScores(hundredths) {
  const strip = 12 * hundredths; // in 25ths of a half-hour slot
  const slots = Math.floor(strip / 25) + 1;
  const sum = new Float64Array(slots + 8);
  const n = new Float64Array(slots + 8);
  allReadings.time.forEach((time, i) => {
    const slot = Math.floor(((25 * Math.round(time * SLOTS_PER_DAY)) % strip) / 25);
    sum[slot] += allReadings.ppm[i];
    n[slot]++;
  });
  return CROSSINGS.map((hours) => {
    let best = -Infinity;
    for (let s = 0; s < slots; s++) {
      if (!n[s]) continue;
      const add = (values) => values.subarray(s, s + 2 * hours).reduce((a, b) => a + b, 0);
      best = Math.max(best, -add(sum) / Math.sqrt(add(n)) / data.noise);
    }
    return best;
  });
}

// Round years such as 5.73 days once made the search loop forever.
test("every slider position finishes with the right scores", { timeout: 300_000 }, () => {
  for (let hundredths = MIN_DAYS * 100; hundredths <= MAX_DAYS * 100; hundredths++) {
    const exact = exactScores(hundredths);
    scoreOf(hundredths / 100, allReadings).forEach((score, i) =>
      assert.ok(Math.abs(score - exact[i]) < 1e-6, `${hundredths / 100} days, box ${i}`),
    );
  }
});

// The highest score of any year, for each box.
function bestYears(readings) {
  const best = CROSSINGS.map(() => ({ score: -Infinity }));
  for (let i = 0; i < guesses.length; i += COARSE) {
    scoreOf(guesses[i], readings).forEach((score, box) => {
      if (score > best[box].score) best[box] = { score, year: guesses[i] };
    });
  }
  return best;
}

test("trying every year finds all four planets, then only noise", { timeout: 300_000 }, () => {
  let readings = allReadings;
  const found = [];
  for (let round = 0; round < 4; round++) {
    const { score, year } = bestYears(readings)[CROSSINGS.indexOf(3)];
    const planet = planetAt(year);
    found.push([planet?.letter, score > guess.PLANET_SCORE]);
    readings = hideDips(readings, planet.orbit, planet.middle);
  }
  assert.deepEqual(found, [
    ["c", true],
    ["d", true],
    ["b", true],
    ["e", true],
  ]);
  bestYears(readings).forEach(({ score, year }, box) =>
    assert.ok(score < guess.PLANET_SCORE, `${score} at ${year} days, with box ${box}`),
  );
});

test("scores a planet at the moment you choose, or at the best one close by", () => {
  for (const { orbit, middle, letter } of PLANETS) {
    const scoreNear = (start, slack) => scorePass(start, orbit, allReadings, data.noise, slack);
    assert.ok(scoreNear(middle, 0).strength > guess.PLANET_SCORE, letter);
    assert.ok(scoreNear(middle + 0.3, 0).strength < guess.PLANET_SCORE, letter);
    const best = scoreNear(middle + 0.3, 16);
    assert.ok(best.strength > guess.PLANET_SCORE, letter);
    assert.ok(Math.abs(best.start - middle) < 1 / 24, letter);
  }
});

test("your planet gets one row for each pass, with its dip in the middle", () => {
  const planet = PLANETS.find(({ letter }) => letter === "c");
  goTo(planet.orbit, passNear(planet, 240));
  const passes = new Set(state.rows.map(({ pass }) => pass));
  assert.equal(passes.size, state.rows.length);
  for (const { ppm, time } of state.rows) {
    time.forEach((at, cell) => {
      if (Number.isNaN(ppm[cell])) return;
      assert.equal(ppm[cell], allReadings.ppm[allReadings.time.indexOf(at)]);
    });
  }
  const hoursOff = hoursFromPass(planet, state.start);
  assert.ok(Math.abs(hoursOff) < 1, `the dip is ${hoursOff.toFixed(1)} hours from the real pass`);
});
