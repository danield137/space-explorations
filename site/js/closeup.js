// The star up close with a planet crossing it, and the star's light right below.
import { chosenReading, pointIn } from "./card.js";
import { clock, crossingAt } from "./clock.js";
import { allReadings, indexAt, middleOf } from "./data.js";
import { INK, clamp, dot, label, level, line, ring } from "./draw.js";
import { barOf, drawGlow, drawPile, quiet } from "./jitter.js";
import { PLANETS, dimming, isPassing, nextCrossing, passesBetween } from "./planets.js";
import { hoursText, inWords, levelText, percent, whole } from "./words.js";

let lastCrossing = { planet: PLANETS[1], time: passesBetween(PLANETS[1], 222, 224)[0] };

// Returns where the dots and the bars were drawn, so they can be clicked.
export function drawCloseUp(ctx, { lens, light, pile }, t) {
  const crossing = crossingAt(t);
  if (crossing) lastCrossing = crossing;
  // While playing, the last crossing stays in view until the next one starts.
  const scene = crossing ?? (clock.playing ? lastCrossing : { planet: null, time: t });
  const disc = lens.r * 0.64;
  const scale = lightScale(light, lens.x, disc, scene);
  dot(ctx, lens.x, lens.y, lens.r, "#03050c");
  drawDisc(ctx, lens.x, lens.y, disc);
  const spots = drawLight(ctx, light, pile, scale, scene.planet, t, crossing ? t : Infinity);
  if (crossing) drawSilhouette(ctx, lens, disc, scale, crossing.planet, t);
  ring(ctx, lens.x, lens.y, lens.r, "rgba(238,242,249,.6)", 1.5);
  label(ctx, crossing ? crossingText(crossing, t) : nextText(t), lens.x, lens.y - lens.r - 20, {
    ink: crossing ? INK[crossing.planet.letter] : INK.soft,
    size: 15,
    weight: 650,
  });
  return spots;
}

function crossingText({ planet, time }, t) {
  if (isPassing(planet, t)) return `Planet ${planet.letter} is in front of the star`;
  return `Planet ${planet.letter} ${t < time ? "is about to cross" : "just crossed"}`;
}

function nextText(t) {
  const { planet, time } = nextCrossing(t);
  return `Next crossing: planet ${planet.letter}, in ${(time - t).toFixed(1)} days`;
}

function drawDisc(ctx, x, y, radius) {
  const skin = ctx.createRadialGradient(x, y, 0, x, y, radius);
  skin.addColorStop(0, "#ffd9ae");
  skin.addColorStop(0.7, "#ffb070");
  skin.addColorStop(1, "#dd7434");
  dot(ctx, x, y, radius, skin);
}

function drawSilhouette(ctx, lens, disc, scale, planet, t) {
  const x = scale.x(t);
  const y = lens.y + planet.height * disc;
  const lightY = scale.y(-dimming(t));
  const size = planet.ratio * disc;
  const ink = INK[planet.letter];
  line(ctx, x, y, x, lightY, ink, [3, 4], 1.5);
  if (Math.hypot(x - lens.x, y - lens.y) < lens.r - 3) {
    dot(ctx, x, y, size + 1.5, ink);
    dot(ctx, x, y, size, "#05070d");
  }
  dot(ctx, x, lightY, 4.5, ink);
}

// ---------- the light ----------
// The hours line up with the star above, so the light dips right below the planet.
function lightScale({ left, right, top, bottom }, middle, disc, { planet, time }) {
  const reach = planet ? Math.sqrt((1 + planet.ratio) ** 2 - planet.height ** 2) : 1;
  const perHour = (disc * reach) / (planet ? planet.hours / 2 : 1.4);
  const low = -Math.max(1500, (planet?.dip ?? 0) * 1.25);
  const high = 1300;
  return {
    low,
    high,
    middle,
    perHour,
    first: time - (middle - left) / perHour / 24,
    last: time + (right - middle) / perHour / 24,
    x: (day) => middle + (day - time) * 24 * perHour,
    y: (ppm) => top + ((high - clamp(ppm, low, high)) / (high - low)) * (bottom - top),
  };
}

