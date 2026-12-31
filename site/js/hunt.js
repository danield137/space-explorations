// The hunt: which planets you've found, and what the page may give away.
import { PLANETS } from "./planets.js";

export const hunt = {
  finds: [], // in the order you found them: { planet, score }
  hints: false, // whether to point out the dips you can see by eye
  showAll: false,
  known: [], // the planets the page may show: the ones you found, or all of them
  since: new Map(), // when each of those appeared, so it can make an entrance
};

const watchers = [];
export const onHuntChange = (run) => watchers.push(run);

function change(update) {
  Object.assign(hunt, update);
  const before = hunt.since;
  hunt.known = PLANETS.filter((planet) => hunt.showAll || findOf(planet));
  hunt.since = new Map(hunt.known.map((p) => [p, before.get(p) ?? performance.now()]));
  for (const run of watchers) run();
}

export const findOf = (planet) => hunt.finds.find((find) => find.planet === planet);
export const allFound = () => hunt.finds.length === PLANETS.length;
export const allKnown = () => hunt.known.length === PLANETS.length;

export const addFind = (find) => change({ finds: [...hunt.finds, find] });
export const giveHints = (hints) => change({ hints });
export const showEverything = (showAll) => change({ showAll });
export const forgetEverything = () => change({ finds: [], hints: false, showAll: false });
