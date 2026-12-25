import assert from "node:assert/strict";
import test from "node:test";
import { DisplayView, walkingPitch } from "../src/store/displayView.ts";
import { columnOffset, entrance, sections } from "../src/store/layout.ts";

const bays = [
  { left: true, x: -3.37 },
  { left: false, x: -1.45 },
];
const step = (view, pos, angle, frames = 90) => {
  for (let i = 0; i < frames; i++) view.advance(pos, angle, 1 / 60);
};

test("close-ups cover both rows and the ends of the tables", () => {
  for (const table of sections) {
    for (const side of [-1, 1]) {
      for (let col = 1; col <= 5; col++) {
        const view = new DisplayView(sections, bays);
        step(
          view,
          { x: table.x + columnOffset(col), z: table.z + side * 1.25 },
          side === 1 ? 0 : Math.PI,
        );
        assert.ok(view.amount > 0.99);
        assert.ok(walkingPitch + view.pitchOffset > 0.24);
      }
      const view = new DisplayView(sections, bays);
      step(
        view,
        { x: table.x + side * 1.96, z: table.z },
        (side * Math.PI) / 2,
      );
      assert.ok(view.amount > 0.99);
    }
  }
});
test("wall displays frame the middle shelves at both walls, including at the walk limit", () => {
  for (const [pos, yaw] of [
    [{ x: -7.79, z: 3.37 }, Math.PI / 2],
    [{ x: -1.45, z: -4.39 }, 0],
  ]) {
    const view = new DisplayView(sections, bays);
    step(view, pos, yaw);
    assert.ok(view.amount > 0.99);
    assert.ok(Math.abs(walkingPitch + view.pitchOffset) < 0.04);
    assert.ok(view.setback > 0.65);
  }
});
test("walking past, facing away and standing at the entrance keep the normal view", () => {
  const view = new DisplayView(sections, bays);
  step(view, entrance, 0.375);
  step(view, { x: -4.9, z: -0.4 }, Math.PI / 2);
  step(view, { x: -4.9, z: -0.4 }, Math.PI);
  step(view, { x: -7.79, z: 3.37 }, 0);
  assert.equal(view.amount, 0);
});
test("approach and departure ease smoothly and fully release the camera", () => {
  const view = new DisplayView(sections, bays);
  const pos = { x: 0.3, z: 3.7 };
  step(view, pos, 0, 1);
  assert.ok(view.amount > 0 && view.amount < 0.15);
  step(view, pos, 0);
  assert.ok(view.amount > 0.99);
  step(view, entrance, 0, 1);
  assert.ok(view.amount < 1 && view.amount > 0.8);
  step(view, entrance, 0);
  for (const delta of [view.amount, view.setback, view.pitchOffset])
    assert.ok(Math.abs(delta) < 0.001);
});
