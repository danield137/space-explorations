// The box around your passes, as wide as your planet takes to cross the star. Drag its sides until it fits the dip.
import { $ } from "./dom.js";
import { INK, clamp, dot, line } from "./draw.js";
import { state } from "./guess.js";
import { CROSSINGS } from "./search.js";

export const STRIP = 22; // room for the handles, above the light
const HANDLE = 8;
const REACH = 22; // how close to a handle you have to press

let toX; // where an hour before or after the pass is drawn
let grab = null; // the side you're dragging, and how far off it you took hold

const sideX = (side) => toX((side * state.hours) / 2); // -1 is the left side, 1 the right one
const handleX = (side) => sideX(side) + side * (HANDLE + 4); // next to the box, so they never touch

export function drawBox(ctx, bottom) {
  const y = STRIP / 2;
  ctx.fillStyle = INK.cell;
  ctx.fillRect(sideX(-1), y, sideX(1) - sideX(-1), bottom - y);
  line(ctx, handleX(-1), y, handleX(1), y, INK.guess, [], 2);
  for (const side of [-1, 1]) {
    line(ctx, sideX(side), y, sideX(side), bottom, INK.guess, [], 1.5);
    dot(ctx, handleX(side), y, HANDLE, INK.handle);
    dot(ctx, handleX(side), y, HANDLE - 2, "#1a1002");
    dot(ctx, handleX(side), y, HANDLE - 4, INK.handle);
  }
}

function sideAt(x, y) {
  const side = x < toX(0) ? -1 : 1;
  return y < STRIP + 6 && Math.abs(x - handleX(side)) < REACH ? side : 0;
}

export const isOnHandle = (x, y) => Boolean(grab || sideAt(x, y));

// Both sides move together, because your planet passes in the middle.
function hoursAt(x) {
  const half = (grab.side * (x - grab.off - toX(0))) / (toX(1) - toX(0));
  return clamp(Math.round(2 * half), CROSSINGS[0], CROSSINGS.at(-1));
}

export function startBox(id, { resizeBox, letGo, ...options }) {
  toX = options.toX;
  const canvas = $(id);
  canvas.addEventListener("pointerdown", (e) => {
    const side = sideAt(e.offsetX, e.offsetY);
    if (!side || e.button) return;
    canvas.setPointerCapture(e.pointerId);
    grab = { side, off: e.offsetX - sideX(side) };
  });
  canvas.addEventListener("pointermove", (e) => {
    if (grab && hoursAt(e.offsetX) !== state.hours) resizeBox(hoursAt(e.offsetX));
    canvas.style.cursor = isOnHandle(e.offsetX, e.offsetY) ? "ew-resize" : "";
  });
  for (const end of ["pointerup", "pointercancel"]) {
    canvas.addEventListener(end, () => {
      if (!grab) return;
      letGo();
      setTimeout(() => (grab = null)); // after the click that follows, so that doesn't open a card
    });
  }
}
