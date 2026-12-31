// The second view: the light on every pass of your planet, one row each, and all those rows averaged.
import { STRIP, drawBox, isOnHandle, startBox } from "./box.js";
import { addChart, closeCard, makeClickable, pick, picked, pointIn } from "./card.js";
import { clock, showing } from "./clock.js";
import { data, indexAt } from "./data.js";
import { readingFacts } from "./describe.js";
import { $ } from "./dom.js";
import { INK, clamp, dot, label, level, line, prepare, ring } from "./draw.js";
import { COLUMNS, PLANET_SCORE, rowOf, state } from "./guess.js";
import { drawBand } from "./jitter.js";
import { rawRowsLink } from "./raw.js";
import { showMoment } from "./timeline.js";
import {
  SHORT_DATE,
  dateText,
  inWords,
  levelText,
  percent,
  readingTime,
  signed,
  toDate,
} from "./words.js";

const LEFT = 54; // room for the labels
const RIGHT = 4;
const TOP = 22;
const MIDDLE = COLUMNS / 2;

const xOf = (width, hours) => LEFT + ((hours + 12) / 24) * (width - LEFT - RIGHT);
const deepest = () => -Math.min(0, ...state.average.map(({ ppm }) => ppm).filter(Number.isFinite));

// ---------- one row for each pass ----------
function rowsScale() {
  const { clientWidth: width, clientHeight: height } = $("rows");
  return {
    width,
    height,
    w: (width - LEFT - RIGHT) / COLUMNS,
    h: (height - TOP) / Math.max(1, state.rows.length),
  };
}

export function drawRows() {
  const { ctx, width, height } = prepare("rows");
  const scale = rowsScale();
  ctx.imageSmoothingEnabled = scale.h < 1; // with this many rows, mix the ones that share a pixel
  ctx.drawImage(pictureOf(state.rows), LEFT, TOP, width - LEFT - RIGHT, height - TOP);
  label(ctx, "in front of the star", xOf(width, 0), 10, { ink: INK.guess, size: 12, weight: 650 });
  ctx.globalAlpha = 0.6;
  for (const hours of [-state.hours / 2, state.hours / 2]) {
    line(ctx, xOf(width, hours), TOP, xOf(width, hours), height, INK.guess);
  }
  ctx.globalAlpha = 1;
  for (const { year, r } of yearsOf(state.rows, scale.h)) {
    label(ctx, year, LEFT - 8, TOP + r * scale.h + 6, { align: "right", size: 12 });
  }
  drawNow(ctx, scale);
  const chosen = pointIn("rows");
  if (chosen) outlineCell(ctx, scale, chosen);
}

// One pixel for each cell, drawn once for every year you try. The page only has to stretch it.
let picture = { rows: null, canvas: null };
function pictureOf(rows) {
  if (picture.rows === rows) return picture.canvas;
  const canvas = new OffscreenCanvas(COLUMNS, Math.max(1, rows.length));
  const image = new ImageData(COLUMNS, canvas.height);
  const darkest = Math.max(2.5 * data.noise, deepest());
  rows.forEach(({ ppm }, r) =>
    ppm.forEach((value, cell) => {
      if (Number.isNaN(value)) return;
      image.data.set(cellColour(clamp(-value / darkest, 0, 1)), 4 * (r * COLUMNS + cell));
    }),
  );
  canvas.getContext("2d").putImageData(image, 0, 0);
  picture = { rows, canvas };
  return canvas;
}

// From the colour of an empty cell to orange.
const CELL = [29, 42, 69];
const DARK = [255, 157, 60];
const cellColour = (share) => [...CELL.map((from, i) => from + share * (DARK[i] - from)), 255];

// The first row of every calendar year, as long as there's room for its label.
let labels = { rows: null };
function yearsOf(rows, h) {
  if (labels.rows === rows && labels.h === h) return labels.years;
  const years = [];
  for (const [r, { pass }] of rows.entries()) {
    const year = toDate(pass).getUTCFullYear();
    const before = years.at(-1);
    if (year !== before?.year && !((r - before?.r) * h < 15)) years.push({ year, r });
  }
  labels = { rows, h, years };
  return years;
}

// Follows your planet: the row of the pass you're watching, and how far it has come.
function drawNow(ctx, { width, height, h }) {
  if (clock.held) return;
  const { pass, hours } = showing();
  const row = pass === undefined ? -1 : state.rows.indexOf(rowOf(pass));
  const top = row < 0 ? TOP : TOP + row * h;
  const tall = row < 0 ? height - TOP : Math.max(h, 4);
  if (row >= 0) {
    ctx.strokeStyle = INK.text;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(LEFT - 1, top - 1, width - LEFT - RIGHT + 2, tall + 2);
  }
  if (Math.abs(hours) > 12 || (pass !== undefined && row < 0)) return;
  ctx.fillStyle = INK.text;
  ctx.fillRect(xOf(width, hours) - 1, top, 2, tall);
}

