// The real readings, made from NASA's files by pipeline/prepare.py.
// Each reading is a half-hour average. Days count from the start of the first one.
import data from "../data/readings.json" with { type: "json" };
import { SLOTS_PER_DAY, makeReadings } from "./search.js";

const decode = (text, Type) =>
  new Type(Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0)).buffer);

export { data };
export const HALF_HOUR = 1 / SLOTS_PER_DAY;
export const startSlot = Math.round(data.start * SLOTS_PER_DAY);

const time = Float64Array.from(decode(data.slot, Int32Array), (slot) => slot / SLOTS_PER_DAY);
export const allReadings = {
  ...makeReadings(time, Float64Array.from(decode(data.ppm, Int16Array))),
  counted: decode(data.counted, Float32Array),
  expected: decode(data.expected, Uint16Array),
  n: decode(data.n, Uint8Array),
  sector: decode(data.sector, Uint8Array),
};
export const span = time.at(-1);
export const middleOf = (i) => time[i] + HALF_HOUR / 2;

// Position of the first reading at or after a given day.
export function indexAt(day) {
  let low = 0;
  let high = time.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (time[middle] < day) low = middle + 1;
    else high = middle;
  }
  return low;
}
