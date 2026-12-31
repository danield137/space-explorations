// Gets NASA's original files, straight from their public archive.
import { data, startSlot } from "./data.js";
import { openFits } from "./fits.js";

const ARCHIVE = "https://stpubdata.s3.amazonaws.com/tess/public/tid";
const STAR = "0000/0001/5042/8135"; // TOI-700's number in NASA's catalogue is 150428135
const TOO_LONG_MS = 60000;

const opened = new Map();

export function addressOf({ sector, name }) {
  return `${ARCHIVE}/s${String(sector).padStart(4, "0")}/${STAR}/${name}`;
}

// NASA calls each stretch of about 27 days a sector, and stores one file for each.
export const fileFor = (sector) => data.files.find((file) => file.sector === sector);

export function openFile(info) {
  if (!opened.has(info.sector)) opened.set(info.sector, download(info));
  return opened.get(info.sector);
}

async function download(info) {
  const began = performance.now();
  try {
    const response = await fetch(addressOf(info), { signal: AbortSignal.timeout(TOO_LONG_MS) });
    if (!response.ok) throw new Error(`NASA's archive answered ${response.status}`);
    const file = openFits(info, await response.arrayBuffer(), startSlot);
    return { ...file, info, seconds: (performance.now() - began) / 1000 };
  } catch (error) {
    opened.delete(info.sector); // so it can be tried again
    throw error;
  }
}
