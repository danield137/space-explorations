// What is already known about the star and its planets, and where the planets are at any moment.
// The search never uses this. It's only for checking your finds, and for the pictures and labels.
import { data } from "./data.js";

// From the NASA Exoplanet Archive. width: 1 = the Sun.
export const STAR = { name: "TOI-700", lightYears: 101.5, kelvin: 3459, width: 0.4104 };

// From the NASA Exoplanet Archive (Pass et al. 2026), except "dip", which is measured from our readings.
//   orbit     days to go around once
//   passed    a time it was in the middle of the star, in NASA's TESS days
//   hours     how long it takes to cross the star
//   ramp      hours it needs to slide fully onto the star
//   distance  from its star, 1 = Earth to Sun
//   ratio     planet width / star width
//   height    where it crosses: 0 = the star's middle, 1 = its edge
//   dip       how much it dims the star, in parts per million
//   year      when it was discovered
//   earths    its width, 1 = Earth
// prettier-ignore
const ARCHIVE = [
  { letter: "b", orbit: 9.97722, passed: 1880.0994, hours: 2.13, ramp: 0.12, distance: 0.0678, ratio: 0.0215, height: 0.23, dip: 487, year: 2020, earths: 0.963 },
  { letter: "c", orbit: 16.0511039, passed: 1821.6219, hours: 1.399, ramp: 0.35, distance: 0.0931, ratio: 0.0566, height: 0.8992, dip: 2590, year: 2020, earths: 2.535 },
  { letter: "d", orbit: 37.423457, passed: 3763.01612, hours: 3.3029, ramp: 0.12, distance: 0.1642, ratio: 0.02559, height: 0.255, dip: 721, year: 2020, earths: 1.145 },
  { letter: "e", orbit: 27.810124, passed: 3772.46343, hours: 3.0593, ramp: 0.12, distance: 0.1336, ratio: 0.02053, height: 0.134, dip: 442, year: 2023, earths: 0.919 },
];
export const PLANETS = ARCHIVE.map((planet) => ({
  ...planet,
  name: `${STAR.name} ${planet.letter}`,
  middle: planet.passed - data.start,
}));

// Kepler's third law: how far out a planet must be to take this long to go around.
export const distanceFor = (orbit) => PLANETS[2].distance * (orbit / PLANETS[2].orbit) ** (2 / 3);

export function hoursFromPass(planet, t) {
  const trips = (t - planet.middle) / planet.orbit;
  return (trips - Math.round(trips)) * planet.orbit * 24;
}

// The pass closest to a given time.
export const passNear = (planet, t) => t - hoursFromPass(planet, t) / 24;

export const isPassing = (planet, t) => Math.abs(hoursFromPass(planet, t)) < planet.hours / 2;

// How much light these planets block at a given time, in parts per million.
export function dimming(planets, t) {
  return planets.reduce((sum, planet) => {
    const inside = planet.hours / 2 - Math.abs(hoursFromPass(planet, t));
    return inside <= 0 ? sum : sum + planet.dip * Math.min(1, inside / planet.ramp);
  }, 0);
}

export function passesBetween(planet, from, to) {
  const times = [];
  let trip = Math.ceil((from - planet.middle) / planet.orbit);
  for (; planet.middle + trip * planet.orbit < to; trip++) {
    times.push(planet.middle + trip * planet.orbit);
  }
  return times;
}

export const nextPass = (planet, t) => passesBetween(planet, t, t + planet.orbit + 0.01)[0];

// The planet that takes this long to go around, if there is one.
export const planetAt = (orbit) => PLANETS.find((p) => Math.abs(orbit / p.orbit - 1) < 1e-3);
