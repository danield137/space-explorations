// The raw data: one of NASA's files, read straight from their archive and shown the way it's stored.
import { addressOf, fileFor, openFile } from "./archive.js";
import { closeCard } from "./card.js";
import { allReadings, data, middleOf } from "./data.js";
import { $, make, makeTabs } from "./dom.js";
import { clamp } from "./draw.js";
import { rowsTogether } from "./fits.js";
import { PLANETS, isPassing } from "./planets.js";
import { readingOf, showDetails } from "./raw-details.js";
import { markPart, showParts } from "./raw-parts.js";
import { drawColumn, markPlace, startPlot } from "./raw-plot.js";
import { bringIntoView, drawTable, rowsInView, scrollToRow, startTable } from "./raw-table.js";
import { SLOTS_PER_DAY } from "./search.js";
import { SHORT_DATE, dateText, sizeText, toDate, whole } from "./words.js";

const BRIGHTNESS = 7; // the column the whole page is built from
const FIRST_SECTOR = 9; // the opening timeline shows this one

// "together" lists the rows averaged into the same dot as the picked row. "plotted" says what the plot shows now.
const raw = { file: null, wanted: null, row: 0, column: BRIGHTNESS, together: [], plotted: "" };
let showPart;

// ---------- choosing a file ----------
async function showFile(info, reading) {
  const wanted = (raw.wanted = { info, reading });
  $("raw-file").value = info.sector;
  $("raw-original").href = addressOf(info);
  $("raw-file-name").textContent = info.name;
  $("raw-read").textContent = `Reading ${sizeText(info.bytes)} from NASA's archive\u2026`;
  $("raw-trouble").hidden = true;
  $("raw-parts").setAttribute("aria-busy", true);
  try {
    const file = await openFile(info);
    if (raw.wanted === wanted) showContents(file, reading);
  } catch (error) {
    console.error(error);
    if (raw.wanted === wanted) showTrouble();
  }
}

function showTrouble() {
  $("raw-read").textContent = "";
  $("raw-trouble").hidden = false;
}

function showContents(file, reading) {
  const { seconds, buffer, firstRow } = file;
  const size = whole(buffer.byteLength);
  raw.file = file;
  $("raw-read").textContent = `${size} bytes, read from NASA's archive in ${seconds.toFixed(1)} s`;
  $("raw-parts").setAttribute("aria-busy", false);
  $("raw-parts").hidden = false;
  showParts(file, BRIGHTNESS);
  const row = firstRow.get(Math.round(allReadings.time[reading] * SLOTS_PER_DAY));
  scrollToRow(file, row - 1);
  pickValue(row, BRIGHTNESS);
}

// The darkest reading of a crossing by planet c, which has the deepest dips. Nearly every file has one.
function exampleIn(sector) {
  const inFile = [...allReadings.sector.keys()].filter((i) => allReadings.sector[i] === sector);
  const crossing = inFile.filter((i) => isPassing(PLANETS[1], middleOf(i)));
  return crossing.sort((a, b) => allReadings.ppm[a] - allReadings.ppm[b])[0] ?? inFile[0];
}

const showSector = (sector) => showFile(fileFor(sector), exampleIn(sector));

function listFiles() {
  const yearOf = ({ begins }) => toDate(begins - data.start).getUTCFullYear();
  const day = (time) => dateText(time - data.start, SHORT_DATE);
  for (const [year, files] of Map.groupBy(data.files, yearOf)) {
    const group = make("optgroup");
    group.label = year;
    group.append(...files.map((f) => new Option(`${day(f.begins)} to ${day(f.ends)}`, f.sector)));
    $("raw-file").append(group);
  }
}

// ---------- links from the rest of the page ----------
export const rawRowsLink = (reading) => ({
  text: "See the raw rows",
  run() {
    closeCard();
    showPart("rows");
    $("raw-tool").scrollIntoView();
    showFile(fileFor(allReadings.sector[reading]), reading);
  },
});

// ---------- the rows ----------
export function drawRaw() {
  if (!raw.file || $("panel-rows").hidden) return;
  const plotted = `${raw.file.info.sector} ${raw.column} ${$("raw-plot").clientWidth}`;
  if (raw.plotted !== plotted) drawColumn(raw.file, raw.column);
  raw.plotted = plotted;
  drawRows();
}

function drawRows() {
  drawTable(raw);
  markPlace(raw.file, rowsInView() + 8);
}

function pickValue(row = raw.row, column = raw.column) {
  const { rows, columns } = raw.file.table;
  raw.row = clamp(row, 0, rows - 1);
  raw.column = clamp(column, 0, columns.length - 1);
  raw.together = rowsTogether(raw.file, raw.row);
  bringIntoView(raw);
  drawRaw();
  showDetails(raw);
}

function onPartShown(part) {
  markPart(part);
  if (part !== "rows" || !raw.file) return;
  scrollToRow(raw.file, raw.row - 1);
  drawRaw();
}

export function startRawData({ showDot }) {
  listFiles();
  showPart = makeTabs(["star", "columns", "rows", "pixels"], onPartShown);
  $("raw-file").addEventListener("change", (e) => showSector(Number(e.target.value)));
  $("raw-again").addEventListener("click", () => showFile(raw.wanted.info, raw.wanted.reading));
  $("outcome-dot").addEventListener("click", () => showDot(readingOf(raw.file, raw.row)));
  $("raw-bytes").addEventListener("click", (e) => {
    const block = e.target.closest("button");
    if (block) pickValue(raw.row, Number(block.dataset.column));
  });
  startTable({
    onScroll: () => raw.file && drawRows(),
    onMove: (down, right) => pickValue(raw.row + down, raw.column + right),
    onPick: pickValue,
  });
  startPlot((share) => pickValue(Math.round(share * raw.file.table.rows)));
  openWhenNear();
}

// The file is 2 MB, so it's only fetched once you're about to see it.
function openWhenNear() {
  const watcher = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      if (!raw.wanted) showSector(FIRST_SECTOR);
    },
    { rootMargin: "600px" },
  );
  watcher.observe($("raw"));
}
