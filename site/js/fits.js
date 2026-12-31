// Reads NASA's files. A FITS file is a chain of parts: lines of plain text, then the numbers they describe.
// Text lines are always 80 characters, and everything is padded to blocks of 2,880 bytes.
import { SLOTS_PER_DAY } from "./search.js";

const LINE = 80;
const BLOCK = 2880;
const NUMBER = {
  D: { bytes: 8, read: "getFloat64" },
  E: { bytes: 4, read: "getFloat32" },
  J: { bytes: 4, read: "getInt32" },
};

const wholeBlocks = (bytes) => Math.ceil(bytes / BLOCK) * BLOCK;

export function readParts(buffer) {
  const parts = [];
  for (let at = 0; at < buffer.byteLength; at = parts.at(-1).end) parts.push(readPart(buffer, at));
  return parts;
}

function readPart(buffer, start) {
  const ascii = new TextDecoder("latin1");
  const lines = [];
  do {
    lines.push(ascii.decode(new Uint8Array(buffer, start + lines.length * LINE, LINE)));
  } while (lines.at(-1).trimEnd() !== "END");
  const facts = Object.fromEntries(
    lines
      .filter((line) => line[8] === "=")
      .map((line) => [line.slice(0, 8).trimEnd(), factIn(line)]),
  );
  const data = start + wholeBlocks(lines.length * LINE);
  return { start, lines, facts, data, end: data + wholeBlocks(dataBytes(facts)) };
}

function factIn(line) {
  const text = line.slice(10);
  const quoted = text.match(/^'([^']*)'/);
  return quoted ? quoted[1].trimEnd() : Number(text.split("/")[0]);
}

function dataBytes(facts) {
  if (!facts.NAXIS) return 0;
  const sizes = Array.from({ length: facts.NAXIS }, (_, i) => facts[`NAXIS${i + 1}`]);
  return sizes.reduce((a, b) => a * b, Math.abs(facts.BITPIX) / 8);
}

export function readTable(buffer, { data, facts }) {
  const view = new DataView(buffer);
  const columns = [];
  let offset = 0;
  for (let i = 1; i <= facts.TFIELDS; i++) {
    const type = facts[`TFORM${i}`];
    const { bytes } = NUMBER[type];
    columns.push({ name: facts[`TTYPE${i}`], unit: facts[`TUNIT${i}`] ?? "", type, bytes, offset });
    offset += bytes;
  }
  const at = (row, column) => data + row * facts.NAXIS1 + column.offset;
  const value = (row, column) => view[NUMBER[column.type].read](at(row, column));
  return { columns, rows: facts.NAXIS2, rowBytes: facts.NAXIS1, at, value };
}

export const hexOf = (buffer, at, bytes) =>
  Array.from(new Uint8Array(buffer, at, bytes), (byte) => byte.toString(16).padStart(2, "0"))
    .join(" ")
    .toUpperCase();

// The shortest text that still gives back exactly the stored number.
export function exactText(value, type) {
  if (type !== "E" || !Number.isFinite(value)) return String(value);
  let digits = 6;
  while (Math.fround(value.toPrecision(digits)) !== value) digits++;
  return String(Number(value.toPrecision(digits)));
}

// NASA's own warning flags. Each one is a bit in the QUALITY column.
const FLAGS = {
  1: { short: "small turn", long: "TESS was nudging itself back on target." },
  2: { short: "safe mode", long: "TESS had switched itself to safe mode." },
  4: { short: "loose aim", long: "TESS wasn't holding its aim as steadily as usual." },
  8: { short: "facing Earth", long: "TESS had turned to face Earth to send its data home." },
  16: { short: "flash", long: "A sudden flash of stray light lit up the camera." },
  32: { short: "thrusters", long: "TESS was firing its thrusters, which shakes the picture." },
  128: { short: "ruled out", long: "NASA's team marked this as unusable." },
  512: { short: "odd jump", long: "NASA's software marked this as a sudden odd value." },
  4096: { short: "glare", long: "There was too much stray light, usually from Earth or the Moon." },
  8192: { short: "ruled out", long: "NASA's software marked this as no good for finding planets." },
  16384: {
    short: "bad setup",
    long: "NASA couldn't calibrate the camera properly for this moment.",
  },
  32768: {
    short: "not fixable",
    long: "NASA couldn't remove the telescope's own drifts for this moment.",
  },
};
const EMPTY = { short: "empty", long: "The brightness wasn't filled in." };

// Good rows we skipped ourselves. The numbers match pipeline/prepare.py.
const SKIPPED = {
  1: {
    short: "near a gap",
    long: "It's within 6 hours of a gap in the readings, where the light tends to drift.",
  },
  2: { short: "spike", long: "It jumps up suddenly, probably a flare or a glitch." },
  3: { short: "too few", long: "Its half hour has fewer than 8 good rows, so we skipped it." },
  4: {
    short: "short run",
    long: "It sits in a run of less than a day and a half, too short to tell what's normal.",
  },
};

export const flagsIn = (quality) =>
  Object.keys(FLAGS)
    .filter((bit) => quality & bit)
    .map((bit) => FLAGS[bit]);

// Opens a file and works out which rows became dots. "leftOut" lists the good rows we skipped.
export function openFits({ leftOut }, buffer, startSlot) {
  const parts = readParts(buffer);
  const table = readTable(buffer, parts[1]);
  const [time, brightness, quality] = ["TIME", "PDCSAP_FLUX", "QUALITY"].map((name) => {
    const column = table.columns.find((c) => c.name === name);
    return (row) => table.value(row, column);
  });
  const skipped = new Uint8Array(table.rows);
  for (const [first, last, why] of leftOut) skipped.fill(why, first, last + 1);

  // Why a row didn't become part of a dot. Empty if it did.
  function reasons(row) {
    const flags = flagsIn(quality(row));
    if (flags.length) return flags;
    if (Number.isNaN(brightness(row)) || Number.isNaN(time(row))) return [EMPTY];
    return skipped[row] ? [SKIPPED[skipped[row]]] : [];
  }

  const slot = (row) => Math.floor(time(row) * SLOTS_PER_DAY) - startSlot;
  const firstRow = new Map();
  for (let row = 0; row < table.rows; row++) {
    if (!reasons(row).length && !firstRow.has(slot(row))) firstRow.set(slot(row), row);
  }
  return { buffer, parts, table, brightness, reasons, slot, firstRow };
}

// The rows averaged into the same half-hour reading. They sit next to each other in the file.
export function rowsTogether(file, row) {
  if (file.reasons(row).length) return [];
  const slot = file.slot(row);
  const rows = [];
  for (let r = file.firstRow.get(slot); r < file.table.rows && !(file.slot(r) > slot); r++) {
    if (!file.reasons(r).length) rows.push(r);
  }
  return rows;
}
