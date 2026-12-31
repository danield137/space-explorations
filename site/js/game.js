// Locking in your guess: is there really a planet with this year, at this moment?
import { closeCard } from "./card.js";
import { calmMotion, holdClock, releaseClock, restartClock } from "./clock.js";
import { showPlanet } from "./controls.js";
import { $ } from "./dom.js";
import { BY_EYE, forgetScores, goTo, goToBeginning, isClose, state } from "./guess.js";
import { addFind, forgetEverything, showEverything } from "./hunt.js";
import { PLANETS, passNear } from "./planets.js";

function lockIn() {
  closeCard();
  state.attempts++;
  const planet = PLANETS.find((p) => isClose(p, state, BY_EYE));
  if (!planet) return sayNo();
  goTo(planet.orbit, passNear(planet, state.start));
  holdClock();
  releaseClock(); // to watch it pass
  addFind({ planet, score: state.score });
}

function sayNo() {
  state.wrong = true;
  showPlanet();
  if (calmMotion) return;
  const steps = [0, -6, 6, -4, 0].map((x) => ({ transform: `translateX(${x}px)` }));
  $("lock").animate(steps, 320);
}

export function startOver() {
  goToBeginning();
  forgetScores();
  forgetEverything();
  restartClock();
}

export function hideAgain() {
  goToBeginning();
  showEverything(false);
  restartClock();
}

export function startGame() {
  $("lock").addEventListener("click", lockIn);
}
