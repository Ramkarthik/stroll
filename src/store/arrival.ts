import type { Point } from "./layout.ts";

export const visitLimit = 3;

export function availableSlot(visitors: readonly { slot?: number }[]) {
  if (visitors.length >= visitLimit) return null;
  let slot = 0;
  while (visitors.some((v) => (v.slot ?? 0) === slot)) slot++;
  return slot;
}

export const start = { x: 2.74, z: 4.76 };
const spots = [
  start,
  { x: 3.94, z: 4.76 },
  { x: 2.74, z: 3.56 },
  { x: 3.94, z: 3.56 },
  { x: 5.14, z: 4.76 },
  { x: 2.74, z: 2.36 },
];

// Only move new arrivals at the default spawn. A host may already be shopping.
export function arrivalSpot(position: Point, visitors: Point[]) {
  if (position.x !== start.x || position.z !== start.z) return;
  const free = spots.find((spot) =>
    visitors.every((p) => Math.hypot(p.x - spot.x, p.z - spot.z) > 0.8),
  );
  return free === start ? undefined : free;
}
