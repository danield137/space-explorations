// Sends your planet around the star, again and again. Each time it passes in front, you see the real light of the next
// pass on the timeline. After those, you see all the passes on top of each other.
import { pointIn } from "./card.js";
import { clamp } from "./draw.js";
import { state } from "./guess.js";

const TRIP = 2.2; // seconds for a trip around the star
const SLOW = 3; // hours per second while your planet passes in front
const NEAR = 4; // hours before and after, to watch in slow motion
const EASE = 10; // hours it takes to slow down
const PAUSE_MS = 700; // to see what you just did, before your planet moves on

export const calmMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// "turn" counts the trips: at 0 your planet is at the first pass, at 1 it's at the next one, and so on.
// "stale" means the pictures need drawing again.
export const clock = { turn: 0, playing: !calmMotion, held: false, stale: true };

const lastTurn = () => state.passes.length; // the one that shows all passes together
const inTurns = (hours) => hours / 24 / state.year;

// What to show right now. "pass" is undefined when it's all of them together.
export function showing() {
  const turn = Math.round(clock.turn);
  return {
    pass: state.passes[turn],
    hours: (clock.turn - turn) * state.year * 24, // before or after the middle of the pass
    day: state.passes[0] + clock.turn * state.year,
    toEdge: Math.min(clock.turn + 0.5, lastTurn() + 0.5 - clock.turn), // trips until time jumps back
  };
}

export function moveClock(seconds) {
  if (clock.held || pointIn("stage")) return; // time waits while you change something, or look at a planet
  const calm = clamp((Math.abs(showing().hours) - NEAR) / EASE, 0, 1) ** 2;
  clock.turn += seconds * (inTurns(SLOW) + calm / TRIP);
  if (clock.turn > lastTurn() + 0.5) clock.turn -= lastTurn() + 1;
}

// While you change something, your planet waits in front of the star, with all its passes on top of each other.
let release;
export function holdClock() {
  clearTimeout(release);
  Object.assign(clock, { held: true, turn: lastTurn(), stale: true });
}

export function releaseClock() {
  clearTimeout(release);
  release = setTimeout(() => moveOn(lastTurn()), PAUSE_MS);
}

export function restartClock() {
  clearTimeout(release);
  moveOn(0);
}

// Start just before a pass, so you can watch all of it.
function moveOn(turn) {
  const before = clock.playing ? inTurns(NEAR) : 0;
  Object.assign(clock, { held: false, turn: turn - before, stale: true });
}
