import assert from "node:assert/strict";
import test from "node:test";
import { visitLimit } from "../src/store/arrival.ts";
import { peopleFiles, shopperLook } from "../src/store/looks.ts";

for (const choice of ["Male", "Female", "Prefer not to say"]) {
  test(`${choice} has a distinct look for each shopper`, () => {
    const looks = Array.from({ length: visitLimit }, (_, slot) =>
      shopperLook(choice, slot),
    );
    assert.notEqual(looks[0].model, looks[1].model);
    assert.equal(
      new Set(looks.map((look) => JSON.stringify(look))).size,
      visitLimit,
    );
    for (const look of looks) assert.ok(peopleFiles.includes(look.model));
  });
}
