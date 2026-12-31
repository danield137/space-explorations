// The score of every orbit tried so far, as a chart above the slider.
import { makeClickable, pointIn } from "./card.js";
import { span } from "./data.js";
import { $ } from "./dom.js";
import { INK, dot, label, level, line, prepare, ring } from "./draw.js";
import { MAX_DAYS, MIN_DAYS, PLANET_SCORE, guesses, state } from "./guess.js";

const LEFT = 44; // the slider below lines up with these
const RIGHT = 14;

const room = () => $("scores").clientWidth - LEFT - RIGHT;
const toX = (orbit) => LEFT + ((orbit - MIN_DAYS) / (MAX_DAYS - MIN_DAYS)) * room();
const toOrbit = (x) => MIN_DAYS + ((x - LEFT) / room()) * (MAX_DAYS - MIN_DAYS);

function scoreScale() {
  let top = Math.max(12, state.best.strength, ...state.tried.map(({ score }) => score));
  for (let i = 0; i < state.done; i++) top = Math.max(top, state.scores[i]);
  const bottom = $("scores").clientHeight - 22;
  const toY = (score) => bottom - (Math.max(0, score) / (top * 1.15)) * (bottom - 6);
  return { top, bottom, toY };
}

export function drawScores() {
  const { ctx, width, height } = prepare("scores");
  const { top, bottom, toY } = scoreScale();
  for (const score of top > 20 ? [0, 10, 20, 30] : [0, 5, 10, 15]) {
    if (score <= top) level(ctx, score, LEFT, width - RIGHT, toY(score));
  }
  for (let day = MIN_DAYS; day <= MAX_DAYS; day += width < 480 ? 10 : 5) {
    const text = day === MAX_DAYS ? `${day} days` : day;
    label(ctx, text, Math.min(toX(day), width - 30), height - 8, { size: 12 });
  }
  drawBars(ctx, toY);
  drawPlanetLine(ctx, width - RIGHT, toY(PLANET_SCORE));
  for (const { orbit, score } of state.tried) dot(ctx, toX(orbit), toY(score), 3.5, INK.text);
  if (!state.running) markGuess(ctx, toY(state.best.strength), bottom, width);
  const chosen = pointIn("scores");
  if (chosen) ring(ctx, toX(chosen.orbit), toY(chosen.score), 7, INK.text);
}

// There are far more scores than pixels, so each pixel shows its highest one.
function drawBars(ctx, toY) {
  const highest = new Map();
  for (let i = 0; i < state.done; i++) {
    const x = Math.round(toX(guesses[i]));
    highest.set(x, Math.max(highest.get(x) ?? 0, state.scores[i]));
  }
  ctx.fillStyle = INK.reading;
  for (const [x, score] of highest) {
    ctx.globalAlpha = score >= PLANET_SCORE ? 1 : 0.55;
    ctx.fillRect(x, toY(score), 1.3, toY(0) - toY(score));
  }
  ctx.globalAlpha = 1;
}

function drawPlanetLine(ctx, right, y) {
  const text = "above this line is probably a planet";
  line(ctx, LEFT, y, right, y, INK.good, [6, 5], 1.5);
  label(ctx, text, right, 9, { align: "right", ink: INK.good, size: 12 });
  line(ctx, right - 238, 9, right - 210, 9, INK.good, [6, 5], 1.5);
}

function markGuess(ctx, y, bottom, width) {
  const x = toX(state.orbit);
  const onRight = x < width - 100;
  ctx.fillStyle = INK.dip;
  ctx.fillRect(x - 1.5, y, 3, bottom - y);
  dot(ctx, x, y, 5, INK.dip);
  label(ctx, `${state.orbit.toFixed(2)} days`, x + (onRight ? 11 : -11), Math.max(22, y), {
    align: onRight ? "left" : "right",
    ink: INK.dip,
    weight: 650,
  });
}

// ---------- clicking ----------
function highestNear(x) {
  let best = null;
  for (let i = 0; i < state.done; i++) {
    const near = Math.abs(toX(guesses[i]) - x) < 5;
    if (near && state.scores[i] > (best?.score ?? -1))
      best = { orbit: guesses[i], score: state.scores[i] };
  }
  return best;
}

function triedNear(x, y) {
  const { toY } = scoreScale();
  const near = state.tried
    .map(({ orbit, score }) => ({ orbit, score, away: Math.hypot(toX(orbit) - x, toY(score) - y) }))
    .filter(({ away }) => away < 12)
    .sort((a, b) => a.away - b.away)[0];
  return near ? { orbit: near.orbit, score: near.score } : null;
}

export function startScores(onPick) {
  makeClickable("scores", {
    find: (x, y) => highestNear(x) ?? triedNear(x, y),
    where: ({ orbit, score }) => ({ x: toX(orbit), y: scoreScale().toY(score) }),
    describe: ({ orbit, score }) => ({
      title: "One made-up planet",
      value: `Score ${score.toFixed(1)}`,
      rows: [
        ["One orbit", `${orbit.toFixed(4)} days`],
        ["Passes since 2018", `${Math.floor(span / orbit)}`],
      ],
      go: [],
    }),
    onClick: (point, e) => onPick(point?.orbit ?? toOrbit(e.offsetX)),
    draw: drawScores,
  });
}
