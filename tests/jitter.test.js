import assert from "node:assert/strict";
import { test } from "node:test";
import { allReadings, data } from "../site/js/data.js";
import { BAR, expectedAt, howOften, pile } from "../site/js/jitter.js";

test("the bars and the curve both add up to every dot", () => {
  const all = allReadings.time.length;
  const dots = [...pile.values()].reduce((a, b) => a + b, 0);
  let expected = 0;
  for (let bar = -4000; bar < 4000; bar += BAR) expected += expectedAt(bar + BAR / 2);
  assert.equal(dots, all);
  assert.ok(Math.abs(expected - all) < 1, `the curve adds up to ${expected}`);
});

test("the real jitter is close to what NASA expects", () => {
  const tallest = Math.max(...pile.values());
  assert.ok(Math.abs(tallest / expectedAt(0) - 1) < 0.05);
});

test("says how rare a dot is", () => {
  assert.equal(howOften(0), "most dots");
  assert.match(howOften(data.noise * 1.5), /^1 in [78] dots$/);
  assert.equal(howOften(1e6), "none of the 37,402 dots");
});
