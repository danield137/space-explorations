// The finding tool: make up a planet, and see what the real light did each time it would pass.
import { addChart, closeCard, pick, picked } from "./card.js";
import { clock } from "./clock.js";
import { data, span } from "./data.js";
import { $ } from "./dom.js";
import { prepare } from "./draw.js";
import { drawEvidence, startEvidence } from "./evidence.js";
import { PLANET_SCORE, state, tryOrbit } from "./guess.js";
import { drawOrbits } from "./orbits.js";
import { PLANETS } from "./planets.js";
import { drawScores, startScores } from "./scores.js";
import { percent } from "./words.js";

const MINUTE = 1 / 1440;
const PASSES_MS = 7000;

export function setGuess(orbit) {
  if (["rows", "average", "score"].includes(picked.chart)) closeCard();
  tryOrbit(orbit);
  $("orbit").value = state.orbit;
  $("orbit-text").textContent = `${state.orbit.toFixed(4)} days`;
  $("sql-orbit").textContent = state.orbit.toFixed(6);
  showScore();
  drawEvidence();
  drawScores();
  clock.stale = true;
}

export const matches = (orbit, target, slack) => Math.abs(orbit / target - 1) < slack;

// ---------- the score ----------
function showScore() {
  const { strength } = state.best;
  $("score").classList.toggle("planet", strength >= PLANET_SCORE);
  $("score-text").textContent = `Score ${strength.toFixed(1)}`;
  $("verdict").textContent = verdictFor(state.orbit, strength);
}

function verdictFor(orbit, score) {
  const near = PLANETS.find((p) => matches(orbit, p.orbit, 5e-4));
  if (near && state.found.some((f) => f.planet === near && f.hidden)) {
    return `You already found ${near.name}, so its dips are hidden now.`;
  }
  if (near) return verdictNear(near, orbit);
  if (score < PLANET_SCORE)
    return "Just noise. The light does nothing special when your planet passes.";
  const ratios = [1 / 3, 1 / 2, 2 / 3, 3 / 2, 2, 3];
  const echo = PLANETS.find((p) => ratios.some((ratio) => matches(orbit, p.orbit * ratio, 3e-3)));
  if (!echo) {
    return "The light dips on some passes, but not enough of them. You may be close to a planet.";
  }
  const why =
    orbit < echo.orbit
      ? "Only some of your planet's passes meet a dip."
      : "Your planet is slower, so it misses some of the dips.";
  return `An echo of ${echo.name}, which really takes ${echo.orbit.toFixed(2)} days. ${why}`;
}

// A small error in the guess adds up, because it repeats on every orbit.
function verdictNear({ name, orbit: real, year }, orbit) {
  const minutes = Math.abs(orbit - real) / MINUTE;
  const trips = Math.floor(span / orbit);
  const hours = (minutes * trips) / 60;
  if (hours <= 1.5) {
    return `The dips line up. This is ${name}, discovered in ${year}. Add 1 minute and watch the line tilt.`;
  }
  return `Close to ${name}, but ${minutes.toFixed(1)} minutes off. Over ${trips} orbits that adds up to ${hours.toFixed(0)} hours, so your planet shows up at the wrong time.`;
}

function describeScore() {
  const { average, n } = state.dip;
  const left = percent(data.noise / Math.sqrt(n), 4);
  return {
    title: "How the score works",
    value: `${percent(average)} \u00f7 ${left} = ${state.best.strength.toFixed(1)}`,
    rows: [
      ["Darkest 3 hours", average < 0 ? `${percent(average)} dimmer` : "not dimmer"],
      ["Readings in them", `${n}`],
      ["Jitter of one reading", percent(data.noise)],
      ["Jitter left after averaging", left],
    ],
    note: `The score is how many times bigger the dip is than the jitter that's left. Noise alone stays below about 7.5 for this star, so ${PLANET_SCORE} or more is probably a planet.`,
  };
}

// ---------- the made-up planet, seen from above ----------
export function drawGuessSystem(t, guess = state.guess) {
  const { ctx, width, height } = prepare("guess-system");
  const r = Math.min(width / 2, height / 2 - 14) - 8;
  const place = { x: width / 2, y: height / 2 - 10, scale: r / 0.19, foot: height - 26 };
  const planets = $("peek").checked ? PLANETS : state.found.map(({ planet }) => planet);
  drawOrbits(ctx, place, t, planets, guess);
}

// Send the made-up planet around and add one row each time it passes. Slow at first, then faster.
export function showPasses(now) {
  const { rows, guess, passes } = state;
  const share = Math.min(1, (now - passes.started) / PASSES_MS);
  const done = rows.length * share ** 2.2;
  state.shown = Math.floor(done);
  const { trip } = rows[Math.min(state.shown, rows.length - 1)];
  drawGuessSystem(guess.middle + (trip - 1 + done - state.shown) * guess.orbit);
  drawEvidence();
  if (share < 1) return;
  state.passes = null;
  clock.stale = true;
}

export function startFinder() {
  addChart("score", {
    where: () => ({ x: $("score").clientWidth / 2, y: $("score").clientHeight }),
    describe: describeScore,
    draw() {},
  });
  startEvidence();
  startScores((orbit) => {
    if (state.running) return;
    closeCard();
    setGuess(orbit);
  });
  $("orbit").addEventListener("input", (e) => setGuess(Number(e.target.value)));
  for (const button of document.querySelectorAll("[data-nudge]")) {
    const step = Number(button.dataset.nudge) * MINUTE;
    button.addEventListener("click", () => setGuess(state.orbit + step));
  }
  $("score").addEventListener("click", () => {
    if (picked.chart === "score") closeCard();
    else pick("score", { score: true }, true);
  });
  $("passes").addEventListener("click", () => {
    closeCard();
    state.passes = { started: performance.now() };
  });
  $("peek").addEventListener("change", () => (clock.stale = true));
}
