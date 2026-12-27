import test from "node:test";
import assert from "node:assert/strict";
import { decode } from "./chart.js";
test("numeric, categorical and named points", () => {
  assert.deepEqual(decode("data: [1, 3]").items[0].points, [
    [0, 1],
    [1, 3],
  ]);
  assert.deepEqual(decode("type: bar\ndata: [[A, 3], [B, 4]]").names, [
    "A",
    "B",
  ]);
  assert.deepEqual(
    decode("type: scatter\nx: step\ny: loss\ndata: [{step: 1, loss: 2}]")
      .items[0].points,
    [[1, 2]],
  );
});
test("invalid data", () => {
  for (const raw of [
    "data: []",
    "data: [[foo, null]]",
    "data: [.nan]",
    "type: unknown",
  ])
    assert.throws(() => decode(raw));
});
