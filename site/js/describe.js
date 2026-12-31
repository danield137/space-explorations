// What the card says about a reading or a planet.
import { allReadings, data, middleOf } from "./data.js";
import { allKnown, hunt } from "./hunt.js";
import { howOften } from "./jitter.js";
import { dimming, isPassing, nextPass } from "./planets.js";
import { warmth } from "./warmth.js";
import { SHORT_DATE, dateText, hoursText, inWords, percent, readingTime } from "./words.js";

export function readingFacts(i) {
  const counted = allReadings.counted[i];
  const normal = counted / (1 + allReadings.ppm[i] / 1e6);
  const inFront = planetsPassing(i).map(({ letter }) => `planet ${letter}`);
  const nothing = allKnown() ? "no known planet" : "nothing you know of";
  return [
    ["TESS counted", `${counted.toFixed(1)} electrons/s`],
    ["Normal level then", `${normal.toFixed(1)} electrons/s`],
    ["Averaged from", `${allReadings.n[i]} two-minute readings`],
    ["Expected jitter", `\u00b1${percent(allReadings.expected[i])}`],
    ["In front of the star", inFront.join(" and ") || nothing],
  ];
}

const planetsPassing = (i) => hunt.known.filter((planet) => isPassing(planet, middleOf(i)));

export const describeReading = (i) => ({
  title: readingTime(i),
  value: inWords(allReadings.ppm[i]),
  rows: readingFacts(i),
  note: aboutJitter(i),
});

// Why one dot can sit on the wrong side of the line: the jitter is as big as the smaller dips.
function aboutJitter(i) {
  const off = allReadings.ppm[i] + dimming(hunt.known, middleOf(i));
  const usual =
    "TESS turns light into electrons and counts them, and that count jitters. " +
    `This dot is ${percent(off)} ${off < 0 ? "below" : "above"} the line. ` +
    `Jitter alone puts ${howOften(off)} at least that far off.`;
  const [planet] = planetsPassing(i);
  if (!planet) return usual;
  const outcome =
    planet.dip > 3 * data.noise
      ? "so it stands out anyway."
      : "so one dot can't show it. The average of many passes can.";
  return `${usual} Planet ${planet.letter} dims the star by ${percent(planet.dip)}, ${outcome}`;
}

export const describePlanet = (planet, t) => ({
  title: "Planet",
  value: planet.name,
  rows: [
    ["Goes around every", `${planet.orbit.toFixed(2)} days`],
    ["Crosses the star in", hoursText(planet.hours)],
    ["Width", `${planet.earths.toFixed(1)} times Earth`],
    ["Estimated temperature", `about ${warmth(planet)}`],
    ["Dims the star by", percent(planet.dip)],
    ["Next in front", dateText(nextPass(planet, t), SHORT_DATE)],
  ],
});
