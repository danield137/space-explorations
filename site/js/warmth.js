// How warm the planets might be. Nobody has measured this, so it's worked out for a bare rock without air:
// it takes in the star's light and gives off the same amount of heat.
import { $ } from "./dom.js";
import { INK, dot, label, line, prepare, ring } from "./draw.js";
import { hunt } from "./hunt.js";
import { STAR } from "./planets.js";
import { degrees } from "./words.js";

const SUN = { kelvin: 5772, width: 1 };
const SUN_RADIUS = 0.00465047; // in Earth-to-Sun distances
const HOME_PLANETS = [
  { name: "Earth", distance: 1, measured: 15 },
  { name: "Venus", distance: 0.7233, measured: 464 },
];
const COLDEST = -100;
const HOTTEST = 500;
const LEFT = 78; // room for the names
const ROWS = [42, 92, 136];

export function bareRock(star, distance, bounced = 0) {
  const kelvin = star.kelvin * Math.sqrt((star.width * SUN_RADIUS) / (2 * distance));
  return kelvin * (1 - bounced) ** 0.25 - 273.15;
}

export const warmth = (planet) => degrees(Math.round(bareRock(STAR, planet.distance)));

export function drawWarmth() {
  const { ctx, width, height } = prepare("warmth");
  const bounced = $("bounced").value / 100;
  const x = (celsius) => LEFT + ((celsius - COLDEST) / (HOTTEST - COLDEST)) * (width - LEFT - 14);
  drawThermometer(ctx, x, width, height);
  label(ctx, STAR.name, 0, ROWS[0], { align: "left", ink: INK.text, size: 14 });
  if (!hunt.known.length) {
    label(ctx, "none found yet", x(COLDEST) + 6, ROWS[0], { align: "left", size: 14 });
  }
  for (const { letter, distance } of hunt.known) {
    const at = x(bareRock(STAR, distance, bounced));
    ring(ctx, at, ROWS[0], 7, INK[letter], 3);
    label(ctx, letter, at, ROWS[0] + 19, { ink: INK[letter], size: 14, weight: 700 });
  }
  HOME_PLANETS.forEach((planet, i) => {
    drawHomePlanet(ctx, planet, x, ROWS[i + 1], bareRock(SUN, planet.distance, bounced));
  });
  $("bounced-text").textContent = `${$("bounced").value}%`;
  $("warmth").setAttribute("aria-label", inOneSentence());
}

function inOneSentence() {
  const estimates = hunt.known.map((planet) => `Planet ${planet.letter} about ${warmth(planet)}.`);
  return `Estimated temperatures. ${estimates.join(" ")} The same estimate gives 5 degrees for Earth, which is really 15, and 54 for Venus, which is really 464.`;
}

function drawThermometer(ctx, x, width, height) {
  const bottom = height - 24;
  ctx.fillStyle = "rgba(142,203,255,.13)";
  ctx.fillRect(x(0), 0, x(100) - x(0), bottom);
  label(ctx, "liquid water", x(50), 11, { ink: INK.reading, size: 12 });
  for (let celsius = COLDEST; celsius <= HOTTEST; celsius += 100) {
    line(ctx, x(celsius), 22, x(celsius), bottom);
  }
  const marks = width < 400 ? [0, 200, 400] : [-100, 0, 100, 200, 300, 400, 500];
  for (const mark of marks) {
    const text = mark === marks.at(-1) ? degrees(mark) : degrees(mark).split(" ")[0];
    label(ctx, text, Math.min(x(mark), width - 21), height - 9, { size: 12 });
  }
}

// Planets we can check: a line from the estimate to the real temperature.
function drawHomePlanet(ctx, { name, measured }, x, y, estimate) {
  label(ctx, name, 0, y, { align: "left", ink: INK.text, size: 14 });
  line(ctx, x(estimate), y, x(measured), y, INK.dip, [], 2);
  dot(ctx, x(estimate), y, 7, "#111a30");
  ring(ctx, x(estimate), y, 7, INK.text, 3);
  dot(ctx, x(measured), y, 7, INK.dip);
  const style = { ink: INK.dip, weight: 650 };
  const hasRoom = x(measured) + 90 <= x(HOTTEST);
  if (hasRoom)
    label(ctx, `really ${degrees(measured)}`, x(measured) + 16, y, { ...style, align: "left" });
  else
    label(ctx, `really ${degrees(measured)}`, x(measured) + 7, y - 18, {
      ...style,
      align: "right",
    });
}

export function startWarmth() {
  $("bounced").addEventListener("input", drawWarmth);
  drawWarmth();
}
