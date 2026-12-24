import test from "node:test";
import assert from "node:assert/strict";
import catalog from "../src/catalog.json" with { type: "json" };
import {
  checkout,
  distance,
  entrance,
  route,
  sections,
  stock,
  trees,
  walkable,
} from "../src/store/layout.ts";

test("each section has four distinct testers and every product has a display", () => {
  const displayed = sections.flatMap(({ name }) => {
    const products = stock(name);
    assert.equal(products.length, 4);
    return products.map((p) => p.id);
  });
  assert.equal(new Set(displayed).size, catalog.length);
  assert.equal(displayed.length, catalog.length);
});

test("a floor click cannot send a shopper into furniture or outside", () => {
  assert.ok(walkable(entrance));
  for (const obstacle of [
    ...sections,
    checkout,
    ...trees,
    { x: 6.6, z: 2.75 },
    { x: 100, z: 1 },
  ]) {
    assert.equal(walkable(obstacle), false);
    assert.deepEqual(route(entrance, obstacle), []);
  }
});

test("both sides of every display are reachable through clear aisles", () => {
  const goals = sections.flatMap((s) =>
    [-1, 1].map((side) => ({ x: s.x, z: s.z + 1.25 * side })),
  );
  for (const goal of goals) {
    for (let x = -7.75; x <= 8.44; x += 0.5)
      for (let z = -4.38; z < 5.04; z += 0.5) {
        let prev = { x, z };
        if (!walkable(prev)) continue;
        const path = route(prev, goal);
        assert.deepEqual(path.at(-1), goal);
        for (const p of path) {
          const steps = Math.ceil(distance(prev, p) * 20);
          for (let i = 1; i <= steps; i++) {
            const point = {
              x: prev.x + ((p.x - prev.x) * i) / steps,
              z: prev.z + ((p.z - prev.z) * i) / steps,
            };
            assert.ok(walkable(point), JSON.stringify(point));
          }
          prev = p;
        }
      }
  }
});

test("the entrance mat connects to the shop only through the sliding doors", () => {
  const mat = { x: entrance.x, z: 6.35 };
  assert.ok(walkable(mat));
  assert.deepEqual(route(mat, entrance), [entrance]);
  for (const sign of [-1, 1]) {
    assert.ok(!walkable({ x: mat.x + sign * 1.75, z: 5.4 }));
    const inside = { x: mat.x + sign * 3, z: 4.5 };
    const path = route(mat, inside);
    assert.ok(path.length > 1);
    assert.deepEqual(path.at(-1), inside);
    assert.ok(path.every(walkable));
  }
});
