// The third view: your planet circling the star, and right below, what that looks like from Earth.
import { makeClickable, nearest } from "./card.js";
import { clock, showing } from "./clock.js";
import { describePlanet } from "./describe.js";
import { INK, clamp, label, prepare } from "./draw.js";
import { state, yourPlanet } from "./guess.js";
import { hunt } from "./hunt.js";
import { drawLens } from "./lens.js";
import { drawGuess, drawOrbits, drawPlanet } from "./orbits.js";
import { PLANETS, STAR } from "./planets.js";

const FARTHEST = 0.19; // how far out the map goes, with 1 = Earth to Sun. It zooms out for longer years
let drawn = []; // where the planets are, so they can be clicked

export function drawStage() {
  const { ctx, width, height } = prepare("stage");
  const now = showing();
  const r = Math.min(width / 2 - 8, height * 0.24, 190);
  const map = { x: width / 2, y: r + 6, scale: r / Math.max(FARTHEST, yourPlanet().distance) };
  const lens = { x: width / 2, r: Math.min(width / 2 - 4, (height - 2 * r - 62) / 2, 150) };
  lens.y = height - 46 - lens.r;
  drawBeam(ctx, map, lens);
  drawOrbits(ctx, map, hunt.known, state.planet ? null : yourPlanet());
  nameStar(ctx, map);
  drawn = hunt.known.map((planet) => {
    // The others jump when time goes back to the first pass, so they fade out just before and in right after.
    const fade = planet === state.planet ? 1 : clamp(now.toEdge / 0.1, 0, 1);
    return drawPlanet(ctx, map, planet, now.day, fade);
  });
  if (!state.planet) drawGuess(ctx, map, yourPlanet(), now.day);
  drawLens(ctx, lens, now);
}

// The light that reaches Earth.
function drawBeam(ctx, { x, y }, lens) {
  const glow = ctx.createLinearGradient(0, y, 0, lens.y - lens.r);
  glow.addColorStop(0, "rgba(255,190,130,.5)");
  glow.addColorStop(1, "rgba(255,190,130,.12)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 5, y, 10, lens.y - lens.r - y);
}

function nameStar(ctx, { x, y }) {
  label(ctx, STAR.name, x, y - 40, { ink: INK.text, size: 14, weight: 650, halo: true });
  label(ctx, `(${STAR.lightYears} light-years)`, x, y - 24, { size: 12, halo: true });
}

export function startStage() {
  makeClickable("stage", {
    find(x, y) {
      const near = nearest(drawn, x, y, 20);
      return near ? { planet: near.planet.letter } : null;
    },
    where: ({ planet }) => drawn.find((spot) => spot.planet.letter === planet) ?? { x: 0, y: 0 },
    describe: ({ planet }) =>
      describePlanet(
        PLANETS.find(({ letter }) => letter === planet),
        showing().day,
      ),
    draw() {
      clock.stale = true;
    },
  });
}
