// The real light on each pass of the made-up planet, and all those passes averaged.
import { makeClickable, pointIn } from "./card.js";
import { data, indexAt, span } from "./data.js";
import { readingFacts } from "./describe.js";
import { $ } from "./dom.js";
import { INK, clamp, dot, label, level, prepare, ring } from "./draw.js";
import { COLUMNS, averageRows, jitterLeft, scoreRows, state, valuesIn } from "./guess.js";
import { drawGlow } from "./jitter.js";
import { rawRowsLink } from "./raw.js";
import { DIP_SLOTS } from "./search.js";
import { showMoment } from "./timeline.js";
import {
  SHORT_DATE,
  dateText,
  hoursText,
  inWords,
  levelText,
  percent,
  readingTime,
  signed,
  toDate,
} from "./words.js";

const LEFT = 54; // room for the labels
const TOP = 20;
const MIDDLE = COLUMNS / 2;

export function drawEvidence() {
  drawRows();
  drawAverage();
}

const deepestAverage = () => -Math.min(...averageRows(state.rows).filter(Number.isFinite));

function drawHours(ctx, width, height) {
  for (const hours of [-8, -4, 0, 4, 8]) {
    const x = LEFT + ((hours + 12) / 24) * (width - LEFT);
    const short = `${hours < 0 ? "\u2212" : "+"}${Math.abs(hours)} h`;
    label(ctx, width > 520 || !hours ? hoursText(hours) : short, x, height - 9, { size: 12 });
  }
}

// ---------- one row for each pass ----------
function rowsScale() {
  const { clientWidth: width, clientHeight: height } = $("rows");
  return {
    width,
    height,
    w: (width - LEFT) / COLUMNS,
    h: (height - TOP - 22) / Math.max(1, state.rows.length),
  };
}

function drawRows() {
  const { ctx } = prepare("rows");
  const scale = rowsScale();
  const darkest = Math.max(2.5 * data.noise, deepestAverage());
  state.rows.slice(0, state.shown).forEach((row, r) => drawRow(ctx, scale, row, r, darkest));
  ctx.globalAlpha = 1;
  const middle = LEFT + (scale.width - LEFT) / 2;
  label(ctx, "your planet is in front here", middle, 8, { ink: INK.dip, size: 12, weight: 650 });
  drawYears(ctx, scale.height);
  drawHours(ctx, scale.width, scale.height);
  const chosen = pointIn("rows");
  if (chosen) outlineCell(ctx, scale, chosen);
}

function drawRow(ctx, { w, h }, row, r, darkest) {
  row.ppm.forEach((ppm, cell) => {
    if (Number.isNaN(ppm)) return;
    const box = [LEFT + cell * w, TOP + r * h, w + 0.5, h + 0.5];
    ctx.globalAlpha = 1;
    ctx.fillStyle = INK.cell;
    ctx.fillRect(...box);
    ctx.globalAlpha = clamp(-ppm / darkest, 0, 1);
    ctx.fillStyle = INK.dip;
    ctx.fillRect(...box);
  });
}

function drawYears(ctx, height) {
  if (!state.rows.length) return;
  const style = { align: "right", size: 12 };
  const first = dateText(state.rows[0].trip * state.orbit, { year: "numeric" });
  label(ctx, first, LEFT - 8, TOP + 7, style);
  label(ctx, toDate(span).getUTCFullYear(), LEFT - 8, height - 30, style);
}

function outlineCell(ctx, { width, w, h }, { row, cell }) {
  const y = TOP + row * h;
  const tall = Math.max(h, 5);
  ctx.fillStyle = "rgba(238,242,249,.16)";
  ctx.fillRect(LEFT, y, width - LEFT, Math.max(h, 1.5));
  ctx.strokeStyle = INK.text;
  ctx.lineWidth = 2;
  ctx.strokeRect(LEFT + cell * w - 1, y + h / 2 - tall / 2 - 1, w + 2, tall + 2);
}

const hasReading = (row, cell) => Number.isFinite(state.rows[row]?.ppm[cell]);
const readingIn = ({ row, cell }) => indexAt(state.rows[row].time[cell] - 1e-6);

function sinceMiddle(cell) {
  const hours = Math.min(Math.abs(cell - MIDDLE), Math.abs(cell + 1 - MIDDLE)) / 2;
  const range = { 0: "0 to 30 min", 0.5: "30 min to 1 h" }[hours] ?? `${hours} to ${hours + 0.5} h`;
  return `${range} ${cell < MIDDLE ? "before" : "after"} the middle of the pass`;
}

