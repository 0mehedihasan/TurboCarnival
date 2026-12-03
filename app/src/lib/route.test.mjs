import assert from "node:assert/strict";
import test from "node:test";
import { poseAt, ROUTE_END } from "./route.ts";

test("the route is a closed loop that never crosses itself", () => {
  const start = poseAt(0), end = poseAt(ROUTE_END);
  assert.ok(Math.hypot(end.x - start.x, end.y - start.y) < 0.5);
  assert.ok(Math.abs(end.heading - start.heading - 2 * Math.PI) < 0.01);
  for (let a = 0; a < ROUTE_END; a += 10) for (let b = a + 150; b < ROUTE_END; b += 10) {
    if (a + ROUTE_END - b < 150) continue; // neighbours across the start line
    const p = poseAt(a), q = poseAt(b);
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 50, `${a} m and ${b} m are too close`);
  }
});
