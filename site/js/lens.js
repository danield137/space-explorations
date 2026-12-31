// The star up close, seen from Earth, while your planet passes in front of it.
// TESS only measures how much light arrives. To make that easy to see, missing light is drawn as something blurry that
// crosses the star. It crosses when the real light dips, and for as long as that lasts. So it only moves along with your
// planet if you got the moment and the crossing right.
import { $ } from "./dom.js";
import { INK, clamp, dot, label, ring } from "./draw.js";
import { COLUMNS, measureDip, rowOf, state } from "./guess.js";
import { CROSSINGS } from "./search.js";
import { dateText } from "./words.js";

export function drawLens(ctx, { x, y, r }, { pass, hours }) {
  const disc = { x, y, r: r * 0.68 };
  const dip = pass === undefined ? dipInAll() : dipInOne(rowOf(pass));
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.clip();
  dot(ctx, x, y, r, "#03050c");
  drawDisc(ctx, disc);
  if (dip) drawDip(ctx, disc, dip, hours);
  if (state.planet) drawPlanet(ctx, placeOf(disc, hours, state.planet.hours), disc.r, state.planet);
  else ring(ctx, placeOf(disc, hours, state.hours).x, y, disc.r * 0.3, INK.guess, 2.5);
  ctx.restore();
  ring(ctx, x, y, r, "rgba(238,242,249,.6)", 1.5);
  const title = pass === undefined ? `All ${state.rows.length} passes together` : dateText(pass);
  label(ctx, title, x, y + r + 17, { ink: INK.text, size: 14, weight: 650 });
  label(ctx, inWords(dip, pass), x, y + r + 35, { size: 13 });
}

// Straight through the middle of the star, unless we know better. "crossing" is how many hours it takes.
function placeOf({ x, y, r }, hours, crossing) {
  const { ratio = 0, height = 0 } = state.planet ?? {};
  const halfWay = r * Math.sqrt((1 + ratio) ** 2 - height ** 2);
  return { x: x + (hours / (crossing / 2)) * halfWay, y: y + height * r };
}

function drawDisc(ctx, { x, y, r }) {
  const skin = ctx.createRadialGradient(x, y, 0, x, y, r);
  skin.addColorStop(0, "#ffd9ae");
  skin.addColorStop(0.7, "#ffb070");
  skin.addColorStop(1, "#dd7434");
  dot(ctx, x, y, r, skin);
}

// Once you know the planet, you can see how small it really is.
function drawPlanet(ctx, { x, y }, disc, { letter, ratio }) {
  dot(ctx, x, y, ratio * disc + 2, INK[letter]);
  dot(ctx, x, y, ratio * disc, "#05070d");
}

// ---------- the missing light ----------
// As a shadow crossing the star, or as the whole star getting darker.
function drawDip(ctx, disc, { sure, late, crossing }, hours) {
  if (!sure) return;
  const away = hours - late;
  if ($("shadow").checked) return drawShadow(ctx, placeOf(disc, away, crossing), disc.r, sure);
  const now = clamp(2 - Math.abs(away), 0, 1);
  dot(ctx, disc.x, disc.y, disc.r, `rgba(3,5,12,${0.6 * sure * now})`);
}

function drawShadow(ctx, { x, y }, disc, sure) {
  const size = disc * (0.85 - 0.3 * sure); // sharper when we're surer
  const blur = ctx.createRadialGradient(x, y, 0, x, y, size);
  blur.addColorStop(0, `rgba(3,5,12,${0.95 * sure})`);
  blur.addColorStop(0.35, `rgba(3,5,12,${0.75 * sure})`);
  blur.addColorStop(1, "rgba(3,5,12,0)");
  dot(ctx, x, y, size, blur);
}

let all = { average: null };
function dipInAll() {
  const { average } = state;
  if (all.average !== average) {
    all = { average, dip: darkestIn(average, { crossings: CROSSINGS, from: 5, to: 11 }) };
  }
  return all.dip;
}

// One pass is too jittery to tell how long the dip lasts, but all of them together aren't.
function dipInOne(row) {
  if (!row?.ppm.slice(20, 28).some(Number.isFinite)) return null; // TESS wasn't watching
  const cells = Array.from(row.ppm, (ppm) => ({ ppm, n: Number.isFinite(ppm) ? 1 : 0 }));
  const { sure, crossing } = dipInAll();
  return {
    ...darkestIn(cells, { crossings: [1.5], from: 3.5, to: 6.5 }),
    crossing: sure ? crossing : state.hours,
  };
}

// The darkest stretch of a row: how many hours late it is, how long it lasts, and how sure we are that it's more than
// jitter, from 0 to 1. "from" and "to" are how far it has to stand out for that.
function darkestIn(cells, { crossings, from, to }) {
  let best = { score: 0, first: 0, crossing: crossings[0] };
  for (const crossing of crossings) {
    for (let first = 0; first + 2 * crossing <= COLUMNS; first++) {
      const { score } = measureDip(cells, first, 2 * crossing);
      if (score > best.score) best = { score, first, crossing };
    }
  }
  const { score, first, crossing } = best;
  const late = (first + crossing - COLUMNS / 2) / 2;
  return {
    crossing,
    sure: clamp((score - from) / (to - from), 0, 1),
    late: Math.abs(late) > 0.5 ? late : 0, // the readings can't tell half an hour apart
  };
}

function inWords(dip, pass) {
  if (!dip) return "TESS wasn't watching";
  if (!dip.sure) return "Nothing to see";
  if (dip.late)
    return `The star dims ${Math.abs(dip.late)} h ${dip.late > 0 ? "later" : "earlier"}`;
  if (state.planet || pass !== undefined || dip.crossing === state.hours) {
    return "Something dims the star";
  }
  return `Something crosses, but ${dip.crossing < state.hours ? "faster" : "slower"}`;
}
