// One whole column of the file at a glance.
import { data } from "./data.js";
import { $ } from "./dom.js";
import { INK, clamp, label, level, prepare } from "./draw.js";
import { DAY_AND_MONTH, dateText, whole } from "./words.js";

const LEFT = 58; // room for the labels
const NOT_USED = "rgba(169,184,207,.4)";

const toX = (row, rows, width) => LEFT + (row / rows) * (width - LEFT);

// Ignores the few wildest values, so one glitch can't flatten everything else.
function usualRange(values) {
  const sorted = values.filter(Number.isFinite).sort();
  if (!sorted.length) return null;
  const low = sorted[Math.floor(sorted.length * 0.005)];
  const high = sorted[Math.floor(sorted.length * 0.995)];
  const spare = (high - low) * 0.2 || 1;
  return { low: low - spare, high: high + spare };
}

export function drawColumn({ table, reasons, info }, column) {
  const { ctx, width, height } = prepare("raw-plot");
  const { rows, columns, value } = table;
  const values = Float64Array.from({ length: rows }, (_, row) => value(row, columns[column]));
  const range = usualRange(values);
  $("plot-title").textContent = `${columns[column].name} in all ${whole(rows)} rows`;
  if (!range) {
    const text = "NASA left this column empty for this star.";
    return label(ctx, text, width / 2, height / 2, { size: 15 });
  }
  const { low, high } = range;
  const y = (v) => 5 + ((high - clamp(v, low, high)) / (high - low)) * (height - 30);
  for (const share of [0.15, 0.85]) {
    const mark = Number((low + share * (high - low)).toPrecision(4));
    level(ctx, mark, LEFT, width, y(mark));
  }
  values.forEach((v, row) => {
    if (Number.isNaN(v)) return;
    ctx.fillStyle = reasons(row).length ? NOT_USED : INK.reading;
    ctx.fillRect(toX(row, rows, width), y(v) - 0.75, 1.5, 1.5);
  });
  drawDates(ctx, info, rows, width, height);
}

function drawDates(ctx, { begins, ends }, rows, width, height) {
  const from = begins - data.start;
  const length = ends - begins;
  const step = width < 560 ? 10 : 5;
  for (let day = Math.ceil(from / step) * step; day < from + length; day += step) {
    const x = toX(((day - from) / length) * rows, rows, width);
    const text = dateText(day, DAY_AND_MONTH);
    label(ctx, text, clamp(x, LEFT + 18, width - 22), height - 7, { size: 12 });
  }
}

// The white line shows where the rows in the table are.
export function markPlace({ table }, row) {
  $("raw-place").style.left = `${toX(row, table.rows, $("raw-plot").clientWidth)}px`;
}

// Calls back with how far along the file you clicked or dragged, from 0 to 1.
export function startPlot(onPick) {
  const canvas = $("raw-plot");
  for (const type of ["pointerdown", "pointermove"]) {
    canvas.addEventListener(type, (e) => {
      if (e.buttons) onPick((e.offsetX - LEFT) / (canvas.clientWidth - LEFT));
    });
  }
}
