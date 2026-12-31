// One card shows the values behind anything you point at. Moving over a point previews it, clicking keeps it open.
// Each chart says which point is under the mouse, where that point is, and what to show for it.
import { $, factList, make } from "./dom.js";
import { clamp } from "./draw.js";

const GAP = 18; // between a point and its card
const EDGE = 12; // between the card and the side of the screen
const HEADER = 72; // the card stays below the page header

const charts = {};
export const picked = { chart: null, point: null, kept: false };
export const pointIn = (id) => (picked.chart === id ? picked.point : null);

// A clicked reading lights up in both the close-up and the timeline.
export const chosenReading = () => pointIn("stage")?.reading ?? pointIn("timeline")?.reading;

export function addChart(id, chart) {
  charts[id] = chart;
}

export function makeClickable(id, chart) {
  const canvas = $(id);
  const pointAt = (e) => {
    const box = canvas.getBoundingClientRect();
    return chart.find(e.clientX - box.left, e.clientY - box.top);
  };
  addChart(id, chart);
  canvas.addEventListener("pointermove", (e) => {
    if (!picked.kept && e.pointerType !== "touch") pick(id, pointAt(e), false);
  });
  canvas.addEventListener("pointerleave", () => {
    if (!picked.kept && picked.chart === id) closeCard();
  });
  canvas.addEventListener("click", (e) => {
    const point = pointAt(e);
    if (chart.onClick) chart.onClick(point, e);
    else pick(id, point, true);
  });
  canvas.addEventListener("keydown", (e) => {
    if (!e.key.startsWith("Arrow") || !chart.step) return;
    e.preventDefault();
    pick(id, chart.step(pointIn(id), e.key), true);
  });
}

const samePoint = (a, b) => a && b && Object.keys(a).every((key) => a[key] === b[key]);

export function pick(id, point, keep) {
  if (!point) return closeCard();
  if (picked.chart === id && picked.kept === keep && samePoint(picked.point, point)) return;
  const before = picked.chart;
  Object.assign(picked, { chart: id, point, kept: keep });
  if (keep) charts[id].onKeep?.(point);
  if (before && before !== id) charts[before].draw();
  charts[id].draw();
  const box = $(id).getBoundingClientRect();
  const { x, y, above } = charts[id].where(point);
  showCard(charts[id].describe(point), { x: box.left + x, y: box.top + y, above }, keep);
}

export function closeCard() {
  const { chart } = picked;
  if (!chart) return;
  Object.assign(picked, { chart: null, point: null, kept: false });
  $("card").hidden = true;
  charts[chart].draw();
}

// The nearest of some drawn points, if one is close enough.
export function nearest(spots, x, y, reach) {
  const near = spots
    .map((spot) => ({ spot, distance: Math.hypot(spot.x - x, spot.y - y) }))
    .filter(({ distance }) => distance < reach)
    .sort((a, b) => a.distance - b.distance);
  return near[0]?.spot;
}

// ---------- the card itself ----------
function showCard(content, spot, keep) {
  const card = $("card");
  card.replaceChildren(...(keep ? fullCard(content) : preview(content)));
  card.classList.toggle("peek", !keep);
  card.hidden = false;
  placeCard(card, spot);
}

const basics = ({ title, value, rows }) => [
  make("div", "title", title),
  make("div", "value", value),
  factList(rows),
];

const preview = (content) => [
  ...basics(content),
  make("div", "note", content.go ? "Click for more" : "Click to keep this open"),
];

const fullCard = ({ list, note, go = [], ...content }) => [
  ...basics(content),
  ...(list ? [longList(list)] : []),
  ...(note ? [make("div", "note", note)] : []),
  ...go.map(goButton),
  closeButton(),
];

function longList(entries) {
  const list = make("div", "list");
  list.tabIndex = 0;
  for (const [name, text] of entries) {
    const line = make("div");
    line.append(make("span", "", name), make("span", "", text));
    list.append(line);
  }
  return list;
}

function goButton({ text, run }) {
  const button = make("button", "go", text);
  button.addEventListener("click", run);
  return button;
}

function closeButton() {
  const button = make("button", "close");
  button.setAttribute("aria-label", "Close");
  button.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
  button.addEventListener("click", closeCard);
  return button;
}

// Beside the point if there is room, and always fully on screen. "above" keeps the points next to it in view.
function placeCard(card, { x, y, above }) {
  const { width, height } = card.getBoundingClientRect();
  const room = document.documentElement.clientWidth;
  const overIt = y - GAP - height;
  if (above && overIt > HEADER) {
    return moveCard(card, clamp(x - width / 2, EDGE, room - width - EDGE), overIt);
  }
  const fitsRight = x + GAP + width < room - EDGE;
  const fitsLeft = x - GAP - width > EDGE;
  const fitsBelow = y + GAP + height < innerHeight;
  let left = Math.max(EDGE, (room - width) / 2);
  let top = fitsBelow ? y + GAP : overIt;
  if (fitsRight || fitsLeft) {
    left = fitsRight ? x + GAP : x - GAP - width;
    top = y - height / 2;
  }
  moveCard(card, left, Math.max(HEADER, Math.min(innerHeight - height - EDGE, top)));
}

function moveCard(card, left, top) {
  card.style.left = `${left + scrollX}px`;
  card.style.top = `${top + scrollY}px`;
}

export function startCard() {
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCard();
  });
  document.addEventListener("pointerdown", (e) => {
    if (picked.kept && !e.target.closest("#card, canvas, #score")) closeCard();
  });
}
