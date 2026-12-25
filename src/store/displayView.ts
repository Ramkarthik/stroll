import { depth, width, type Point } from "./layout.ts";

export const walkingPitch = 0.113;

function smooth(value: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

// Measure to the merchandise, including the ends of long tables. A passing
// shopper looking down the aisle should keep their normal walking view.
export class DisplayView {
  private displays;
  amount = 0;
  setback = 0;
  pitchOffset = 0;

  constructor(
    tables: readonly Point[],
    bays: readonly { left: boolean; x: number }[],
  ) {
    this.displays = [
      ...tables.map(({ x, z }) => ({
        x,
        z,
        halfX: 1.38,
        halfZ: 0.41,
        table: true,
      })),
      ...bays.map(({ x, left }) => ({
        x: left ? -width / 2 + 0.57 : x,
        z: left ? -x : -depth / 2 + 0.57,
        halfX: left ? 0 : 1.22,
        halfZ: left ? 1.39 : 0,
        table: false,
      })),
    ];
  }

  advance(pos: Point, yaw: number, dt: number) {
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    let amount = 0,
      setback = 0,
      pitchOffset = 0;
    for (const display of this.displays) {
      const x = pos.x - display.x,
        z = pos.z - display.z;
      const dx = x - Math.max(-display.halfX, Math.min(display.halfX, x));
      const dz = z - Math.max(-display.halfZ, Math.min(display.halfZ, z));
      const distance = Math.hypot(dx, dz);
      if (distance >= 1.68 || distance === 0) continue;
      const alignment = (dx * sin + dz * cos) / distance;
      const strength =
        (1 - smooth(distance, 0.92, 1.68)) * smooth(alignment, 0.38, 0.86);
      if (strength <= amount) continue;
      amount = strength;
      // Keep enough space to see the price rail even at the collision edge.
      setback = Math.max(0, (display.table ? 1.18 : 1.46) - distance);
      pitchOffset = (display.table ? 0.267 : -0.03) - walkingPitch;
    }
    const ease = 1 - Math.exp(-7 * dt);
    this.amount += (amount - this.amount) * ease;
    this.setback += (setback * amount - this.setback) * ease;
    this.pitchOffset += (pitchOffset * amount - this.pitchOffset) * ease;
  }
}