function drawLight(ctx, { left, right, bottom }, pile, scale, planet, t, until) {
  const ink = planet ? INK[planet.letter] : INK.soft;
  const jitter = allReadings.expected[Math.min(indexAt(t), allReadings.expected.length - 1)];
  for (const ppm of [0, scale.low < -2000 ? -2000 : -1000]) {
    level(ctx, levelText(ppm), left, right, scale.y(ppm));
  }
  drawExpectedLight(ctx, scale, ink, jitter, Math.min(until, scale.last));
  const note = `glow and curve: the jitter to expect, \u00b1${percent(jitter)}`;
  label(ctx, note, (left + pile.right) / 2, bottom + 35, { size: 12 });
  const readings = drawReadings(ctx, scale, t);
  const bars = drawSpread(ctx, pile, scale, ink, readings, t);
  const dots = `${whole(quiet.length)} dots`;
  label(ctx, dots, pile.right, bottom + 16, { align: "right", size: 12 });
  drawHourMarks(ctx, { left, right, y: bottom + 16 }, scale, planet ? "middle" : "now");
  return { readings, pile: bars };
}

// The line the light should follow, in a glow that shows how far jitter can move a dot from it.
function drawExpectedLight(ctx, { x, y, first }, ink, jitter, until) {
  const points = [];
  for (let day = first; day <= until; day += 0.0015) points.push({ x: x(day), dim: dimming(day) });
  const backwards = [...points].reverse();
  const trace = (list, shift) => list.forEach((p) => ctx.lineTo(p.x, y(shift - p.dim)));
  drawGlow(ctx, ink, (reach) => {
    trace(points, reach * jitter);
    trace(backwards, -reach * jitter);
  });
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  trace(points, 0);
  ctx.stroke();
}

const latestBy = (spots, t) => spots.findLast(({ reading }) => middleOf(reading) <= t);

function drawReadings(ctx, { x, y, first, last }, t) {
  const spots = [];
  for (let i = indexAt(first); middleOf(i) < last; i++) {
    const spot = { reading: i, x: x(middleOf(i)), y: y(allReadings.ppm[i]) };
    const chosen = chosenReading() === i;
    ctx.globalAlpha = chosen || middleOf(i) <= t ? 1 : 0.35;
    dot(ctx, spot.x, spot.y, chosen ? 6.5 : 4.5, INK.reading);
    ctx.globalAlpha = 1;
    if (chosen) ring(ctx, spot.x, spot.y, 10, INK.text);
    spots.push(spot);
  }
  const latest = latestBy(spots, t);
  if (latest) {
    const text = `Latest reading: ${inWords(allReadings.ppm[latest.reading]).toLowerCase()}`;
    label(ctx, text, x(first), y(Infinity) - 14, { align: "left", ink: INK.reading });
  }
  return spots;
}

// All the quiet dots piled up by brightness, and the curve for where a dot should land right now.
function drawSpread(ctx, pile, scale, ink, readings, t) {
  const chosen = readings.find(({ reading }) => reading === chosenReading());
  if (chosen) line(ctx, chosen.x + 12, chosen.y, pile.left, chosen.y, INK.text, [2, 4]);
  const lit = pointIn("stage")?.pile ?? barOf((chosen ?? latestBy(readings, t))?.reading);
  return drawPile(ctx, pile, scale, { ink, middle: -dimming(t), lit });
}

function drawHourMarks(ctx, { left, right, y }, { middle, perHour }, zero) {
  for (const hours of perHour > 66 ? [-2, -1, 0, 1, 2] : [-2, 0, 2]) {
    const x = middle + hours * perHour;
    if (x > left + 24 && x < right - 24) label(ctx, hoursText(hours, zero), x, y, { size: 12 });
  }
}