function outlineCell(ctx, { w, h }, { row, cell }) {
  const y = TOP + row * h;
  const tall = Math.max(h, 5);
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
        if (hasReading(row, cell)) return { row, cell };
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
      go: [{ text: "Show it on the timeline", run: () => showMoment(i) }, rawRowsLink(i)],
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
  draw() {
    clock.stale = true;
  },
};

// ---------- all rows averaged ----------
function averageScale() {
  const { clientWidth: width, clientHeight: height } = $("average");
  const low = -Math.max(800, deepest() * 1.25);
  const high = 400;
  const plot = height - 22;
  return {
    ...{ width, height, plot, low },
    x: (cell) => xOf(width, (cell + 0.5) / 2 - 12),
    y: (ppm) => STRIP + ((high - clamp(ppm, low, high)) / (high - low)) * (plot - STRIP - 4),
  };
}

// Averaging many passes shrinks the jitter: four times as many readings, half the jitter.
const jitterLeft = () => {
  const readings = state.average.reduce((sum, { n }) => sum + n, 0) / COLUMNS;
  return data.noise / Math.sqrt(Math.max(1, readings));
};

export function drawAverage() {
  const { ctx, width, height } = prepare("average");
  const { plot, low, x, y } = averageScale();
  drawBox(ctx, plot);
  drawBand(ctx, INK.reading, { left: LEFT, right: width - RIGHT, y }, jitterLeft());
  for (const ppm of [0, low < -1500 ? -2000 : -500]) {
    level(ctx, levelText(ppm), LEFT, width - RIGHT, y(ppm));
  }
  drawAverageLine(ctx, { x, y });
  for (const hours of width > 320 ? [-8, -4, 0, 4, 8] : [-8, 0, 8]) {
    const text = hours ? `${hours < 0 ? "\u2212" : "+"}${Math.abs(hours)} h` : "middle";
    label(ctx, text, xOf(width, hours), height - 9, { size: 12 });
  }
  const { pass, hours } = showing();
  if (clock.held || pass !== undefined || Math.abs(hours) > 12) return;
  line(ctx, xOf(width, hours), STRIP, xOf(width, hours), plot, INK.text, [], 2);
}

function drawAverageLine(ctx, { x, y }) {
  const chosen = pointIn("average")?.cell;
  const points = state.average
    .map(({ ppm }, cell) => ({ cell, ppm, x: x(cell), y: y(ppm) }))
    .filter(({ ppm }) => Number.isFinite(ppm));
  ctx.strokeStyle = INK.dip;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const point of points) ctx.lineTo(point.x, point.y);
  ctx.stroke();
  for (const point of points) dot(ctx, point.x, point.y, point.cell === chosen ? 5 : 2.2, INK.dip);
  if (chosen !== undefined) ring(ctx, x(chosen), y(state.average[chosen].ppm), 8, INK.text);
}

const averageChart = {
  find(x, y) {
    if (isOnHandle(x, y)) return null;
    const width = $("average").clientWidth;
    const cell = Math.floor(((x - LEFT) / (width - LEFT - RIGHT)) * COLUMNS);
    return state.average[cell]?.n ? { cell } : null;
  },
  where({ cell }) {
    const { x, y } = averageScale();
    return { x: x(cell), y: y(state.average[cell].ppm) };
  },
  describe({ cell }) {
    const { ppm, n } = state.average[cell];
    const passes = state.rows.filter((row) => Number.isFinite(row.ppm[cell]));
    const values = passes.map((row) => row.ppm[cell]);
    return {
      title: sinceMiddle(cell),
      value: `${inWords(ppm)}, on average`,
      rows: [
        ["Readings averaged", `${n}, one per pass`],
        ["Jitter that should be left", `\u00b1${percent(data.noise / Math.sqrt(n), 4)}`],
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
  draw() {
    clock.stale = true;
  },
};

// ---------- the score ----------
function describeScore() {
  const { average, n } = state.dip;
  const left = percent(data.noise / Math.sqrt(n), 4);
  return {
    title: "How the score works",
    value:
      average < 0
        ? `${percent(average)} \u00f7 ${left} = ${state.score.toFixed(1)}`
        : "No dip, so 0",
    rows: [
      ["The light in the box", average < 0 ? `${percent(average)} dimmer` : "not dimmer"],
      ["Readings in it", `${n}`],
      ["Jitter of one reading", percent(data.noise)],
      ["Jitter left after averaging", left],
    ],
    note: `The score is how many times bigger the dip is than the jitter that's left, so it's highest when the box fits the dip. Noise alone stays below 8.3 for this star, so ${PLANET_SCORE} or more means something real is dimming it.`,
  };
}

function toggleScore() {
  if (picked.chart === "score") closeCard();
  else pick("score", { score: true }, true);
}

export function startRows({ resizeBox, letGo }) {
  addChart("score", {
    where: () => ({ x: $("score").clientWidth / 2, y: 0, above: true }),
    describe: describeScore,
    draw() {},
  });
  $("score").addEventListener("click", toggleScore);
  makeClickable("rows", rowsChart);
  makeClickable("average", averageChart);
  startBox("average", { toX: (hours) => xOf($("average").clientWidth, hours), resizeBox, letGo });
}
