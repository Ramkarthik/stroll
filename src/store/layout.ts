import catalog from "../catalog.json" with { type: "json" };

import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
export type Feed = NonNullable<
  FunctionReturnType<typeof api.catalog.storefront>
>;
type Item = Feed["products"][number];
export const columnOffset = (column = 3) => (column - 3) * 0.55;
export type Product = (typeof catalog)[number] & {
  variantId?: string;
  featured?: boolean;
} & Partial<
    Pick<Item, "side" | "column" | "facings" | "image" | "variants" | "info">
  >;
export type Point = { x: number; z: number };
export type Avatar = "Male" | "Female" | "Prefer not to say";
export const sections = [
  { name: "Skincare", x: -4.9, z: -1.65 },
  { name: "Haircare", x: 0.3, z: -1.65 },
  { name: "Makeup", x: -4.9, z: 2.45 },
  { name: "Fragrance", x: 0.3, z: 2.45 },
] as const;
export type Section =
  | (typeof sections)[number]["name"]
  | "Featured"
  | "Cleanse"
  | "Serums"
  | "Moisturize"
  | "Sun Care";
export const stock = (section: Section) =>
  catalog.filter((p) => p.category === section);
export const entrance = { x: 3.62, z: 4.07 };
export const checkout = { x: 5.65, z: -2.85 };
export const trees = [
  { x: -7.45, z: -4.05 },
  { x: -7.6, z: 4.55 },
  { x: 8, z: -4.15 },
  { x: 8, z: 4.55 },
];
export const width = 17.6,
  depth = 10.8;
const bounds = { left: -7.79, right: 8.44, back: -4.39, front: 6.91 };

// Expand fixtures by the shopper's shoulder radius for both manual and click navigation.
const obstacles = [
  // Leave a walkable opening through the automatic doors to the entry mat.
  { x: entrance.x - 6.45, z: 6.35, w: 10, d: 2.02 },
  { x: entrance.x + 6.45, z: 6.35, w: 10, d: 2.02 },
  ...sections.map((s) => ({ ...s, w: 3.25, d: 1.24 })),
  { ...checkout, w: 4.1, d: 1.03 },
  ...trees.map((t) => ({ ...t, w: 0.85, d: 0.85 })),
  { x: 6.6, z: 2.75, w: 3.3, d: 1.15 },
  { x: 6.45, z: 1.28, w: 1.1, d: 1.1 },
].map(({ x, z, w, d }) => ({
  left: x - w / 2 - 0.3,
  right: x + w / 2 + 0.3,
  back: z - d / 2 - 0.3,
  front: z + d / 2 + 0.3,
}));

export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.z - b.z);
export function walkable({ x, z }: Point) {
  return (
    x >= bounds.left &&
    x <= bounds.right &&
    z >= bounds.back &&
    z <= bounds.front &&
    !obstacles.some(
      (o) => x > o.left && x < o.right && z > o.back && z < o.front,
    )
  );
}

// A straight segment is clear if it never enters a fixture on both axes at once.
function visible(a: Point, b: Point) {
  return !obstacles.some((o) => {
    let enter = 0,
      exit = 1;
    for (const axis of ["x", "z"] as const) {
      const min = axis === "x" ? o.left : o.back,
        max = axis === "x" ? o.right : o.front;
      const delta = b[axis] - a[axis];
      if (Math.abs(delta) < 1e-6) {
        if (a[axis] <= min || a[axis] >= max) return false;
      } else {
        const t1 = (min - a[axis]) / delta,
          t2 = (max - a[axis]) / delta;
        enter = Math.max(enter, Math.min(t1, t2));
        exit = Math.min(exit, Math.max(t1, t2));
      }
    }
    return enter < exit;
  });
}
const corners = obstacles
  .flatMap((o) =>
    [o.left - 0.04, o.right + 0.04].flatMap((x) =>
      [o.back - 0.04, o.front + 0.04].map((z) => ({ x, z })),
    ),
  )
  .filter(walkable);
const links = corners.map((a) =>
  corners.filter((b) => a !== b && visible(a, b)),
);

// Dijkstra on visible corners keeps paths smooth even through the narrow aisles.
export function route(from: Point, to: Point): Point[] {
  if (!walkable(to)) return [];
  if (visible(from, to)) return [to];
  const nodes = [...corners, from, to];
  const costs = new Map<Point, number>([[from, 0]]);
  const prev = new Map<Point, Point>();
  const pending = new Set(nodes);
  const cost = (p: Point) => costs.get(p) ?? Infinity;
  while (pending.size) {
    const current = [...pending].reduce((a, b) => (cost(a) < cost(b) ? a : b));
    if (!isFinite(cost(current))) return [];
    if (current === to) break;
    pending.delete(current);
    const neighbors =
      current === from
        ? corners.filter((p) => visible(from, p))
        : links[corners.indexOf(current)];
    for (const p of visible(current, to) ? [...neighbors, to] : neighbors) {
      const next = cost(current) + distance(current, p);
      if (pending.has(p) && next < cost(p)) {
        costs.set(p, next);
        prev.set(p, current);
      }
    }
  }
  const path = [to];
  while (path[0] !== from) path.unshift(prev.get(path[0])!);
  return path.slice(1);
}
