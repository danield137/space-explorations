// The full scan: score every made-up planet, keep the best one, hide it, and look for the next.
import { closeCard } from "./card.js";
import { clock } from "./clock.js";
import { allReadings } from "./data.js";
import { $ } from "./dom.js";
import { drawGuessSystem, matches, setGuess } from "./finder.js";
import { PLANET_SCORE, guesses, scoreOrbit, state } from "./guess.js";
import { allFound, showPlanetCards } from "./planet-cards.js";
import { PLANETS, distanceFor } from "./planets.js";
import { drawScores } from "./scores.js";
import { hideDips } from "./search.js";
import { whole } from "./words.js";

const FIRST_GUESS = 20;
const STEP_MS = 30; // short enough to keep the page responsive
let started = 0;

// A message instead of a timer: browsers slow timers down when the page is in the background.
const { port1: steps, port2: nextStep } = new MessageChannel();
steps.onmessage = scanSome;

function startScan() {
  closeCard();
  started = performance.now();
  Object.assign(state, { running: true, passes: null, tried: [], done: 0 });
  state.scores = new Float64Array(guesses.length);
  $("again").hidden = $("reset").hidden = $("passes").hidden = true;
  $("scan").hidden = false;
  $("scan").textContent = "Stop";
  scanSome();
}

function scanSome() {
  if (!state.running) return stopScan();
  const until = performance.now() + STEP_MS;
  while (state.done < guesses.length && performance.now() < until) {
    state.scores[state.done] = scoreOrbit(guesses[state.done]).strength;
    state.done++;
  }
  showProgress(guesses[state.done - 1]);
  if (state.done < guesses.length) nextStep.postMessage(0);
  else finishScan();
}

function showProgress(orbit) {
  const share = Math.round((state.done / guesses.length) * 100);
  $("progress").textContent = `Trying ${orbit.toFixed(2)} days (${share}%)`;
  drawGuessSystem(clock.t, { orbit, middle: clock.t, distance: distanceFor(orbit) });
  drawScores();
}

function stopScan() {
  $("progress").textContent = "Stopped.";
  $("passes").hidden = false;
  offerScan();
  drawScores();
  clock.stale = true;
}

function finishScan() {
  const seconds = (performance.now() - started) / 1000;
  const winner = state.scores.reduce(
    (best, score, i) => (score > state.scores[best] ? i : best),
    0,
  );
  state.running = false;
  setGuess(guesses[winner]);
  state.tried = [];
  const isPlanet = state.best.strength >= PLANET_SCORE;
  if (isPlanet) addPlanet();
  offerScan();
  $("scan").hidden = true;
  $("reset").hidden = $("passes").hidden = false;
  $("again").hidden = !isPlanet;
  $("progress").textContent = isPlanet ? foundText(seconds) : nothingLeftText();
  drawScores();
}

const foundText = (seconds) =>
  `Found one in ${seconds.toFixed(1)} seconds. Most of the smaller spikes are echoes of it.`;

const nothingLeftText = () =>
  `Nothing else stands out. ${allFound() ? "You found all four, using only the light." : ""}`;

function offerScan() {
  $("scan").textContent = `Scan all ${whole(guesses.length)} orbits`;
}

function addPlanet() {
  const { orbit, best, guess } = state;
  const known = PLANETS.find((p) => matches(orbit, p.orbit, 1e-3));
  const planet = known ?? { ...guess, letter: "?", hours: 3 };
  state.found.push({ orbit, score: best.strength, slot: best.slot, planet });
  showPlanetCards();
}

function hideAndScan() {
  const latest = state.found.at(-1);
  latest.hidden = true;
  state.readings = hideDips(state.readings, latest.orbit, latest.slot);
  startScan();
}

function startOver() {
  closeCard();
  Object.assign(state, { readings: allReadings, scores: null, done: 0, found: [] });
  $("again").hidden = $("reset").hidden = true;
  $("scan").hidden = false;
  $("progress").textContent = "";
  showPlanetCards();
  showFirstGuess();
}

function showFirstGuess() {
  state.tried = [];
  setGuess(FIRST_GUESS);
  state.tried = [];
  drawScores();
}

export function startScanning() {
  $("scan").addEventListener("click", () => {
    if (state.running)
      state.running = false; // the next step notices, and stops
    else startScan();
  });
  $("again").addEventListener("click", hideAndScan);
  $("reset").addEventListener("click", startOver);
  offerScan();
  showFirstGuess();
}
