// Years that look like a planet's but only share part of its rhythm. At half a planet's year, for example, every
// second pass meets a dip, and at twice its year every pass does. Both score high, but only the real year scores highest.
import { PLANETS } from "./planets.js";

const SLACK = 3e-3;
const RATIOS = listRatios(12, 8);

// Fractions such as 1/2 or 3/2, simplest first. An echo is the planet's year times one of these.
function listRatios(most, parts) {
  const divide = (a, b) => (b ? divide(b, a % b) : a);
  const ratios = [];
  for (let a = 1; a <= most; a++) {
    for (let b = 1; b <= parts; b++) if (divide(a, b) === 1 && a !== b) ratios.push([a, b]);
  }
  return ratios.sort((x, y) => x[0] + x[1] - (y[0] + y[1]));
}

// The planet behind an echo, how many passes there are for each dip, and how long the real year is in words.
export function echoAt(year, found = []) {
  const planets = PLANETS.filter((planet) => !found.includes(planet));
  for (const [a, b] of RATIOS) {
    const planet = planets.find((p) => Math.abs(year / ((p.orbit * a) / b) - 1) < SLACK);
    if (planet) return { planet, everyNth: b, times: inTimes(b / a) };
  }
  return null;
}

function inTimes(ratio) {
  if (ratio === 2) return "twice";
  if (ratio === 1 / 2) return "half";
  if (ratio === 1 / 3) return "a third";
  return `${Number(ratio.toFixed(2))} times`;
}
