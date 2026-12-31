// Reads NASA's original files with the site's own code, and checks every dot against the raw rows behind it.
// Usage: node pipeline/check.js originals
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { allReadings, data, startSlot } from "../site/js/data.js";
import { openFits, rowsTogether } from "../site/js/fits.js";
import { SLOTS_PER_DAY } from "../site/js/search.js";

const folder = process.argv[2];
const files = new Map(
  data.files.map((info) => {
    const { buffer } = new Uint8Array(readFileSync(join(folder, info.name)));
    return [info.sector, openFits(info, buffer, startSlot)];
  }),
);

function isWrong(i) {
  const file = files.get(allReadings.sector[i]);
  const row = file.firstRow.get(Math.round(allReadings.time[i] * SLOTS_PER_DAY));
  if (row === undefined) return true;
  const rows = rowsTogether(file, row);
  const average = rows.reduce((sum, r) => sum + file.brightness(r), 0) / rows.length;
  return rows.length !== allReadings.n[i] || Math.abs(average - allReadings.counted[i]) > 0.001;
}

const dots = [...allReadings.time.keys()];
const wrong = dots.filter(isWrong);
console.log(`${dots.length} dots checked against ${files.size} files: ${wrong.length} wrong`);
if (wrong.length) process.exitCode = 1;
