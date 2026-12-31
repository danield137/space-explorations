// One card for each planet, filled in once the scan finds it.
import { $, factList, make } from "./dom.js";
import { INK } from "./draw.js";
import { state } from "./guess.js";
import { PLANETS } from "./planets.js";
import { warmth } from "./warmth.js";

const EARTH = 16; // how big Earth is drawn
let revealed = false;

const findOf = (planet) => state.found.find((f) => f.planet === planet);
export const allFound = () => PLANETS.every(findOf);

export function showPlanetCards() {
  const outward = [...PLANETS].sort((a, b) => a.distance - b.distance);
  $("planet-cards").replaceChildren(
    ...outward.map((planet) => (revealed || findOf(planet) ? knownCard(planet) : unknownCard())),
  );
  $("reveal").hidden = revealed || allFound();
  $("planets-note").textContent = noteText();
}

function noteText() {
  if (allFound()) return "You found all four. Here they are, from the inside out.";
  if (revealed) return "All four, from the inside out.";
  return `${state.found.length || "None"} found so far. Each one you find above is filled in here, from the inside out.`;
}

function unknownCard() {
  const card = make("article", "planet-card unknown");
  card.innerHTML = `<svg viewBox="0 0 200 112" aria-hidden="true">
      <circle cx="100" cy="56" r="30" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 6"/>
      <text x="100" y="64" text-anchor="middle" font-size="24" fill="currentColor">?</text>
    </svg>
    <h3>Not found yet</h3>
    <p>Scan the orbits to find it.</p>`;
  return card;
}

function knownCard(planet) {
  const { name, letter, orbit, earths, year } = planet;
  const caption = `y="106" text-anchor="middle" font-size="12" fill="${INK.soft}"`;
  const card = make("article", "planet-card");
  card.innerHTML = `<svg viewBox="0 0 200 112" role="img" aria-label="${name} next to Earth, to scale">
      <circle cx="44" cy="52" r="${EARTH}" fill="#5b7fb8"/>
      <text x="44" ${caption}>Earth</text>
      <circle cx="134" cy="52" r="${EARTH * earths}" fill="${INK[letter]}"/>
      <text x="134" ${caption}>planet ${letter}</text>
    </svg>`;
  const facts = factList([
    ["One orbit", `${orbit.toFixed(2)} days`],
    ["Width", `${earths.toFixed(1)} \u00d7 Earth`],
    ["Temperature", `\u2248 ${warmth(planet)}`],
    ["Discovered", year],
    ["Your score", findOf(planet)?.score.toFixed(1) ?? "not yet"],
  ]);
  card.append(make("h3", "", name), facts);
  return card;
}

export function startPlanetCards() {
  $("reveal").addEventListener("click", () => {
    revealed = true;
    showPlanetCards();
  });
  showPlanetCards();
}
