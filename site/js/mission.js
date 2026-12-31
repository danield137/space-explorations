// What just happened and what to try next, how many planets you've found, and the buttons that help.
import { mysteries } from "./dips.js";
import { $, make } from "./dom.js";
import { INK } from "./draw.js";
import { echoAt } from "./echoes.js";
import { linesUp, state, yourPlanet } from "./guess.js";
import { allFound, allKnown, giveHints, hunt, showEverything } from "./hunt.js";
import { PLANETS, hoursFromPass } from "./planets.js";
import { dateText } from "./words.js";

const COUNT = ["No", "One", "Two", "Three", "Four"];

export function showMission() {
  const [news, text] = message();
  $("headline").textContent = headline();
  $("mission-text").replaceChildren(make("strong", "", news), ` ${text}`);
  $("lock").textContent = state.near ? `Planet ${state.near.letter}` : lockText();
  $("lock").disabled = Boolean(state.near) || state.wrong;
  $("again").hidden = !allFound() && !hunt.showAll;
  $("again").textContent = allFound() ? "Start over" : "Hide them again";
  $("show-all").hidden = hunt.showAll || allFound();
  $("hints").checked = hunt.hints;
  $("hints").parentElement.hidden = allKnown();
  $("nav-count").textContent = `${hunt.finds.length} of ${PLANETS.length}`;
  showTally($("nav-tally"));
}

const lockText = () => (state.wrong ? "No planet" : "Lock in");

function headline() {
  const hiding = PLANETS.length - hunt.finds.length;
  if (!hiding) return "You found all four planets";
  if (hunt.showAll) return "These are the four planets";
  const still = hunt.finds.length ? "still " : "";
  return `${COUNT[hiding]} ${hiding > 1 ? "planets are" : "planet is"} ${still}hiding in this star's light`;
}

// ---------- the message: what happened, and what to do ----------
const yearText = () => `every ${state.aim.toFixed(2)} days`;

function message() {
  if (state.planet) return aboutPlanet(state.planet);
  if (state.near) {
    return [
      `Close to planet ${state.near.letter}, but not quite.`,
      "Watch the orange line tilt or shift.",
    ];
  }
  if (state.wrong) return ["No planet there.", whyNot()];
  if (hunt.showAll && !allFound()) {
    return ["Here they all are.", "Click a letter next to the slider to see that planet pass."];
  }
  if (linesUp()) return ["Something lines up here!", "If you think it's a planet, lock it in."];
  if (state.comesBack) {
    return [
      `Something comes back ${yearText()}!`,
      "Now move your planet to a green bar below the timeline.",
    ];
  }
  if (state.untouched && !hunt.finds.length) {
    return [
      `Something dimmed this star on ${dateText(state.start, { day: "numeric", month: "long" })}.`,
      "If it was a planet, it comes back every year. Slide to find out how long that is.",
    ];
  }
  return [`Nothing ${hunt.finds.length ? "new " : ""}comes back ${yearText()}.`, whatToTry()];
}

function whatToTry() {
  if (hunt.hints) return "Slide to one of the green bars, or try another crossing time.";
  if (!mysteries().length)
    return "What's left is faint, so try other years, and other crossing times.";
  const onDip = mysteries().some(({ time }) => Math.abs(hoursFromPass(yourPlanet(), time)) < 6);
  if (onDip) return "Slide the year until the other lines hit dips too.";
  return "There's still a dip on the timeline that nothing explains. Move your planet there.";
}

function aboutPlanet(planet) {
  const { letter, orbit } = planet;
  if (hunt.finds.at(-1)?.planet !== planet || (hunt.showAll && !allFound())) {
    return [`This is planet ${letter}.`, `Its year is ${orbit.toFixed(2)} days long.`];
  }
  const news = `You found planet ${letter}! Its year is ${orbit.toFixed(2)} days long.`;
  const left = PLANETS.length - hunt.finds.length;
  if (!left) {
    return [
      news,
      `That took you ${state.attempts} guesses. Astronomers found the first three in 2020, and planet e only in 2023.`,
    ];
  }
  const next = mysteries().length
    ? "Move your planet to the next dip on the timeline."
    : `${left > 1 ? "They're" : "It's"} faint, so slide the year until something lines up.`;
  return [news, `${COUNT[left]} more to go. ${next}`];
}

function whyNot() {
  if (!linesUp()) {
    if (state.comesBack) return `Something does come back ${yearText()}, but not at this moment.`;
    return `Nothing ${hunt.finds.length ? "new " : ""}comes back ${yearText()}.`;
  }
  const found = hunt.finds.map(({ planet }) => planet);
  const echo = echoAt(state.year, found);
  if (!echo) return "Only some of its passes have a dip.";
  const { everyNth, times } = echo;
  const why =
    everyNth > 1 ? `Only 1 in ${everyNth} passes has a dip` : "The star also dims in between";
  return `${why}, so the real year is ${times} as long.`;
}

// ---------- the counter and the buttons ----------
function showTally(tally) {
  if (tally.children.length && tally.dataset.finds === String(hunt.finds.length)) return;
  tally.dataset.finds = hunt.finds.length;
  const slots = PLANETS.map((_, i) => {
    const letter = hunt.finds[i]?.planet.letter;
    const slot = make("i", letter ? "found" : "", letter ?? "?");
    if (letter) slot.style.background = INK[letter];
    return slot;
  });
  tally.replaceChildren(...slots);
  tally.setAttribute("aria-label", `${hunt.finds.length} of ${PLANETS.length} planets found`);
}

export function startMission({ startOver, hideAgain }) {
  $("again").addEventListener("click", () => (allFound() ? startOver() : hideAgain()));
  $("show-all").addEventListener("click", () => showEverything(true));
  $("hints").addEventListener("change", (e) => giveHints(e.target.checked));
}
