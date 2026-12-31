// The moment being shown, in days since the first reading. Time slows down when a planet crosses the star.
import { closeCard } from "./card.js";
import { $ } from "./dom.js";
import { clamp } from "./draw.js";
import { PLANETS, hoursFromPass, nextCrossing } from "./planets.js";

const FAST = 1.6; // days per second
const SLOW = 1.4 / 24;
const MARGIN = 1.5; // hours of slow motion before and after a crossing
const HOME = { from: 209.9, to: 255.95 }; // six weeks of nearly unbroken readings in early 2019

export const calmMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// "view" is the stretch of time on the timeline. "stale" means the pictures need drawing again.
export const clock = { t: 222.75, playing: !calmMotion, stale: true, view: HOME };

export function moveClock(seconds) {
  const hoursAway = PLANETS.map((p) => Math.abs(hoursFromPass(p, clock.t)) - p.hours / 2);
  const calm = clamp((Math.min(...hoursAway) - MARGIN) / 8, 0, 1);
  const slowest = $("slow").checked ? SLOW : FAST;
  clock.t += seconds * (slowest + (FAST - slowest) * calm);
  if (clock.t > clock.view.to) rewind();
}

function rewind() {
  clock.view = HOME;
  clock.t = HOME.from;
}

const ICONS = { Pause: "M7 5h4v14H7zM13 5h4v14h-4z", Play: "M8 5l12 7-12 7z" };

export function setPlaying(playing) {
  const action = playing ? "Pause" : "Play";
  clock.playing = playing;
  clock.stale = true;
  $("play").setAttribute("aria-label", action);
  $("play").innerHTML =
    `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="${ICONS[action]}"/>
  </svg>`;
}

export function pause() {
  if (clock.playing) setPlaying(false);
}

// Move to any moment, shifting the timeline if that moment is outside it.
export function goTo(day) {
  const inside = ({ from, to }) => day >= from && day <= to;
  if (!inside(clock.view)) clock.view = inside(HOME) ? HOME : { from: day - 23, to: day + 23 };
  clock.t = day;
  clock.stale = true;
  pause();
}

// The crossing happening at a given time, if there is one.
export function crossingAt(t) {
  const near = PLANETS.map((planet) => ({ planet, hours: hoursFromPass(planet, t) }))
    .filter(({ planet, hours }) => Math.abs(hours) < planet.hours / 2 + MARGIN)
    .sort((a, b) => Math.abs(a.hours) - Math.abs(b.hours))[0];
  return near && { planet: near.planet, time: t - near.hours / 24 };
}

// Always move on: skip past the crossing we are in now, and the one we last jumped to.
let lastSkip = -Infinity;
function skipToCrossing() {
  closeCard();
  const current = crossingAt(clock.t)?.time ?? -Infinity;
  const justSkipped = Math.abs(clock.t - lastSkip) < 0.2 ? lastSkip : -Infinity;
  const { planet, time } = nextCrossing(Math.max(clock.t, current + 0.01, justSkipped + 0.01));
  if (time > clock.view.to) {
    lastSkip = -Infinity;
    rewind();
  } else {
    lastSkip = time;
    clock.t = time - (planet.hours / 2 + MARGIN) / 24;
  }
  setPlaying(true);
}

export function startClock() {
  $("play").addEventListener("click", () => {
    closeCard();
    setPlaying(!clock.playing);
  });
  $("skip").addEventListener("click", skipToCrossing);
  setPlaying(clock.playing);
}
