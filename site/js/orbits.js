// The planets circling their star, seen from above. Orbits are to scale, the star and planets are drawn bigger.
import { pointIn } from "./card.js";
import { calmMotion } from "./clock.js";
import { INK, clamp, dot, label, ring } from "./draw.js";
import { hunt } from "./hunt.js";
import { isPassing } from "./planets.js";

const ENTRANCE_MS = 1400;

// How far a planet has come in since it was found, from 0 to 1. Its orbit grows out of the star.
function entrance(planet) {
  if (calmMotion || !hunt.since.has(planet)) return 1;
  const share = clamp((performance.now() - hunt.since.get(planet)) / ENTRANCE_MS, 0, 1);
  return 1 - (1 - share) ** 3;
}

export const isEntering = () => hunt.known.some((planet) => entrance(planet) < 1);

// The orbits, with the star in the middle. "guess" is your made-up planet, if you don't know it yet.
export function drawOrbits(ctx, map, planets, guess) {
  for (const planet of planets) drawOrbit(ctx, map, planet);
  if (guess) drawDashes(ctx, map, guess.distance * map.scale);
  drawStar(ctx, map);
}

// Straight down is towards Earth.
function placeOf(map, planet, t) {
  const turn = ((t - planet.middle) / planet.orbit) * 2 * Math.PI;
  const r = planet.distance * map.scale;
  return {
    x: map.x + r * Math.sin(turn),
    y: map.y + r * Math.cos(turn),
    r,
    angle: Math.PI / 2 - turn,
  };
}

function drawOrbit(ctx, map, planet) {
  const grown = entrance(planet);
  const r = planet.distance * map.scale * grown;
  ring(ctx, map.x, map.y, r, INK.orbit, 1);
  if (grown === 1) return;
  ctx.globalAlpha = 1 - grown;
  ring(ctx, map.x, map.y, r, INK[planet.letter], 5);
  ctx.globalAlpha = 1;
}

// Returns where the planet is.
export function drawPlanet(ctx, map, planet, t, fade = 1) {
  const at = placeOf({ ...map, scale: map.scale * entrance(planet) }, planet, t);
  const ink = INK[planet.letter];
  const size = 3.5 + planet.ratio * 70;
  drawTrail(ctx, map, at, ink, fade);
  ctx.globalAlpha = fade;
  dot(ctx, at.x, at.y, size, ink);
  const chosen = pointIn("stage")?.planet === planet.letter;
  if (chosen || isPassing(planet, t)) ring(ctx, at.x, at.y, size + 4, INK.text);
  label(ctx, planet.letter, at.x + size + 8, at.y - 6, { ink, size: 15, weight: 700 });
  ctx.globalAlpha = 1;
  return { planet, ...at };
}

function drawTrail(ctx, map, { r, angle }, ink, fade) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 14; i++) {
    ctx.globalAlpha = 0.6 * (1 - i / 14) * fade;
    ctx.beginPath();
    ctx.arc(map.x, map.y, r, angle + i * 0.06, angle + (i + 1.1) * 0.06);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// One arc per dash, because Safari draws dashed circles solid.
function drawDashes(ctx, { x, y }, r) {
  const dash = 5 / r;
  ctx.strokeStyle = INK.guess;
  ctx.lineWidth = 1.5;
  for (let angle = 0; angle < 2 * Math.PI; angle += 2 * dash) {
    ctx.beginPath();
    ctx.arc(x, y, r, angle, angle + dash);
    ctx.stroke();
  }
}

export function drawGuess(ctx, map, guess, t) {
  const { x, y } = placeOf(map, guess, t);
  dot(ctx, x, y, 7, INK.panel);
  ring(ctx, x, y, 7, INK.guess, 3);
}

function drawStar(ctx, { x, y }) {
  const glow = ctx.createRadialGradient(x, y, 3, x, y, 26);
  glow.addColorStop(0, "rgba(255,180,110,.95)");
  glow.addColorStop(1, "rgba(255,150,80,0)");
  dot(ctx, x, y, 26, glow);
  dot(ctx, x, y, 9, "#ffd0a0");
}
