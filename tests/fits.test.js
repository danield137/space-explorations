import assert from "node:assert/strict";
import { test } from "node:test";
import { exactText, hexOf, openFits, rowsTogether } from "../site/js/fits.js";

// A tiny file laid out the way NASA's are: text about the star, then a table, then a map of pixels.
const COLUMNS = [
  ["TIME", "D", "setFloat64", 8],
  ["PDCSAP_FLUX", "E", "setFloat32", 4],
  ["QUALITY", "J", "setInt32", 4],
];
const HALF_HOUR = 1 / 48;
const ROWS = [
  [100, 6600.5, 0],
  [100 + HALF_HOUR / 3, 6601.5, 0],
  [100 + HALF_HOUR / 2, 9999, 4096], // NASA flagged it for glare
  [NaN, NaN, 0], // empty
  [100 + HALF_HOUR * 1.1, 6602.5, 0], // the next half hour
  [100 + HALF_HOUR * 1.2, 6603.5, 0], // we skip it, see leftOut below
];

const text = (facts) =>
  [...Object.entries(facts).map(([name, value]) => `${name.padEnd(8)}= ${value}`), "END"]
    .map((line) => line.padEnd(80))
    .join("");

function block(content) {
  const bytes = new Uint8Array(Math.ceil(content.length / 2880) * 2880);
  bytes.set(typeof content === "string" ? new TextEncoder().encode(content) : content);
  return bytes;
}

function tableBytes() {
  const view = new DataView(new ArrayBuffer(ROWS.length * 16));
  ROWS.forEach((row, r) => {
    let at = r * 16;
    COLUMNS.forEach(([, , write, size], c) => {
      view[write](at, row[c]);
      at += size;
    });
  });
  return new Uint8Array(view.buffer);
}

function makeFile() {
  const columns = COLUMNS.flatMap(([name, type], i) => [
    [`TTYPE${i + 1}`, `'${name}'`],
    [`TFORM${i + 1}`, `'${type}       '   / column format`],
  ]);
  const table = { BITPIX: 8, NAXIS: 2, NAXIS1: 16, NAXIS2: ROWS.length, TFIELDS: COLUMNS.length };
  const pixels = new DataView(new ArrayBuffer(16));
  [33, 37, 43, 33].forEach((value, i) => pixels.setInt32(i * 4, value));
  const parts = [
    text({ NAXIS: 0, TEFF: "       3494.0 / [K] Effective temperature" }),
    text({ ...table, ...Object.fromEntries(columns) }),
    tableBytes(),
    text({ BITPIX: 32, NAXIS: 2, NAXIS1: 2, NAXIS2: 2 }),
    new Uint8Array(pixels.buffer),
  ];
  return new Uint8Array(parts.flatMap((part) => [...block(part)])).buffer;
}

const open = () => openFits({ leftOut: [[5, 5, 2]] }, makeFile(), 100 * 48);

test("reads the text and the numbers", () => {
  const { parts, table } = open();
  assert.equal(parts.length, 3);
  assert.equal(parts[0].facts.TEFF, 3494);
  assert.deepEqual(
    table.columns.map(({ name }) => name),
    ["TIME", "PDCSAP_FLUX", "QUALITY"],
  );
  const values = ROWS.map((_, row) => table.columns.map((column) => table.value(row, column)));
  assert.deepEqual(values, ROWS);
});

test("says why each row was or wasn't used", () => {
  const file = open();
  const reasons = ROWS.map((_, row) => file.reasons(row).map(({ short }) => short));
  assert.deepEqual(reasons, [[], [], ["glare"], ["empty"], [], ["spike"]]);
});

test("groups the rows that were averaged into the same dot", () => {
  const file = open();
  assert.deepEqual(rowsTogether(file, 1), [0, 1]);
  assert.deepEqual(rowsTogether(file, 4), [4]);
  assert.deepEqual(rowsTogether(file, 2), []);
});

test("shows stored numbers exactly", () => {
  const { buffer, table } = open();
  const [, flux] = table.columns;
  assert.equal(hexOf(buffer, table.at(0, flux), flux.bytes), "45 CE 44 00");
  assert.equal(exactText(Math.fround(6639.652), "E"), "6639.652");
  assert.equal(exactText(Math.fround(0.1), "E"), "0.1");
  assert.equal(exactText(1565.786206244781, "D"), "1565.786206244781");
});
