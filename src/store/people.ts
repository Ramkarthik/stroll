import * as T from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Advisor } from "./advisor";
import { shadow } from "./model";
import {
  distance,
  entrance,
  route,
  walkable,
  type Avatar,
  type Point,
} from "./layout";

export const peopleFiles = [
  "emma",
  "carlos",
  "olivia",
  "aisha",
  "james",
  "kenji",
  "andre",
  "priya",
  "mei",
  "hannah",
  "luca",
] as const;
type Look = (typeof peopleFiles)[number];
const shopper: Record<Avatar, Look> = {
  "Prefer not to say": "emma",
  Female: "olivia",
  Male: "carlos",
};

function human(assets: GLTF[], name: Look, staff: boolean) {
  const asset = assets[peopleFiles.indexOf(name)];
  const skin = clone(asset.scene);
  const group = new T.Group();
  skin.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    part.castShadow = true;
    part.receiveShadow = true;
    if (staff && part.name.startsWith("Outfit")) {
      const uniform = (part.material as T.MeshStandardMaterial).clone();
      uniform.color.set("#d75272");
      part.material = uniform;
    }
    if (part.name === "Hair") {
      const hair = part.material as T.MeshStandardMaterial;
      hair.alphaTest = 0.4;
      hair.transparent = false;
      hair.depthWrite = true;
      hair.side = T.DoubleSide;
    }
  });
  const mixer = new T.AnimationMixer(skin);
  const action = (name: string) =>
    mixer
      .clipAction(T.AnimationClip.findByName(asset.animations, name)!)
      .play();
  const idle = action("Idle"),
    walk = action("Walk");
  const browsing = asset.animations.some((a) => a.name === "Think")
    ? action("Think")
    : null;
  if (browsing) {
    browsing.time = peopleFiles.indexOf(name) * 2.2;
    browsing.weight = 0.8;
  }
  const talking = asset.animations.some((a) => a.name === "Talk")
    ? action("Talk")
    : null;
  if (talking) talking.weight = 0;
  walk.weight = 0;
  idle.time = peopleFiles.indexOf(name) * 1.4;
  mixer.update(0);
  if (name === "andre") {
    for (const [id, color] of [
      ["Top_shirt", "#bacadd"],
      ["Trousers", "#384358"],
      ["Shoes", "#302725"],
    ]) {
      const mesh = skin.getObjectByName(id);
      if (mesh instanceof T.Mesh) mesh.material.color.set(color);
    }
  }
  group.add(skin);
  shadow(group, 0, 0, 1.29, 0.97, 0.87);
  shadow(group, 0, 0, 0.65, 0.47, 0.83, 0.013);
  return { group, mixer, idle, walk, browsing, talking };
}

interface Stop extends Point {
  facing: number;
  duration: number;
}
const stop = (x: number, z: number, facing: number, duration = 6): Stop => ({
  x,
  z,
  facing,
  duration,
});
const register = stop(4.8, -1.72, Math.PI, 8);
const otherRegister = stop(6.55, -1.72, Math.PI, 9);
const pi = Math.PI;
const arrivals: [Look, Stop[], Advisor?][] = [
  ["aisha", [stop(4.48, -3.82, 0.26)]],
  ["james", [stop(6.6, -3.82, -0.1)]],
  [
    "kenji",
    [
      stop(-2.48, 0.25, -1.45),
      stop(-2.26, -3.53, 0.18),
      stop(2.85, -3.55, -1.23),
      stop(2.92, 0.4, -1.73),
    ],
    "Kenji",
  ],
  [
    "aisha",
    [
      stop(4.22, 0.08, -0.94, 4),
      stop(2.69, 2.61, -1.79),
      stop(-2.17, 4.26, -2.48),
      stop(-2.01, 0.72, 1.54),
    ],
    "Aisha",
  ],
  [
    "priya",
    [
      register,
      stop(2.46, 2.4, -pi / 2),
      stop(-0.46, 3.76, pi),
      stop(1.52, -0.4, pi),
    ],
  ],
  [
    "andre",
    [
      stop(-7.02, -0.25, -pi / 2, 8),
      stop(-6.79, 3.87, pi),
      stop(-3.1, 0.04, 1.1),
      register,
      stop(-3.94, -3.39, 0),
    ],
  ],
  [
    "hannah",
    [
      stop(-4.54, -3.68, pi, 9),
      stop(-4.81, -0.32, pi),
      stop(-2.13, 2.9, -pi / 2),
      stop(-6.63, 4.3, -pi / 2),
    ],
  ],
  [
    "mei",
    [
      stop(0.93, -3.6, pi, 6),
      otherRegister,
      stop(3.92, 1.7, -1.45),
      stop(-0.41, 0.02, 0),
    ],
  ],
  [
    "luca",
    [
      stop(-4.61, 3.83, pi, 11),
      stop(-6.02, 0.52, 0.3),
      stop(-2.66, -1.45, -1.55),
      stop(-0.23, -3.71, pi),
    ],
  ],
];

