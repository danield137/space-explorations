import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { SHOWN } from "../site/js/data.js";
import { mysteries } from "../site/js/dips.js";
import { echoAt } from "../site/js/echoes.js";
import * as guess from "../site/js/guess.js";
import * as hunt from "../site/js/hunt.js";
import { PLANETS, hoursFromPass, passNear, planetAt } from "../site/js/planets.js";

const { state, crossIn, goTo, linesUp, slideStart, slideYear } = guess;
const [b, c, d, e] = PLANETS;
const passOf = (planet) => passNear(planet, (SHOWN.from + SHOWN.to) / 2);

function find(planet) {
  hunt.addFind({ planet, score: 10 });
  guess.hideFinds();
}

beforeEach(() => {
  hunt.forgetEverything();
  guess.forgetScores();
  guess.hideFinds();
  guess.goToBeginning();
});

test("you can find every planet by sliding the year first, and then the moment", () => {
  for (const planet of PLANETS) {
    goTo(20, passOf(planet) + 3);
    for (const off of [-0.09, 0, 0.09]) slideYear(planet.orbit + off);
    assert.equal(planetAt(state.year), planet, planet.letter);
    assert.ok(state.comesBack && !linesUp(), `${planet.letter} isn't at this moment`);
    slideStart(passOf(planet) - 0.2);
    assert.ok(linesUp(), planet.letter);
    assert.ok(Math.abs(hoursFromPass(planet, state.start)) < 1, planet.letter);
  }
});

test("you can also choose the moment first, and then slide the year", () => {
  for (const planet of [c, d]) {
    goTo(20, passOf(planet) + 0.1);
    slideYear(planet.orbit + 0.09);
    assert.equal(planetAt(state.year), planet, planet.letter);
    assert.ok(linesUp(), planet.letter);
  }
});

test("sliding the year doesn't move your planet, unless something lines up close by", () => {
  goTo(20, 230.5);
  for (const year of [7.2, 18.3, 34, 44, 60]) {
    slideYear(year);
    assert.equal(state.start, 230.5, `${year} days`);
    assert.equal(state.year, year);
  }
});

test("the arrows go exactly where you send them", () => {
  goTo(16.05, passOf(c));
  assert.ok(linesUp());
  goTo(state.aim + 0.01, state.start);
  assert.equal(state.year, 16.06);
  assert.ok(!linesUp());
  goTo(16.05, state.start + 2 / 24);
  assert.ok(Math.abs(hoursFromPass(c, state.start) - 2) < 0.5);
  assert.ok(state.comesBack && !linesUp());
});

test("the box fits best when it's as wide as the planet takes to cross", () => {
  for (const planet of PLANETS) {
    const scores = [1, 2, 3, 4].map((hours) => {
      goTo(planet.orbit, passOf(planet));
      crossIn(hours);
      return state.score;
    });
    const best = scores.indexOf(Math.max(...scores)) + 1;
    assert.equal(best, Math.round(planet.hours), `${planet.letter}: ${scores}`);
  }
});

test("the box leaves your year and your moment alone, and starting over resets it", () => {
  goTo(20, 230.5);
  crossIn(1);
  assert.deepEqual([state.aim, state.start, state.hours], [20, 230.5, 1]);
  crossIn(0);
  assert.equal(state.hours, 1);
  crossIn(9);
  assert.equal(state.hours, 4);
  guess.goToBeginning();
  assert.equal(state.hours, 3);
});

test("the faintest planet only shows up once the box is wide enough", () => {
  for (const planet of [b, c, d]) find(planet);
  goTo(e.orbit, passOf(e));
  assert.ok(state.comesBack && linesUp());
  crossIn(1);
  assert.ok(!state.comesBack && !linesUp());
  crossIn(3);
  assert.ok(state.comesBack && linesUp());
});

test("everything stays on the slider and on the timeline", () => {
  goTo(0, 0);
  assert.deepEqual([state.year, state.start >= SHOWN.from], [1, true]);
  goTo(100, 1000);
  assert.deepEqual([state.year, state.start <= SHOWN.to], [60, true]);
  slideYear(1);
  slideStart(SHOWN.to);
  assert.ok(Number.isFinite(state.score));
});

test("a guess is right if you can't see a difference on the timeline", () => {
  const isRight = (days, hours) =>
    guess.isClose(c, { aim: c.orbit + days, start: passOf(c) + hours / 24 }, guess.BY_EYE);
  assert.ok(isRight(0, 0) && isRight(0.15, 0) && isRight(0, -10));
  assert.ok(!isRight(0.3, 0) && !isRight(0, 15) && !isRight(-c.orbit / 2, 0));
});

test("the echoes of a planet go away once you've found it", () => {
  slideYear(c.orbit / 2);
  assert.ok(linesUp());
  assert.deepEqual(echoAt(state.year), { planet: c, everyNth: 2, times: "twice" });
  find(c);
  slideYear(c.orbit / 2);
  assert.ok(!state.comesBack && !linesUp());
});

test("a planet you know shows its dips again when you go back to it", () => {
  find(c);
  goTo(c.orbit, passOf(c));
  assert.equal(state.planet, c);
  assert.ok(linesUp());
  goTo(c.orbit + 0.01, passOf(c));
  assert.deepEqual([state.planet, state.near], [null, c]);
});

test("the dips you can see by eye belong to planets c and d", () => {
  assert.equal(mysteries().length, 4);
  find(c);
  assert.equal(mysteries().length, 1);
  find(d);
  assert.equal(mysteries().length, 0);
});

test("everything can be shown, and hidden again", () => {
  hunt.showEverything(true);
  assert.deepEqual(hunt.hunt.known, PLANETS);
  hunt.showEverything(false);
  assert.deepEqual(hunt.hunt.known, []);
});

test("explains which planet an echo comes from", () => {
  assert.deepEqual(echoAt(b.orbit * 2), { planet: b, everyNth: 1, times: "half" });
  assert.equal(echoAt(b.orbit * 2, [b]), null);
  assert.equal(echoAt(e.orbit), null);
});
