// With hints on, the computer tries every year in the background, and leaves the scores next to the slider.
import { drawYearBars } from "./bars.js";
import { COARSE, guesses, scoreAt } from "./guess.js";
import { hunt } from "./hunt.js";

const STEP_MS = 8; // short enough to keep the page responsive
let left = 0; // how many years are left to try. Long ones come first, because there are few of them

// A message instead of a timer: browsers slow timers down when the page is in the background.
const { port1: steps, port2: nextStep } = new MessageChannel();
steps.onmessage = trySome;

export function fillBars() {
  const waiting = left > 0;
  left = hunt.hints ? guesses.length : 0;
  if (!waiting) trySome();
}

function trySome() {
  const until = performance.now() + STEP_MS;
  for (; left > 0 && performance.now() < until; left -= COARSE) scoreAt(left - 1);
  drawYearBars();
  if (left > 0) nextStep.postMessage(0);
}
