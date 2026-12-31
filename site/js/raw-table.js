// The rows of the file. Only the ones on screen exist: two spacers, above and below, stand in for the rest.
import { $, make } from "./dom.js";
import { clamp } from "./draw.js";
import { exactText } from "./fits.js";
import { whole } from "./words.js";

const ROW_HEIGHT = 24;
const EXTRA = 2; // "Row" and "Used?" come before the file's own columns
let lines = [];

export const rowsInView = () => $("raw-rows").scrollTop / ROW_HEIGHT;

function buildTable({ columns }) {
  const names = columns.map(({ name }) => name);
  const widths = names.map((name) => Math.max(name === "TIME" ? 12 : 13, name.length) + 3);
  const cells = (tag, texts) => texts.map((text) => make(tag, "", text));
  $("raw-head").replaceChildren(...cells("th", ["Row", "Used?", ...names]));
  $("raw-widths").replaceChildren(
    ...[9, 15, ...widths].map((letters) => {
      const column = make("col");
      column.style.width = `${letters}ch`;
      return column;
    }),
  );
  const count = Math.ceil($("raw-rows").clientHeight / ROW_HEIGHT) + 4;
  lines = Array.from({ length: count }, () => {
    const line = make("tr");
    line.append(...cells("td", ["", "", ...names]));
    return line;
  });
  $("raw-body").replaceChildren(...lines);
}

function setSpacers(above, below) {
  $("raw-above").style.height = `${above * ROW_HEIGHT}px`;
  $("raw-below").style.height = `${below * ROW_HEIGHT}px`;
}

export function scrollToRow({ table }, row) {
  if (!lines.length) buildTable(table);
  setSpacers(0, table.rows); // the table needs its full height before it can scroll
  $("raw-rows").scrollTop = row * ROW_HEIGHT;
}

export function drawTable({ file, row, column, together }) {
  const { rows } = file.table;
  const first = clamp(Math.floor(rowsInView()) - 2, 0, rows - lines.length);
  setSpacers(first, rows - first - lines.length);
  lines.forEach((line, i) => fillLine(line, file, first + i, together));
  document.querySelector("#raw-body .picked")?.classList.remove("picked");
  lines[row - first]?.cells[column + EXTRA].classList.add("picked");
}

function fillLine(line, { table, reasons }, row, together) {
  const [why] = reasons(row);
  line.dataset.row = row;
  line.setAttribute("aria-rowindex", row + 2);
  line.className = together.includes(row) ? "together" : why ? "left-out" : "";
  line.cells[0].textContent = whole(row + 1);
  line.cells[1].textContent = why?.short ?? "used";
  table.columns.forEach((column, i) => {
    line.cells[i + EXTRA].textContent = shortText(table.value(row, column), column);
  });
}

// Long numbers are cut to the digits the file itself suggests. Clicking one shows all of it.
function shortText(value, { name, type }) {
  if (type !== "D" || !Number.isFinite(value)) return exactText(value, type);
  return value.toFixed(name === "TIME" ? 7 : 5);
}

export function bringIntoView({ row, column }) {
  const box = $("raw-rows");
  const top = row * ROW_HEIGHT;
  const room = box.clientHeight - $("raw-head").offsetHeight;
  box.scrollTop = clamp(box.scrollTop, top + ROW_HEIGHT - room, top);
  scrollSideways(box, column + EXTRA);
}

function scrollSideways(box, wanted) {
  const heads = [...$("raw-head").cells];
  const free = heads.filter((head) => getComputedStyle(head).left === "auto");
  const cell = heads[wanted];
  if (!free.includes(cell)) return; // pinned columns are always in view
  const pinned = heads.slice(0, -free.length).reduce((sum, head) => sum + head.offsetWidth, 0);
  const least = cell.offsetLeft + cell.offsetWidth - box.clientWidth;
  const most = cell.offsetLeft - pinned;
  const wholeColumn = () =>
    free.map((head) => head.offsetLeft - pinned).find((edge) => edge >= least);
  if (box.scrollLeft < least) box.scrollLeft = wholeColumn();
  else if (box.scrollLeft > most) box.scrollLeft = most;
}

const KEYS = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  PageUp: [-15, 0],
  PageDown: [15, 0],
  Home: [-Infinity, 0],
  End: [Infinity, 0],
};

// Calls back with how far to move, or with the row and column that was clicked. Headers have no row.
export function startTable({ onScroll, onMove, onPick }) {
  const box = $("raw-rows");
  box.addEventListener("scroll", onScroll);
  box.addEventListener("keydown", (e) => {
    if (!KEYS[e.key]) return;
    e.preventDefault();
    onMove(...KEYS[e.key]);
  });
  box.addEventListener("click", (e) => {
    const cell = e.target.closest("#raw-head th, #raw-body td");
    if (!cell) return;
    const column = cell.cellIndex - EXTRA;
    const { row } = cell.parentElement.dataset;
    onPick(row && Number(row), column >= 0 ? column : undefined);
  });
}
