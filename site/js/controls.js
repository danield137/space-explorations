// The three things you control: how long a year is, when your planet passes, and how long it takes to cross the star.
// Everything else follows from them.
import { drawStartBars, drawYearBars, letterAt, startAt, yearAt } from "./bars.js";
import { closeCard } from "./card.js";
import { clock, holdClock, releaseClock } from "./clock.js";
import { SHOWN } from "./data.js";
import { $, onHold } from "./dom.js";
import { crossIn, goTo, linesUp, slideStart, slideYear, state } from "./guess.js";
import { showMission } from "./mission.js";
import { passNear } from "./planets.js";
import { SLOTS_PER_DAY } from "./search.js";
import { DAY_AND_MONTH, clockText, dateText, hoursText } from "./words.js";

let held = null; // the slider you're holding

export function showPlanet() {
  const [days, decimals] = state.aim.toFixed(2).split(".");
  $("year-days").textContent = days;
  [$("year-tenths").textContent, $("year-hundredths").textContent] = decimals;
  $("start-text").textContent = startText();
  $("crossing-text").textContent = hoursText(state.hours);
  $("score-text").textContent = `Score ${Math.max(0, state.score).toFixed(1)}`;
  $("score-text").classList.toggle("good", linesUp());
  $("sql-orbit").textContent = state.year.toFixed(6);
  $("sql-hours").textContent = state.hours;
  $("sql-more").textContent = 2 * state.hours - 1;
  showHandles();
  drawYearBars();
  drawStartBars();
  showMission();
  clock.stale = true;
}

const startText = () => `${dateText(state.start, DAY_AND_MONTH)}, ${clockText(state.start)}`;

function showHandles() {
  $("year").setAttribute("aria-valuetext", `${state.aim.toFixed(2)} days`);
  $("start").setAttribute("aria-valuetext", startText());
  if (held !== $("year")) $("year").value = state.aim;
  if (held !== $("start")) $("start").value = (state.start - SHOWN.from) * SLOTS_PER_DAY;
}

// ---------- changing something ----------
function change(run) {
  closeCard();
  holdClock();
  run();
  state.untouched = false;
  showPlanet();
}

export function letGo() {
  held = null;
  showHandles();
  if (clock.held) releaseClock();
}

function changeOnce(run) {
  change(run);
  letGo();
}

const stepBy = (days, hours) => changeOnce(() => goTo(state.aim + days, state.start + hours / 24));

export const resizeBox = (hours) => change(() => crossIn(hours));

// Your planet has to pass at this moment. If that's not on the timeline, take a pass that is.
export function passAt(day) {
  const { from, to } = SHOWN;
  const onTimeline = day >= from && day <= to;
  const start = onTimeline ? day : passNear({ orbit: state.year, middle: day }, (from + to) / 2);
  changeOnce(() => goTo(state.aim, start));
}

// ---------- the sliders ----------
// The arrow keys move a slider by its smallest step, and go exactly there, just like the arrows on the page.
function startSlider(slider, { smallest, go, slide }) {
  let last;
  slider.addEventListener("input", () => {
    const value = Number(slider.value);
    if (!held && value === last) return showHandles(); // Firefox repeats itself when you let go
    const isStep = !held && Math.abs(value - last) < 1.5 * smallest;
    change(() => (isStep ? go(value) : slide(value)));
    last = Number(slider.value);
  });
  slider.addEventListener("keydown", () => (last = Number(slider.value)));
  slider.addEventListener("pointerdown", () => (held = slider));
  for (const end of ["change", "pointerup", "pointercancel"]) slider.addEventListener(end, letGo);
}

export function startControls() {
  const toDay = (value) => SHOWN.from + value / SLOTS_PER_DAY;
  startSlider($("year"), {
    smallest: 0.01,
    go: (value) => goTo(value, state.start),
    slide: slideYear,
  });
  startSlider($("start"), {
    smallest: 1,
    go: (value) => goTo(state.aim, toDay(value)),
    slide: (value) => slideStart(toDay(value)),
  });
  for (const button of document.querySelectorAll("[data-days], [data-hours]")) {
    const { days = 0, hours = 0 } = button.dataset;
    onHold(button, () => stepBy(Number(days), Number(hours)));
  }
  for (const button of document.querySelectorAll("[data-wider]")) {
    onHold(button, () => changeOnce(() => crossIn(state.hours + Number(button.dataset.wider))));
  }
  $("year-bars").addEventListener("click", (e) => {
    const planet = letterAt(e.offsetX, e.offsetY);
    const pass = planet && passNear(planet, (SHOWN.from + SHOWN.to) / 2);
    changeOnce(() => (planet ? goTo(planet.orbit, pass) : slideYear(yearAt(e.offsetY))));
  });
  $("start-bars").addEventListener("click", (e) =>
    changeOnce(() => slideStart(startAt(e.offsetX))),
  );
}