function person(
  assets: GLTF[],
  look: Look,
  point: Point,
  facing: number,
  staff = false,
) {
  const model = human(assets, look, staff);
  model.group.position.set(point.x, 0, point.z);
  model.group.rotation.y = facing;
  return { ...model, path: [] as Point[], facing, motion: 0 };
}
export type Person = ReturnType<typeof person>;
export const player = (assets: GLTF[], avatar: Avatar) =>
  person(assets, shopper[avatar], entrance, Math.PI + 0.36);
export const crowd = (assets: GLTF[]) =>
  arrivals.map(([look, stops, advisor], index) => ({
    advisor,
    ...person(assets, look, stops[0], stops[0].facing, index < 4),
    stops,
    index: 0,
    wait: stops[0].duration,
  }));

export function animate(
  actor: Person,
  dt: number,
  speed: number,
  speaking = false,
) {
  const { group, mixer, idle, walk } = actor;
  const angle = actor.facing - group.rotation.y;
  group.rotation.y +=
    Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-11 * dt));
  actor.motion = T.MathUtils.damp(actor.motion, Number(speed > 0), 12, dt);
  if (actor.browsing) actor.browsing.weight = 0.83 * (1 - actor.motion);
  if (actor.talking) {
    actor.talking.weight = Math.min(
      1 - actor.motion,
      T.MathUtils.damp(actor.talking.weight, speaking ? 1 : 0, 7, dt),
    );
  }
  idle.weight = Math.max(
    0,
    1 -
      actor.motion -
      (actor.browsing?.weight ?? 0) -
      (actor.talking?.weight ?? 0),
  );
  walk.weight = actor.motion;
  // The 1.2 second source gait travels 1.45 m before root motion removal.
  if (speed > 0) walk.timeScale = (speed * 1.2) / 1.45;
  mixer.update(dt);
}

export function follow(actor: Person, speed: number) {
  const pos = actor.group.position;
  const target = actor.path[0];
  if (!target) return false;
  const dx = target.x - pos.x,
    dz = target.z - pos.z;
  actor.facing = Math.atan2(dx, dz);
  const length = distance(target, pos);
  const scale = length <= speed ? 1 : speed / length;
  pos.x += dx * scale;
  pos.z += dz * scale;
  if (length <= speed) actor.path.shift();
  return true;
}

export function wander(
  people: ReturnType<typeof crowd>,
  dt: number,
  time: number,
  shopperPosition: Point,
  advisor?: Advisor,
) {
  people.forEach((actor, i) => {
    if (advisor && actor.advisor === advisor) return;
    const { stops, group } = actor;
    if (!actor.path.length) {
      actor.facing =
        stops[actor.index].facing + 0.14 * Math.sin(time * 0.86 + i);
      actor.wait -= dt;
      if (stops.length > 1 && actor.wait <= 0) {
        const index = (actor.index + 1) % stops.length;
        const destination = stops[index];
        if (!people.some((p) => p.stops[p.index] === destination)) {
          actor.index = index;
          actor.path = route(group.position, destination);
          actor.wait = destination.duration;
        }
      }
    }
    const pos = group.position;
    // Leave the shopper a little space, even when browsing the same shelf.
    if (i >= 2 && distance(pos, shopperPosition) < 0.62) {
      const away = Math.atan2(
        pos.x - shopperPosition.x,
        pos.z - shopperPosition.z,
      );
      const gap = Math.min(0.62 - distance(pos, shopperPosition), dt * 1.9);
      for (const turn of [0, 0.78, -0.78, 1.5, -1.5]) {
        const x = pos.x + Math.sin(away + turn) * gap,
          z = pos.z + Math.cos(away + turn) * gap;
        if (!walkable({ x, z })) continue;
        pos.set(x, 0, z);
        if (actor.path.length) actor.path = route(pos, stops[actor.index]);
        break;
      }
    }
    const speed = 1.04 + i * 0.023;
    animate(actor, dt, follow(actor, dt * speed) ? speed : 0);
  });
}
