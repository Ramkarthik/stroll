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

import { peopleFiles, shopperLook, type Look } from "./looks";

function human(assets: GLTF[], name: Look, tint?: string) {
  let outfit: T.MeshStandardMaterial | undefined;
  const asset = assets[peopleFiles.indexOf(name)];
  const skin = clone(asset.scene);
  const group = new T.Group();
  skin.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    part.castShadow = true;
    part.receiveShadow = true;
    if (tint && (part.name.startsWith("Outfit") || part.name === "Top_shirt")) {
      outfit = (part.material as T.MeshStandardMaterial).clone();

      // Some outfit maps include exposed arms. Preserve warm skin tones,
      // and keep the fabric shading when changing the colour of the cloth.
      outfit.roughness = 0.81;
      outfit.onBeforeCompile = (shader) => {
        shader.uniforms.fabricColor = { value: new T.Color(tint) };
        shader.fragmentShader =
          "uniform vec3 fabricColor;\n" +
          shader.fragmentShader.replace(
            "#include <map_fragment>",
            `
          #include <map_fragment>
          #ifdef USE_MAP
            vec3 fabric = diffuseColor.rgb;
            float value = dot(fabric,vec3(0.30,0.59,0.11));
            float warm = smoothstep(0.005,0.045,min(fabric.r-fabric.g,fabric.g-fabric.b));
            vec3 dyed = fabricColor * pow(value,0.70) * 1.68;
            diffuseColor.rgb = mix(dyed,fabric,warm);
          #endif
        `,
          );
      };
      part.material = outfit;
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
  group.add(skin);
  shadow(group, 0, 0, 1.29, 0.97, 0.87);
  shadow(group, 0, 0, 0.65, 0.47, 0.83, 0.013);
  return { group, mixer, idle, walk, browsing, talking, outfit };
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
const arrivals: [Look, Stop[], Advisor][] = [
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
      stop(3.94, 1.05, -1.79),
      stop(-2.17, 4.26, -2.48),
      stop(-2.01, 0.72, 1.54),
    ],
    "Aisha",
  ],
];

function person(
  assets: GLTF[],
  look: Look,
  point: Point,
  facing: number,
  tint?: string,
) {
  const model = human(assets, look, tint);
  model.group.position.set(point.x, 0, point.z);
  model.group.rotation.y = facing;
  return { ...model, path: [] as Point[], facing, motion: 0 };
}
export type Person = ReturnType<typeof person>;
export function player(assets: GLTF[], avatar: Avatar, slot: number) {
  const { model, tint } = shopperLook(avatar, slot);
  return person(assets, model, entrance, Math.PI + 0.36, tint);
}
export const crowd = (assets: GLTF[]) =>
  arrivals.map(([look, stops, advisor]) => ({
    advisor,
    ...person(assets, look, stops[0], stops[0].facing, "#498174"),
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
    if (distance(pos, shopperPosition) < 0.62) {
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
