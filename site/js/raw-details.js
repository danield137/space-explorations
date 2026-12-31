// What the picked value means, what became of its row, and the row's actual bytes.
import { allReadings, data, indexAt } from "./data.js";
import { $, make } from "./dom.js";
import { exactText, flagsIn, hexOf } from "./fits.js";
import { SLOTS_PER_DAY } from "./search.js";
import { inWords, readingTime, toDate, whole } from "./words.js";

const UNITS = {
  "e-/s": "electrons per second",
  "BJD - 2457000, days": "days",
  d: "days",
  pixel: "pixels",
  pixels: "pixels",
};
const ABOUT = {
  TIME: "When the row was taken, counted in days from noon on 8 December 2014.",
  TIMECORR:
    "The shift already added to TIME, because light reaches TESS a little early or late as it circles the Sun with Earth.",
  CADENCENO: "A running number. It goes up by one every two minutes.",
  SAP_FLUX: "The star's brightness as first measured: its camera pixels added together.",
  SAP_BKG: "The glow of the sky itself. It has already been taken out of SAP_FLUX.",
  PDCSAP_FLUX:
    "The star's brightness, after NASA removed the telescope's own drifts. This whole page is built from this column.",
  PDCSAP_FLUX_ERR: "The jitter NASA expects in PDCSAP_FLUX.",
  QUALITY: "0 means nothing went wrong. Any other number says what did.",
  PSF_CENTR1: "Where the star is in the camera, going by its shape.",
  PSF_CENTR2: "Where the star is in the camera, going by its shape.",
  MOM_CENTR1: "Which camera column the star's light is centred on.",
  MOM_CENTR2: "Which camera row the star's light is centred on.",
  POS_CORR1: "How far the star moved sideways in the camera.",
  POS_CORR2: "How far the star moved up or down in the camera.",
};

export function showDetails(picked) {
  showValue(picked);
  showOutcome(picked);
  showBytes(picked);
}

function showValue({ file: { table }, row, column }) {
  const field = table.columns[column];
  const value = table.value(row, field);
  const text = `${exactText(value, field.type)} ${UNITS[field.unit] ?? ""}`;
  $("value-name").textContent = `${field.name}, row ${whole(row + 1)}`;
  $("value-text").textContent = Number.isNaN(value) ? "NaN, so nothing was stored" : text;
  $("value-about").textContent =
    `${aboutColumn(field.name)} ${moreAbout(field.name, value)}`.trim();
}

const aboutColumn = (name) => ABOUT[name] ?? `How far off ${name.replace("_ERR", "")} could be.`;

function moreAbout(name, value) {
  if (name === "TIME" && Number.isFinite(value)) {
    const style = { dateStyle: "long", timeStyle: "medium", timeZone: "UTC" };
    return `This row is from ${toDate(value - data.start).toLocaleString("en-GB", style)}.`;
  }
  if (name !== "QUALITY" || !value) return "";
  return `${value} means: ${flagsIn(value)
    .map(({ long }) => long)
    .join(" ")}`;
}

// Good rows became part of a dot. The others say why they didn't.
function showOutcome({ file, row, together }) {
  $("outcome-dot").hidden = !together.length;
  if (!together.length) {
    const reasons = file.reasons(row).map(({ long }) => long);
    $("outcome-title").textContent = `What became of row ${whole(row + 1)}`;
    $("outcome-text").textContent = "Not used";
    $("outcome-about").textContent = [...new Set(reasons)].join(" ");
    return;
  }
  const i = readingOf(file, row);
  const ppm = allReadings.ppm[i];
  const average = together.reduce((sum, r) => sum + file.brightness(r), 0) / together.length;
  const normal = average / (1 + ppm / 1e6);
  $("outcome-title").textContent = `The ${together.length} amber rows became one dot`;
  $("outcome-text").textContent = inWords(ppm);
  $("outcome-about").textContent =
    `Their average PDCSAP_FLUX is ${average.toFixed(1)}. ` +
    `Normal around then was ${normal.toFixed(1)}. The dot is at ${readingTime(i)}.`;
}

export const readingOf = (file, row) => indexAt(file.slot(row) / SLOTS_PER_DAY - 1e-6);

function showBytes({ file: { table, buffer }, row, column }) {
  const start = whole(table.at(row, table.columns[0]));
  $("bytes-title").textContent =
    `Row ${whole(row + 1)} as it sits in the file: ${table.rowBytes} bytes, starting at byte ${start}`;
  const blocks = table.columns.map((field, i) => {
    const block = make("button", i === column ? "picked" : "");
    const bytes = hexOf(buffer, table.at(row, field), field.bytes);
    block.dataset.column = i;
    block.tabIndex = -1; // the arrow keys in the table already reach every value
    block.append(make("span", "", field.name), make("code", "", bytes));
    return block;
  });
  $("raw-bytes").replaceChildren(...blocks);
}
