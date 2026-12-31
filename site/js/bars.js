// Bars next to both sliders. The longer a bar, the better the dips line up there.
import { SHOWN } from "./data.js";
import { $ } from "./dom.js";
import { INK, label, prepare } from "./draw.js";
import { MAX_DAYS, MIN_DAYS, PLANET_SCORE, guesses, state, yearScores } from "./guess.js";
import { hunt } from "./hunt.js";
import { SLOTS_PER_DAY } from "./search.js";
import { LEFT, RIGHT } from "./timeline.js";

const LONGEST = 25; // a score this high fills all the room there is

// ---------- every year you've tried, and with hints on, all the others too ----------
const EDGE = 11; // half of the slider's handle
const FIRST = 52; // where the bars start

const room = () => $("year-bars").clientHeight - 2 * EDGE;
const toY = (year) => EDGE + ((MAX_DAYS - year) / (MAX_DAYS - MIN_DAYS)) * room();
export const yearAt = (y) => MAX_DAYS - ((y - EDGE) / room()) * (MAX_DAYS - MIN_DAYS);

export function drawYearBars() {
  const { ctx, width } = prepare("year-bars");
  for (const [y, score] of bestPerPixel()) {
    drawBar(ctx, score, (thick) => {
      ctx.fillRect(
        FIRST,
        y - thick / 2,
        Math.min(1, score / LONGEST) * (width - FIRST - 14),
        thick,
      );
    });
  }
  for (const day of [1, 10, 20, 30, 40, 50, 60]) {
    label(ctx, day, 18, toY(day), { align: "right", size: 13 });
  }
  for (const { letter, orbit } of hunt.known) {
    const style = { align: "right", ink: INK[letter], size: 16, weight: 700 };
    label(ctx, letter, width - 2, toY(orbit), style);
  }
}

function bestPerPixel() {
  const best = new Map();
  yearScores().forEach((score, i) => {
    if (!score || !(hunt.hints || state.tried[i])) return;
    const y = Math.round(toY(guesses[i]));
    best.set(y, Math.max(best.get(y) ?? 0, score));
  });
  return best;
}

function drawBar(ctx, score, draw) {
  const standsOut = score >= PLANET_SCORE;
  ctx.fillStyle = standsOut ? INK.good : INK.reading;
  ctx.globalAlpha = standsOut ? 1 : 0.4;
  draw(standsOut ? 2.5 : 1);
  ctx.globalAlpha = 1;
}

// The planet whose letter you clicked, if you did.
export const letterAt = (x, y) =>
  x > $("year-bars").clientWidth - 24 && hunt.known.find((p) => Math.abs(toY(p.orbit) - y) < 12);

// ---------- every moment your planet could pass, for the year you've chosen ----------
const days = () => ($("start-bars").clientWidth - LEFT - RIGHT) / (SHOWN.to - SHOWN.from);
export const startAt = (x) => SHOWN.from + (x - LEFT) / days();

export function drawStartBars() {
  const { ctx, width, height } = prepare("start-bars");
  for (let x = LEFT; x < width - RIGHT; x++) {
    const score = bestBetween(startAt(x), startAt(x + 1));
    drawBar(ctx, score, (thick) => {
      const tall = Math.min(1, Math.max(0, score) / LONGEST) * height;
      ctx.fillRect(x + (1 - thick) / 2, height - tall, thick, tall);
    });
  }
}

// The scores repeat every year, and they're stored by when a crossing starts, which is half its slots before its middle.
function bestBetween(from, to) {
  const first = Math.floor((from % state.year) * SLOTS_PER_DAY) - state.hours;
  const count = Math.ceil((to - from) * SLOTS_PER_DAY);
  const slots = state.moments.length;
  let best = 0;
  for (let k = 0; k < count; k++) {
    best = Math.max(best, state.moments[(first + k + slots) % slots]);
  }
  return best;
}
