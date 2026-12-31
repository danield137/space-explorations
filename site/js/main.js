// Starts every part of the page and keeps the pictures moving.
import { closeCard, startCard } from "./card.js";
import { clock, moveClock, startClock } from "./clock.js";
import { allReadings, data } from "./data.js";
import { $ } from "./dom.js";
import { clamp } from "./draw.js";
import { drawEvidence } from "./evidence.js";
import { drawGuessSystem, showPasses, startFinder } from "./finder.js";
import { guesses, state } from "./guess.js";
import { startPlanetCards } from "./planet-cards.js";
import { startQueries } from "./queries.js";
import { drawRaw, startRawData } from "./raw.js";
import { startScanning } from "./scan.js";
import { drawSky, showOpening, startScene } from "./scene.js";
import { drawScores } from "./scores.js";
import { showMoment, startTimeline } from "./timeline.js";
import { drawWarmth, startWarmth } from "./warmth.js";
import { whole } from "./words.js";

const inView = new Set();
const watcher = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (isIntersecting) inView.add(target.id);
    else inView.delete(target.id);
  }
  clock.stale = true;
});

let last = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const seconds = clamp((now - last) / 1000, 0, 0.05);
  const changed = clock.playing || clock.stale;
  last = now;
  if (clock.playing) moveClock(seconds);
  if (changed && inView.has("top")) showOpening();
  if (state.passes) showPasses(now);
  else if (changed && !state.running && inView.has("guess-system")) drawGuessSystem(clock.t);
  clock.stale = false;
}

function redraw() {
  closeCard();
  drawSky();
  drawEvidence();
  drawScores();
  drawWarmth();
  drawRaw();
  clock.stale = true;
}

$("loading").remove();
$("guess-count").textContent = whole(guesses.length);
$("raw-total").textContent = whole(data.rows);
$("raw-used").textContent = whole(data.used);
$("raw-dots").textContent = whole(allReadings.time.length);
startCard();
startClock();
startScene();
startTimeline();
startFinder();
startPlanetCards();
startScanning();
startWarmth();
startRawData({ showDot: showMoment });
startQueries();
window.addEventListener("resize", redraw);
for (const id of ["top", "guess-system"]) watcher.observe($(id));
requestAnimationFrame(tick);
