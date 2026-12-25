import assert from "node:assert/strict";
import test from "node:test";
import { DisplayView } from "../src/store/displayView.ts";
import {
  arrivalSpot,
  availableSlot,
  start,
  visitLimit,
} from "../src/store/arrival.ts";
import {
  columnOffset,
  entrance,
  sections,
  walkable,
} from "../src/store/layout.ts";

const bays = [
  { left: true, x: -3.37, name: "Makeup" },
  { left: false, x: -1.45, name: "Haircare" },
];

test("both sides, columns and ends of each table select its products", () => {
  const view = new DisplayView(sections, bays);
  for (const table of sections) {
    for (const side of [-1, 1]) {
      for (let col = 1; col <= 5; col++) {
        assert.equal(
          view.nearby({
            x: table.x + columnOffset(col),
            z: table.z + side * 1.25,
          }),
          table.name,
        );
      }
      assert.equal(
        view.nearby({ x: table.x + side * 1.96, z: table.z }),
        table.name,
      );
    }
  }
});

test("wall shelves, campaign displays and open aisles", () => {
  const view = new DisplayView([{ name: "Featured", x: 0.3, z: 2.45 }], bays);
  assert.equal(view.nearby(entrance), undefined);
  assert.equal(view.nearby({ x: -7.79, z: 3.37 }), "Makeup");
  assert.equal(view.nearby({ x: -1.45, z: -4.39 }), "Haircare");
  assert.equal(view.nearby({ x: 0.3, z: 3.7 }), "Featured");
  assert.equal(view.nearby({ x: 0.3, z: 0.4 }), undefined);
});

test("a small step near the threshold keeps the shelf open until departure", () => {
  const view = new DisplayView(sections, []);
  const at = (z) => view.nearby({ x: 0.3, z });
  assert.equal(at(4), undefined);
  assert.equal(at(3.7), "Fragrance");
  assert.equal(at(4), "Fragrance");
  assert.equal(at(4.2), undefined);
});

test("all shoppers get distinct walkable arrivals without moving an existing host", () => {
  const visitors = [start];
  const view = new DisplayView(sections, bays);
  while (visitors.length < visitLimit) {
    const spot = arrivalSpot(start, visitors);
    assert.ok(spot && walkable(spot));
    assert.equal(view.nearby(spot), undefined);
    assert.ok(!visitors.includes(spot));
    visitors.push(spot);
  }
  assert.equal(arrivalSpot(entrance, [entrance]), undefined);
});

test("a host and two friends fill the visit until someone leaves", () => {
  const visitors = [];
  for (const slot of [0, 1, 2]) {
    assert.equal(availableSlot(visitors), slot);
    visitors.push({ slot });
  }
  assert.equal(availableSlot(visitors), null);
  visitors.splice(1, 1);
  assert.equal(availableSlot(visitors), 1);
});