const rowsChart = {
  find(x, y) {
    const { w, h } = rowsScale();
    const cell = Math.floor((x - LEFT) / w);
    const wanted = Math.floor((y - TOP) / h);
    if (cell < 0 || cell >= COLUMNS) return null;
    const reach = Math.max(1, Math.round(4 / h)); // thin rows: accept one a few pixels away
    for (let away = 0; away <= reach; away++) {
      for (const row of [wanted - away, wanted + away]) {
        if (row < state.shown && hasReading(row, cell)) return { row, cell };
      }
    }
    return null;
  },
  where({ row, cell }) {
    const { w, h } = rowsScale();
    return { x: LEFT + (cell + 0.5) * w, y: TOP + (row + 0.5) * h };
  },
  describe(point) {
    const i = readingIn(point);
    return {
      title: readingTime(i),
      value: inWords(state.rows[point.row].ppm[point.cell]),
      rows: [["Pass", `${point.row + 1} of ${state.rows.length}`], ...readingFacts(i)],
      note: `Taken ${sinceMiddle(point.cell)}.`,
      go: [{ text: "See where the planets were", run: () => showMoment(i) }, rawRowsLink(i)],
    };
  },
  step(point, key) {
    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const [down, right] = moves[key];
    let { row, cell } = point ?? { row: 0, cell: MIDDLE - 1 };
    const inside = () => state.rows[row] && cell >= 0 && cell < COLUMNS;
    do {
      row += down;
      cell += right;
    } while (inside() && !hasReading(row, cell));
    return inside() ? { row, cell } : point;
  },
  draw: drawRows,
};

// ---------- all passes averaged ----------
function averageScale() {
  const { clientWidth: width, clientHeight: height } = $("average");
  const low = -Math.max(800, deepestAverage() * 1.35);
  const high = 500;
  const plot = height - 22;
  return {
    width,
    height,
    plot,
    low,
    x: (cell) => LEFT + ((cell + 0.5) / COLUMNS) * (width - LEFT),
    y: (ppm) => 6 + ((high - clamp(ppm, low, high)) / (high - low)) * (plot - 12),
  };
}

function drawAverage() {
  const { ctx } = prepare("average");
  const scale = averageScale();
  const { width, plot, x, y } = scale;
  const visible = state.rows.slice(0, state.shown);
  ctx.fillStyle = INK.cell;
  ctx.fillRect(x((COLUMNS - DIP_SLOTS) / 2 - 0.5), 0, (DIP_SLOTS / COLUMNS) * (width - LEFT), plot);
  const left = jitterLeft(visible);
  drawGlow(ctx, INK.reading, (reach) => {
    ctx.rect(LEFT, y(reach * left), width - LEFT, y(-reach * left) - y(reach * left));
  });
  for (const ppm of [0, scale.low < -1500 ? -2000 : -500]) {
    level(ctx, levelText(ppm), LEFT, width, y(ppm));
  }
  drawAverageLine(ctx, scale, averageRows(visible));
  drawHours(ctx, width, scale.height);
  $("average-note").textContent = aboutAverage(visible);
}

function drawAverageLine(ctx, { x, y }, values) {
  const chosen = pointIn("average")?.cell;
  const points = values
    .map((ppm, cell) => ({ cell, x: x(cell), y: y(ppm) }))
    .filter(({ cell }) => Number.isFinite(values[cell]));
  ctx.strokeStyle = INK.dip;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const point of points) ctx.lineTo(point.x, point.y);
  ctx.stroke();
  for (const point of points) dot(ctx, point.x, point.y, point.cell === chosen ? 6 : 3, INK.dip);
  if (chosen !== undefined) ring(ctx, x(chosen), y(values[chosen]), 9, INK.text);
}

function aboutAverage(visible) {
  const all = visible.length === state.rows.length;
  const score = all ? state.best.strength : scoreRows(visible);
  const passes = `${visible.length} ${visible.length === 1 ? "pass" : "passes"}`;
  return `The boxed 3 hours set the score: ${score.toFixed(1)} after ${passes}. The blue glow is the jitter that should be left. Click a point for its readings.`;
}

const averageChart = {
  find(x) {
    const cell = Math.floor(((x - LEFT) / ($("average").clientWidth - LEFT)) * COLUMNS);
    return valuesIn(state.rows, cell).length ? { cell } : null;
  },
  where({ cell }) {
    const { x, y } = averageScale();
    return { x: x(cell), y: y(averageRows(state.rows)[cell]) };
  },
  describe({ cell }) {
    const values = valuesIn(state.rows, cell);
    const passes = state.rows.filter((row) => Number.isFinite(row.ppm[cell]));
    return {
      title: sinceMiddle(cell),
      value: `${inWords(averageRows(state.rows)[cell])}, on average`,
      rows: [
        ["Readings averaged", `${values.length}, one per pass`],
        [
          "Jitter that should be left",
          `\u00b1${percent(data.noise / Math.sqrt(values.length), 4)}`,
        ],
        ["Dimmest", signed(Math.min(...values))],
        ["Brightest", signed(Math.max(...values))],
      ],
      list: passes.map((row) => [dateText(row.time[cell], SHORT_DATE), signed(row.ppm[cell])]),
    };
  },
  step(point, key) {
    const forward = key === "ArrowRight" || key === "ArrowUp";
    return { cell: clamp((point?.cell ?? MIDDLE - 1) + (forward ? 1 : -1), 0, COLUMNS - 1) };
  },
  draw: drawAverage,
};

export function startEvidence() {
  makeClickable("rows", rowsChart);
  makeClickable("average", averageChart);
}
