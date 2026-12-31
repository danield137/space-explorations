// The parts of one of NASA's files that aren't rows: the text, and the map of camera pixels.
import { $, make } from "./dom.js";
import { sizeText, whole } from "./words.js";

const PARTS = ["star", "columns", "rows", "pixels"];

export function showParts({ buffer, parts, table }, column) {
  const [star, light, pixels] = parts;
  showSizes(buffer.byteLength, {
    star: star.end,
    columns: light.data - light.start,
    rows: light.end - light.data,
    pixels: pixels.end - pixels.start,
  });
  $("row-count").textContent = whole(table.rows);
  $("column-count").textContent = table.columns.length;
  $("raw-heat").textContent = whole(star.facts.TEFF);
  showText("star-text", star.lines, /^(OBJECT|DATE-OBS|TEFF|RADIUS) /);
  showText("columns-text", light.lines, new RegExp(`^T(TYPE|FORM|UNIT|DISP)${column + 1} `));
  showText("pixels-text", pixels.lines, /^NAXIS/);
  showPixels(buffer, pixels);
}

// The bar below the tabs shows how much of the file each part takes up.
function showSizes(total, sizes) {
  for (const part of PARTS) {
    $(`size-${part}`).textContent = sizeText(sizes[part]);
    $(`scale-${part}`).style.flexGrow = sizes[part];
  }
  $("rows-share").textContent = Math.round((sizes.rows / total) * 100);
}

export function markPart(chosen) {
  for (const part of PARTS) $(`scale-${part}`).classList.toggle("on", part === chosen);
}

function showText(id, lines, highlight) {
  const shown = lines.flatMap((line) => [highlight.test(line) ? make("b", "", line) : line, "\n"]);
  $(id).replaceChildren(...shown);
  $(id).scrollTop = 0;
}

// Each number packs several yes/no answers about one pixel: 2 = part of the star, 4 = part of the sky.
function showPixels(buffer, { data, facts }) {
  const { NAXIS1: across, NAXIS2: down } = facts;
  const view = new DataView(buffer, data);
  const counts = { star: 0, sky: 0, other: 0 };
  const cells = Array.from({ length: across * down }, (_, i) => {
    const value = view.getInt32(i * 4);
    const use = value & 2 ? "star" : value & 4 ? "sky" : "other";
    counts[use]++;
    return make("span", use, value);
  });
  $("pixel-grid").style.setProperty("--across", across);
  $("pixel-grid").replaceChildren(...cells);
  $("pixel-size").textContent = `${across} by ${down}`;
  for (const [use, count] of Object.entries(counts)) $(`pixels-${use}`).textContent = count;
}
