// Turns numbers into the words shown on the page.
import { HALF_HOUR, allReadings, data } from "./data.js";

const LONG_DATE = { day: "numeric", month: "long", year: "numeric" };
export const SHORT_DATE = { day: "numeric", month: "short", year: "numeric" };
export const DAY_AND_MONTH = { day: "numeric", month: "short" };

// NASA counts TESS time from Julian date 2,457,000. Computers count from 1970, which is 2,440,587.5.
export const toDate = (day) => new Date((2457000 + data.start + day - 2440587.5) * 864e5);

export const dateText = (day, style = LONG_DATE) =>
  toDate(day).toLocaleDateString("en-GB", { ...style, timeZone: "UTC" });

// Nudged forward a moment, so rounding can't turn 07:00 into 06:59.
export const clockText = (day) =>
  toDate(day + 1e-6).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });

export function readingTime(i) {
  const start = allReadings.time[i];
  return `${dateText(start)}, ${clockText(start)} to ${clockText(start + HALF_HOUR)}`;
}

export const hoursText = (hours, zero = "middle") =>
  hours ? `${Math.abs(hours)} h ${hours < 0 ? "before" : "after"}` : zero;

// Brightness is stored in parts per million, compared with normal.
export const percent = (ppm, digits = 3) => `${(Math.abs(ppm) / 1e4).toFixed(digits)}%`;
export const signed = (ppm) => `${ppm < 0 ? "\u2212" : "+"}${percent(ppm)}`;
export const levelText = (ppm) =>
  ppm ? `${ppm < 0 ? "\u2212" : "+"}${percent(ppm, ppm % 1000 ? 2 : 1)}` : "normal";

export function inWords(ppm) {
  if (Math.abs(ppm) < 5) return "Normal brightness";
  return `${percent(ppm)} ${ppm < 0 ? "dimmer" : "brighter"} than normal`;
}

export const whole = (number) => number.toLocaleString("en-US");
export const degrees = (celsius) => `${celsius < 0 ? "\u2212" : ""}${Math.abs(celsius)} \u00b0C`;

export function sizeText(bytes) {
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${(bytes / 1e3).toFixed(bytes < 1e4 ? 1 : 0)} KB`;
}
