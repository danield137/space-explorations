// The dips you can see by eye on the timeline. They're found in the light alone, without the known planets.
import { SHOWN, allReadings, indexAt, middleOf } from "./data.js";
import { hunt } from "./hunt.js";
import { hoursFromPass } from "./planets.js";
import { SLOTS_PER_DAY } from "./search.js";

// Jitter almost never does this: at least two readings in a row this dark, in parts per million.
const DARK = -1200;
const DARK_ON_AVERAGE = -1600;

const { time, ppm } = allReadings;
export const dips = findDips(indexAt(SHOWN.from), indexAt(SHOWN.to));

function findDips(from, to) {
  const found = [];
  let run = [];
  for (let i = from; i <= to; i++) {
    const follows = Math.round((time[i] - time[i - 1]) * SLOTS_PER_DAY) === 1;
    const dark = ppm[i] < DARK;
    if (dark && follows) {
      run.push(i);
      continue;
    }
    const average = run.reduce((sum, r) => sum + ppm[r], 0) / run.length;
    if (run.length > 1 && average < DARK_ON_AVERAGE) found.push(toDip(run));
    run = dark ? [i] : [];
  }
  return found;
}

function toDip(run) {
  return {
    time: (middleOf(run[0]) + middleOf(run.at(-1))) / 2,
    darkest: run.reduce((a, b) => (ppm[b] < ppm[a] ? b : a)),
  };
}

// The ones that no planet you know explains.
export const mysteries = () =>
  dips.filter(
    ({ time }) => !hunt.known.some((p) => Math.abs(hoursFromPass(p, time)) < p.hours / 2 + 0.5),
  );
