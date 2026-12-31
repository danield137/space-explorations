// The planets circling their star, seen from above. Orbits are to scale, the star and planets are drawn bigger.
import { pointIn } from "./card.js";
import { INK, dot, label, ring } from "./draw.js";
import { isPassing } from "./planets.js";

// "guess" is a made-up planet, drawn as an orange circle. Returns where each planet was drawn.
export function drawOrbits(ctx, place, t, planets, guess) {
  const blocked = planets.some((planet) => isPassing(planet, t));
  drawSightLine(ctx, place, blocked);
  const drawn = planets.map((planet) => ({ planet, ...drawPlanet(ctx, place, planet, t) }));
  if (guess) drawGuess(ctx, place, guess, t);
  drawStar(ctx, place);
  return drawn;
}

function placeOf(place, planet, t) {
  const turn = ((t - planet.middle) / planet.orbit) * 2 * Math.PI;
  const r = planet.distance * place.scale;
  return {
    x: place.x + r * Math.sin(turn),
    y: place.y + r * Math.cos(turn),
    r,
    angle: Math.PI / 2 - turn,
  };
}

function drawSightLine(ctx, { x, y, foot }, blocked) {
  const glow = ctx.createLinearGradient(0, y, 0, foot);
  glow.addColorStop(0, `rgba(255,190,130,${blocked ? 0.25 : 0.5})`);
  glow.addColorStop(1, "rgba(255,190,130,.06)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 6, y, 12, foot - y);
  label(ctx, "Earth is this way", x, foot + 12);
}

function drawPlanet(ctx, place, planet, t) {
  const at = placeOf(place, planet, t);
  const ink = INK[planet.letter] ?? INK.text;
  const size = 3.5 + (planet.ratio ?? 0.02) * 110;
  ring(ctx, place.x, place.y, at.r, INK.orbit, 1);
  drawTrail(ctx, place, at, ink);
  dot(ctx, at.x, at.y, size, ink);
  const chosen = pointIn("stage")?.planet === planet.letter;
  if (chosen || isPassing(planet, t)) ring(ctx, at.x, at.y, size + 5, INK.text);
  label(ctx, planet.letter, at.x + size + 10, at.y - 7, { ink, size: 15, weight: 700 });
  return at;
}

function drawTrail(ctx, place, { r, angle }, ink) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 14; i++) {
    ctx.globalAlpha = 0.6 * (1 - i / 14);
    ctx.beginPath();
    ctx.arc(place.x, place.y, r, angle + i * 0.06, angle + (i + 1.1) * 0.06);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawGuess(ctx, place, guess, t) {
  const at = placeOf(place, guess, t);
  const dash = 5 / at.r;
  ctx.strokeStyle = INK.dip;
  ctx.lineWidth = 1.5;
  // One arc per dash, because Safari draws dashed circles solid.
  for (let angle = 0; angle < 2 * Math.PI; angle += 2 * dash) {
    ctx.beginPath();
    ctx.arc(place.x, place.y, at.r, angle, angle + dash);
    ctx.stroke();
  }
  ring(ctx, at.x, at.y, 12, INK.dip, 3);
}

function drawStar(ctx, { x, y }) {
  const glow = ctx.createRadialGradient(x, y, 5, x, y, 42);
  glow.addColorStop(0, "rgba(255,180,110,.95)");
  glow.addColorStop(1, "rgba(255,150,80,0)");
  dot(ctx, x, y, 42, glow);
  dot(ctx, x, y, 13, "#ffd0a0");
}
