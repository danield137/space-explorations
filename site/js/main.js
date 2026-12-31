// Starts every part of the page and keeps the pictures moving.
import { closeCard, startCard } from "./card.js";
import { clock, moveClock, restartClock, showing } from "./clock.js";
import { letGo, passAt, resizeBox, showPlanet, startControls } from "./controls.js";
import { allReadings, data } from "./data.js";
import { $ } from "./dom.js";
import { clamp } from "./draw.js";
import { startGame, hideAgain, startOver } from "./game.js";
import { COARSE, goTo, goToBeginning, guesses, hideFinds, state } from "./guess.js";
import { fillBars } from "./hints.js";
import { onHuntChange } from "./hunt.js";
import { drawPile, startJitter } from "./jitter.js";
import { startMission } from "./mission.js";
import { isEntering } from "./orbits.js";
import { showPlanetCards, startPlanetCards } from "./planet-cards.js";
import { startQueries } from "./queries.js";
import { drawRaw, startRawData } from "./raw.js";
import { drawAverage, drawRows, startRows } from "./rows.js";
import { drawSky } from "./sky.js";
import { drawStage, startStage } from "./stage.js";
import { drawTimeline, showMoment, startTimeline } from "./timeline.js";
import { drawWarmth, startWarmth } from "./warmth.js";
import { whole } from "./words.js";

let inView = true;
const watcher = new IntersectionObserver((entries) => {
  inView = entries.at(-1).isIntersecting;
  clock.stale = true;
});

let last = 0;
let lastPass;
function tick(now) {
  requestAnimationFrame(tick);
  const seconds = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (clock.playing) moveClock(seconds);
  if (inView && (clock.playing || clock.stale || isEntering())) drawViews();
}

function drawViews() {
  const { pass } = showing();
  if (clock.stale || pass !== lastPass) drawTimeline(); // the only one that doesn't move
  drawRows();
  drawAverage();
  drawStage();
  clock.stale = false;
  lastPass = pass;
}

function redraw() {
  closeCard();
  drawSky();
  drawPile();
  drawWarmth();
  drawRaw();
  showPlanet();
}

// You found a planet, or changed how much the page gives away.
function showHunt() {
  closeCard();
  hideFinds();
  goTo(state.aim, state.start);
  showPlanet();
  showPlanetCards();
  drawWarmth();
  fillBars();
}

const ICONS = { Pause: "M7 5h4v14H7zM13 5h4v14h-4z", Play: "M8 5l12 7-12 7z" };
function showPlayButton() {
  const action = clock.playing ? "Pause" : "Play";
  $("play").setAttribute("aria-label", action);
  $("play").innerHTML =
    `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${ICONS[action]}"/></svg>`;
}

function startPlaying() {
  $("play").addEventListener("click", () => {
    clock.playing = !clock.playing;
    clock.stale = true;
    showPlayButton();
  });
  $("shadow").addEventListener("change", () => (clock.stale = true));
  showPlayButton();
  restartClock();
}

$("loading").remove();
$("guess-count").textContent = whole(Math.ceil(guesses.length / COARSE));
$("raw-total").textContent = whole(data.rows);
$("raw-used").textContent = whole(data.used);
$("raw-dots").textContent = whole(allReadings.time.length);
goToBeginning();
startCard();
startMission({ startOver, hideAgain });
startControls();
startGame();
startTimeline({ passAt });
startRows({ resizeBox, letGo });
startStage();
startPlaying();
startPlanetCards();
startJitter();
startWarmth();
startRawData({ showDot: showMoment });
startQueries();
onHuntChange(showHunt);
drawSky();
showPlanet();
window.addEventListener("resize", redraw);
watcher.observe($("top"));
requestAnimationFrame(tick);
