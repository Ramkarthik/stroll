import { depth, width, type Point, type Section } from "./layout.ts";

export const walkingPitch = 0.113;

export class DisplayView {
  private displays;
  private current?: Section;

  constructor(
    tables: readonly (Point & { name: Section })[],
    bays: readonly { name: Section; left: boolean; x: number }[],
  ) {
    this.displays = [
      ...tables.map(({ x, z, name }) => ({
        name,
        x,
        z,
        halfX: 1.38,
        halfZ: 0.41,
      })),
      ...bays.map(({ x, left, name }) => ({
        name,
        x: left ? -width / 2 + 0.57 : x,
        z: left ? -x : -depth / 2 + 0.57,
        halfX: left ? 0 : 1.22,
        halfZ: left ? 1.39 : 0,
      })),
    ];
  }

  nearby(pos: Point) {
    let nearest: Section | undefined;
    let best = 1.05;
    for (const display of this.displays) {
      const dx = Math.max(0, Math.abs(pos.x - display.x) - display.halfX);
      const dz = Math.max(0, Math.abs(pos.z - display.z) - display.halfZ);
      // Keep the current shelf near its boundary to avoid flicker.
      const score =
        Math.hypot(dx, dz) - (display.name === this.current ? 0.15 : 0);
      if (score < best) {
        best = score;
        nearest = display.name;
      }
    }
    this.current = nearest;
    return nearest;
  }
}
