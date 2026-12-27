import type { Viewing } from "../../convex/schema";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import {
  useEffect,
  useRef,
  useImperativeHandle,
  useMemo,
  type Ref,
  type RefObject,
} from "react";
import * as T from "three";
import {
  GLTFLoader,
  type GLTF,
} from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { advisors, type Advisor, type Chat } from "./advisor";
import { ConversationView, nearest, positionSigns } from "./conversationView";
import { start as spawn } from "./arrival";
import { DisplayView, walkingPitch } from "./displayView";
import { peopleFiles } from "./looks";
import { Steering } from "./steering";
import { architecture } from "./architecture";
import type { Storefront } from "./catalog";
import { interior } from "./interior";
import { animate, crowd, follow, player, wander } from "./people";
import {
  depth,
  distance,
  columnOffset,
  entrance,
  route,
  walkable,
  width,
  type Product,
  type Avatar,
  type Point,
  type Section,
} from "./layout";

export type Pose = Point & { avatar: Avatar; facing: number };
export type Friend = Pose & {
  id: string;
  name: string;
  viewing: Viewing;
  slot: number;
  selfSlot: number;
};
export interface Controls {
  arrive: (spot: Point) => void;
  pose: () => Point & { facing: number };

  zoom: (step: number) => void;
  reset: () => void;
  visit: (section: Section, product?: Product) => void;
  nearest: () => Advisor;
}
export type View = "third" | "first" | "map";
interface Props {
  friends: Friend[];
  onNearby: (section?: Section) => void;
  store: Storefront;
  view: View;
  avatar: Avatar;
  controls: Ref<Controls>;
  labels: RefObject<HTMLDivElement | null>;
  browse: (section: Section, product?: Product) => void;
  paused: boolean;
  chat?: Chat;
  talk: (name: Advisor) => void;
  signs: RefObject<HTMLDivElement | null>;
}
const startAngle = 0.235;
const mapAngle = 0.54;
const environmentUrl = "/finishes/studio.hdr";
useLoader.preload(HDRLoader, environmentUrl);
const files = [
  ...peopleFiles.map((name) => "/people/" + name + ".glb"),
  "/finishes/botanicals.glb",
];
const clamp = T.MathUtils.clamp;
const moveKeys = [
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowleft",
  "arrowdown",
  "arrowright",
];
const floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
const pointer = new T.Vector2(),
  ray = new T.Raycaster();
const target = new T.Vector3();

function createWorld(assets: GLTF[], store: Storefront) {
  const room = architecture(assets[peopleFiles.length].scene, store.brand);
  const shop = interior(store),
    people = crowd(assets);
  const group = new T.Group();
  group.add(
    room.shell,
    room.greenery,
    shop.floor,
    shop.fixtures,
    shop.left,
    shop.back,
    ...people.map((p) => p.group),
  );
  const marker = new T.Mesh(
    new T.RingGeometry(0.46, 0.5, 64),
    new T.MeshBasicMaterial({
      color: "#9e3658",
      transparent: true,
      opacity: 0.9,
    }),
  );
  marker.rotation.x = -Math.PI / 2;
  const inner = new T.Mesh(
    new T.CircleGeometry(0.46, 64),
    new T.MeshBasicMaterial({
      color: "#ee7494",
      transparent: true,
      opacity: 0.21,
    }),
  );
  marker.add(inner);
  const goal = marker.clone();
  goal.scale.setScalar(0.5);
  group.add(marker, goal);
  const focus = new T.Vector3();
  const keys = new Set<string>();
  return {
    room,
    sections: store.fixtures,
    conversation: new ConversationView(),
    staff: {
      Aisha: people.find((p) => p.advisor === "Aisha")!,
      Kenji: people.find((p) => p.advisor === "Kenji")!,
    },
    mapCamera: new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 120),
    eye: new T.PerspectiveCamera(57, 1, 0.045, 110),
    mapHeading: mapAngle,
    mapRotation: mapAngle,
    mapZoom: 1,
    mapScale: 1,
    display: new DisplayView(store.fixtures, shop.bays),
    pitch: walkingPitch,
    tilt: walkingPitch,
    destination: undefined as Point | undefined,
    shop,
    people,
    group,
    marker,
    goal,
    focus,
    keys,
    steering: new Steering(startAngle),
    zoom: 1,
    scale: 1,
    position: new T.Vector3(spawn.x, 0, spawn.z),
    facing: Math.PI + startAngle,
  };
}

type Simulation = ReturnType<typeof createWorld>;
type Shopper = ReturnType<typeof player>;

function attachShopper(world: Simulation, hero: Shopper) {
  const pos = hero.group.position;
  pos.copy(world.position);
  hero.facing = world.facing;
  hero.group.rotation.y = hero.facing;
  world.group.add(hero.group);
  return () => {
    world.destination = undefined;
    world.position.copy(pos);
    world.facing = hero.facing;
    world.group.remove(hero.group);
    hero.outfit?.dispose();
    hero.group.traverse((mesh) => {
      if (mesh instanceof T.InstancedMesh) mesh.dispose();
    });
  };
}

function storeControls(world: Simulation, hero: Shopper, view: View): Controls {
  return {
    arrive(spot) {
      const pos = hero.group.position;
      if (!hero.path.length && distance(pos, spawn) === 0)
        pos.set(spot.x, 0, spot.z);
    },
    pose: () => ({
      x: hero.group.position.x,
      z: hero.group.position.z,
      facing: world.steering.heading + Math.PI,
    }),
    nearest: () => nearest(world.staff, hero.group.position),
    zoom(step) {
      zoom(world, view, 1.24 ** step);
    },
    reset() {
      if (view === "map") {
        world.mapZoom = 1;
        world.mapHeading = mapAngle;
        return;
      }
      world.tilt = walkingPitch;
      world.zoom = 1;
      world.steering.face(hero.facing);
    },
    visit(section, product) {
      world.tilt = walkingPitch;
      world.zoom = 1;
      const s = world.sections.find((s) => s.name === section)!;
      const pos = hero.group.position;
      const sides = product?.side
        ? [product.side === "front" ? 1 : -1]
        : [-1, 1];
      const x = s.x + columnOffset(product?.column);
      const paths = sides.map((side) =>
        route(pos, { x, z: s.z + side * 1.25 }),
      );
      const length = (path: Point[]) =>
        path.reduce((sum, p, i) => sum + distance(p, path[i - 1] ?? pos), 0);
      world.destination = { x, z: s.z };
      hero.path = paths.sort((a, b) => length(a) - length(b))[0];
    },
  };
}

function zoom(world: Simulation, view: View, factor: number) {
  if (view === "map") world.mapZoom = clamp(world.mapZoom * factor, 1, 3.5);
  else world.zoom = clamp(world.zoom * factor, 0.78, 1.65);
}
function bindInput(
  world: Simulation,
  hero: Shopper,
  canvas: HTMLCanvasElement,
  view: View,
  browse: Props["browse"],
  talk: Props["talk"],
) {
  const { keys, shop, steering } = world;
  const camera = view === "map" ? world.mapCamera : world.eye;
  function cancelRoute() {
    hero.path = [];
    world.destination = undefined;
  }
  const down = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "e" && !e.repeat) {
      e.preventDefault();
      talk(nearest(world.staff, hero.group.position));
    }
    if (moveKeys.includes(key)) {
      e.preventDefault();
      keys.add(key);
      cancelRoute();
    }
    if (e.key === "Escape") cancelRoute();
  };
  const up = (e: KeyboardEvent) => {
    keys.delete(e.key.toLowerCase());
    if (!keys.size) steering.release();
  };
  const blur = () => {
    keys.clear();
    steering.release();
    cancel();
  };
  const aim = (
    e: PointerEvent,
  ):
    | Point
    | { advisor: Advisor }
    | { section: Section; product?: Product }
    | undefined => {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    );
    ray.setFromCamera(pointer, camera);
    let nearest,
      depthAlongRay = Infinity;
    for (const tester of shop.testers) {
      if (tester.wall && !tester.wall.visible) continue;
      if (ray.ray.intersectBox(tester.box, target)) {
        const length = target.distanceToSquared(ray.ray.origin);
        if (length < depthAlongRay) {
          nearest = tester;
          depthAlongRay = length;
        }
      }
    }

    for (const s of world.sections) {
      const box = new T.Box3(
        new T.Vector3(s.x - 1.63, 0, s.z - 0.62),
        new T.Vector3(s.x + 1.63, 1.046, s.z + 0.62),
      );
      if (ray.ray.intersectBox(box, target)) {
        const length = target.distanceToSquared(ray.ray.origin);
        if (length < depthAlongRay) {
          nearest = { section: s.name };
          depthAlongRay = length;
        }
      }
    }
    for (const name of advisors) {
      const rep = world.staff[name].group;
      if (!rep.visible) continue;
      const { x, z } = rep.position;
      const body = new T.Box3(
        new T.Vector3(x - 0.26, 0, z - 0.2),
        new T.Vector3(x + 0.26, 1.8, z + 0.2),
      );
      if (ray.ray.intersectBox(body, target)) {
        const length = target.distanceToSquared(ray.ray.origin);
        if (length < depthAlongRay) {
          nearest = { advisor: name };
          depthAlongRay = length;
        }
      }
    }
    if (nearest) return nearest;
    for (const b of shop.bays) {
      if (!(b.left ? shop.left : shop.back).visible) continue;
      const box = b.left
        ? new T.Box3(
            new T.Vector3(-width / 2, 0, -b.x - 1.38),
            new T.Vector3(-width / 2 + 0.74, 3.05, -b.x + 1.38),
          )
        : new T.Box3(
            new T.Vector3(b.x - 1.29, 0, -depth / 2),
            new T.Vector3(b.x + 1.29, 3.05, -depth / 2 + 0.74),
          );
      if (ray.ray.intersectBox(box, target)) return { section: b.name };
    }
    if (ray.ray.intersectPlane(floorPlane, target) && walkable(target))
      return { x: target.x, z: target.z };
  };
  let drag:
    | { x: number; y: number; angle: number; pitch: number; active: boolean }
    | undefined;
  const start = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return;
    drag = {
      x: e.clientX,
      y: e.clientY,
      angle: view === "map" ? world.mapHeading : steering.heading,
      pitch: world.tilt,
      active: false,
    };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    if (drag) {
      const dx = e.clientX - drag.x;
      if (Math.hypot(dx, e.clientY - drag.y) > 5) drag.active = true;
      if (drag.active) {
        if (view === "map") world.mapHeading = drag.angle - dx * 0.007;
        else {
          steering.looking = true;
          steering.heading = drag.angle - dx * 0.005;
          world.tilt = clamp(
            drag.pitch - (e.clientY - drag.y) * 0.004,
            -0.54,
            0.91,
          );
        }
        canvas.style.cursor = "grabbing";
      }
    } else {
      const hit = aim(e);
      canvas.style.cursor =
        hit && ("section" in hit || "advisor" in hit)
          ? "pointer"
          : hit
            ? "crosshair"
            : "grab";
    }
  };
  const cancel = () => {
    steering.looking = false;
    drag = undefined;
    canvas.style.cursor = "grab";
  };
  const end = (e: PointerEvent) => {
    if (!e.isPrimary || !drag) return;
    if (!drag.active) {
      const hit = aim(e);
      if (hit && "advisor" in hit) talk(hit.advisor);
      else if (hit && "section" in hit) browse(hit.section, hit.product);
      else if (hit) {
        cancelRoute();
        hero.path = route(hero.group.position, hit);
      }
    }
    cancel();
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    zoom(world, view, Math.exp(-e.deltaY * 0.0017));
  };
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", blur);
  canvas.addEventListener("pointerdown", start);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", cancel);
  canvas.addEventListener("wheel", wheel, { passive: false });
  return () => {
    blur();
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", blur);
    canvas.removeEventListener("pointerdown", start);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", end);
    canvas.removeEventListener("pointercancel", cancel);
    canvas.removeEventListener("wheel", wheel);
  };
}

function update(
  world: Simulation,
  hero: Shopper,
  labels: HTMLDivElement | null,
  friendPositions: Point[],
  paused: boolean,
  view: View,
  size: { width: number; height: number },
  time: number,
  delta: number,
  chat?: Chat,
) {
  const dt = Math.min(0.1, delta);
  const { keys, shop, focus, steering } = world;
  const pos = hero.group.position;
  world.scale = T.MathUtils.damp(world.scale, world.zoom, 10, dt);
  const portrait = size.width < size.height * 0.79;
  world.mapRotation = T.MathUtils.damp(
    world.mapRotation,
    world.mapHeading,
    15,
    dt,
  );
  world.mapScale = T.MathUtils.damp(world.mapScale, world.mapZoom, 10, dt);
  world.pitch = T.MathUtils.damp(world.pitch, world.tilt, 14, dt);
  const map = view === "map";
  const mapYaw = world.mapRotation + (portrait ? 0.84 : 0);
  const press = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const right = press("d", "arrowright") - press("a", "arrowleft");
  const forward = press("w", "arrowup") - press("s", "arrowdown");
  if (!map) steering.steer(right, forward);

  const stride = dt * 1.72;
  let moving = false;
  if (right || forward) {
    // The map keeps screen-relative controls and its own rotation.
    const yaw = map ? mapYaw - Math.atan2(right, forward) : steering.heading;
    const vx = -Math.sin(yaw) * stride;
    const vz = -Math.cos(yaw) * stride;
    hero.facing = yaw + Math.PI;
    if (walkable({ x: pos.x + vx, z: pos.z })) {
      pos.x += vx;
      moving = true;
    }
    if (walkable({ x: pos.x, z: pos.z + vz })) {
      pos.z += vz;
      moving = true;
    }
    if (map) steering.face(hero.facing);
  } else if (!paused) {
    moving = follow(hero, stride);
    if (moving) steering.face(hero.facing);
  }
  if (world.destination && !hero.path.length) {
    hero.facing = Math.atan2(
      world.destination.x - pos.x,
      world.destination.z - pos.z,
    );
    steering.face(hero.facing);
    world.destination = undefined;
  }
  animate(hero, dt, moving ? 1.72 : 0);
  world.conversation.restore();
  wander(world.people, dt, time, pos, chat?.name);
  if (chat) {
    const rep = world.staff[chat.name];
    const portrait = world.conversation.frame(chat, rep, pos, size, dt);
    shop.left.visible = shop.back.visible = true;
    world.room.update(pos, portrait, false, dt);
    hero.group.visible = world.marker.visible = world.goal.visible = false;
    for (const person of world.people) {
      person.group.visible =
        person === rep ||
        distance(person.group.position, portrait.position) > 1.82;
    }
    return portrait;
  }
  world.conversation.leave();
  world.marker.position.set(pos.x, 0.022, pos.z);
  const goal = hero.path[hero.path.length - 1];
  world.goal.visible = !!goal;
  if (goal) world.goal.position.set(goal.x, 0.02, goal.z);
  const walkYaw = steering.advance(dt);
  const angle = map ? mapYaw : walkYaw;
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  shop.left.visible = !map || sin > -0.025;
  shop.back.visible = !map || cos > -0.025;

  world.marker.visible = map;
  const mobile = size.width < 700;

  if (!map) {
    const eye = world.eye;
    const first = view === "first";
    eye.aspect = size.width / size.height;
    eye.fov = (portrait ? 82 : mobile ? 70 : 59) / (first ? world.scale : 1);
    // Camera boom retracts at walls. Transition into the shopper's eye
    // position when there isn't enough space behind the shoulders.
    const shared = friendPositions.length > 0 && !first;
    const shoulder = shared ? 0 : mobile ? 0.24 : 0.62;
    const radius = (shared ? 3.45 : 2.12) / world.scale;
    const bx = radius * sin + shoulder * cos,
      bz = radius * cos - shoulder * sin;
    const limit = (p: number, v: number, min: number, max: number) =>
      v > 0 ? (max - p) / v : v < 0 ? (min - p) / v : 1;
    const crossingX = pos.x + (bx * (depth / 2 - pos.z)) / bz;
    const portal =
      Math.abs(crossingX - entrance.x) < 1.34 &&
      Math.abs(pos.x - entrance.x) < 1.75;
    const doorLimit =
      pos.z > depth / 2 && !portal && bz < 0
        ? (depth / 2 + 0.09 - pos.z) / bz
        : 1;
    const ratio = first
      ? 0
      : clamp(
          Math.min(
            1,
            doorLimit,
            limit(pos.x, bx, -7.81, 8.48),
            limit(pos.z, bz, -4.44, 9.25),
          ),
          0,
          1,
        );
    const visible = radius * ratio > 0.68;
    const pull = visible ? ratio : 0;
    hero.group.visible = visible;
    eye.position.set(
      pos.x + pull * bx,
      1.605 + pull * (0.095 + radius * Math.sin(world.pitch) * 0.66),
      pos.z + pull * bz,
    );
    eye.rotation.set(
      -world.pitch - (shared && !portrait ? 0.1 * pull : 0),
      angle,
      0,
      "YXZ",
    );
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    world.room.update(pos, eye, false, dt);
    for (const visitor of world.people) {
      visitor.group.visible =
        distance(visitor.group.position, eye.position) > 0.49;
    }
    if (labels) {
      labels.style.display = shared ? "block" : "none";
      if (shared)
        positionLabels(labels, eye, world, pos, friendPositions, size);
    }
    return eye;
  }
  if (labels) labels.style.display = "block";
  world.room.update(pos, world.mapCamera, true, dt);
  for (const visitor of world.people) visitor.group.visible = true;
  hero.group.visible = true;
  const camera = world.mapCamera;
  camera.left = -size.width / 2;
  camera.right = size.width / 2;
  camera.top = size.height / 2;
  camera.bottom = -size.height / 2;
  const elevation = portrait ? 0.84 : mobile ? 0.66 : 0.52;
  const w = width * Math.abs(cos) + depth * Math.abs(sin);
  const h =
    (width * Math.abs(sin) + depth * Math.abs(cos)) * Math.sin(elevation) +
    4.12 * Math.cos(elevation);
  const fit = Math.min(
    (size.width - (mobile ? 20 : 80)) / (w + 0.54),
    (size.height - (mobile ? 132 : 112)) / h,
  );
  const followAmount = clamp((world.mapScale - 1) * 1.42, 0, 1);
  focus.set(
    pos.x * followAmount,
    1.62 - followAmount * 0.81,
    pos.z * followAmount,
  );
  camera.position
    .set(sin, Math.tan(elevation), cos)
    .multiplyScalar(33)
    .add(focus);
  camera.lookAt(focus);
  camera.zoom = fit * world.mapScale;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  if (labels) positionLabels(labels, camera, world, pos, friendPositions, size);
  return camera;
}

function positionLabels(
  labels: HTMLDivElement,
  camera: T.OrthographicCamera | T.PerspectiveCamera,
  world: Simulation,
  pos: Point,
  friendPositions: Point[],
  size: { width: number; height: number },
) {
  const map = camera === world.mapCamera;
  labels.classList.toggle("zoomed", map && world.mapScale > 1.08);
  const nodes = labels.children;
  const playerScreen = target.set(pos.x, 1.94, pos.z).project(camera).clone();
  const placed: { x: number; y: number }[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i] as HTMLElement;
    const isPlayer = i >= world.sections.length;
    if (
      !map &&
      (!isPlayer ||
        (i === world.sections.length && distance(pos, camera.position) < 0.68))
    ) {
      node.style.visibility = "hidden";
      continue;
    }
    const p =
      world.sections[i] ??
      friendPositions[i - world.sections.length - 1] ??
      pos;
    target.set(p.x, isPlayer ? 1.94 : 1.72, p.z).project(camera);
    if (
      Math.abs(target.z) > 1 ||
      Math.abs(target.x) > 1 ||
      Math.abs(target.y) > 1
    ) {
      node.style.visibility = "hidden";
      continue;
    }
    const x = ((1 + target.x) * size.width) / 2;
    let y = ((1 - target.y) * size.height) / 2;
    if (isPlayer) {
      // New visitors can share the same spot at the entrance.
      while (
        placed.some(
          (other) => Math.abs(other.x - x) < 114 && Math.abs(other.y - y) < 30,
        )
      )
        y -= 32;
      placed.push({ x, y });
    }
    node.style.transform =
      "translate3d(" + x + "px," + y + "px,0) translate(-50%,-100%)";
    const coversPlayer =
      !isPlayer &&
      Math.abs(target.x - playerScreen.x) * size.width <
        (size.width < 700 ? 72 : 146) &&
      (target.y - playerScreen.y) * size.height < 55 &&
      (target.y - playerScreen.y) * size.height > -3.45 * camera.zoom;
    node.style.visibility = coversPlayer ? "hidden" : "visible";
  }
}

function installEnvironment(
  gl: T.WebGLRenderer,
  scene: T.Scene,
  hdr: T.Texture,
) {
  const generator = new T.PMREMGenerator(gl);
  const env = generator.fromEquirectangular(hdr);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.42;
  generator.dispose();
  return () => {
    scene.environment = null;
    env.dispose();
  };
}

function fitStore(world: Simulation) {
  world.mapScale = world.mapZoom = 1;
}

function Scene({
  friends,
  onNearby,
  store,
  avatar,
  controls,
  labels,
  browse,
  paused,
  view,
  chat,
  signs,
  talk,
}: Props) {
  const { gl, scene } = useThree();
  const assets = useLoader(GLTFLoader, files);
  const hdr = useLoader(HDRLoader, environmentUrl);
  const world = useMemo(() => createWorld(assets, store), [assets, store]);
  const slot = friends[0]?.selfSlot ?? 0;
  const hero = useMemo(
    () => player(assets, avatar, slot),
    [avatar, assets, slot],
  );
  useEffect(() => installEnvironment(gl, scene, hdr), [scene, gl, hdr]);
  useEffect(
    () => () => {
      world.conversation.leave();
    },
    [world],
  );

  const visitorRef = useRef(
    new Map<string, { avatar: Avatar; person: Shopper }>(),
  );
  useEffect(() => {
    const visitors = visitorRef.current;
    for (const [id, entry] of visitors) {
      if (friends.some((f) => f.id === id && f.avatar === entry.avatar))
        continue;
      entry.person.group.removeFromParent();
      entry.person.outfit?.dispose();
      visitors.delete(id);
    }
    for (const friend of friends) {
      if (visitors.has(friend.id)) continue;
      fitStore(world);
      const person = player(assets, friend.avatar, friend.slot);
      person.group.position.set(friend.x, 0, friend.z);
      world.group.add(person.group);
      visitors.set(friend.id, { avatar: friend.avatar, person });
    }
  }, [friends, assets, world]);
  const chatting = !!chat;
  useEffect(() => {
    if (!chatting) return;
    const panel = gl.domElement.closest("main")?.querySelector(".chat-dialog");
    if (!panel) return;
    const resize = new ResizeObserver(([entry]) => {
      world.conversation.panelHeight = entry.contentRect.height;
    });
    resize.observe(panel);
    return () => resize.disconnect();
  }, [chatting, gl, world]);

  useEffect(() => attachShopper(world, hero), [world, hero]);
  useImperativeHandle(controls, () => storeControls(world, hero, view), [
    world,
    hero,
    view,
  ]);
  useEffect(() => {
    if (!paused)
      return bindInput(world, hero, gl.domElement, view, browse, talk);
  }, [gl, view, hero, paused, browse, world, talk]);
  const nearby = useRef<Section | undefined>(undefined);

  useFrame(({ size, clock }, delta) => {
    const camera = update(
      world,
      hero,
      labels.current,
      friends.map(
        (friend) =>
          visitorRef.current.get(friend.id)?.person.group.position ?? friend,
      ),
      paused,
      view,
      size,
      clock.elapsedTime,
      delta,
      chat,
    );
    const section = hero.path.length
      ? undefined
      : world.display.nearby(hero.group.position);
    if (section !== nearby.current) {
      nearby.current = section;
      onNearby(section);
    }
    if (signs.current && !chat)
      positionSigns(
        signs.current,
        world.staff,
        hero.group.position,
        camera,
        size,
        view === "map",
      );
    for (const friend of friends) {
      const actor = visitorRef.current.get(friend.id)?.person;
      if (!actor) continue;
      const pos = actor.group.position;
      const d = distance(pos, friend);
      const dt = Math.min(0.1, delta);
      const amount = Math.min(1, (dt * 2) / Math.max(d, 0.001));
      pos.x += (friend.x - pos.x) * amount;
      pos.z += (friend.z - pos.z) * amount;
      actor.facing = friend.facing;
      actor.group.visible =
        !chat && (view === "map" || distance(pos, camera.position) > 0.75);
      animate(actor, dt, d > 0.02 ? 1.72 : 0);
    }
    gl.render(scene, camera);
  }, 1);
  return (
    <>
      <hemisphereLight args={["#fff7ee", "#e8d8cd", 0.32]} />
      <directionalLight
        position={[11, 3.8, 4.5]}
        intensity={2.7}
        color="#f5f8ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-normalBias={0.016}
        shadow-bias={-0.00018}
        shadow-radius={7}
      />
      <directionalLight
        position={[-5, 7, -4]}
        intensity={0.14}
        color="#fff4f1"
      />
      <pointLight
        position={[0.5, 2.62, 2.3]}
        intensity={2.4}
        distance={6}
        color="#ffe2bb"
      />
      <pointLight
        position={[5.15, 2.87, -2.2]}
        intensity={4.5}
        distance={6}
        color="#ffd8b0"
      />
      <pointLight
        position={[-4.9, 2.69, -0.3]}
        intensity={4.6}
        distance={7}
        color="#ffe8ce"
      />
      <mesh
        visible={view === "map" && !chat}
        rotation-x={-Math.PI / 2}
        position-y={-0.35}
        receiveShadow
      >
        <planeGeometry args={[65, 65]} />
        <shadowMaterial transparent opacity={0.15} />
      </mesh>
      <primitive object={world.group} />
    </>
  );
}

export default function World(props: Props) {
  return (
    <Canvas
      className="store-canvas"
      flat
      onCreated={({ gl }) => {
        gl.toneMapping = T.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.03;
      }}
      shadows={{ type: T.PCFShadowMap }}
      dpr={[1, window.matchMedia("(pointer: coarse)").matches ? 1.25 : 1.5]}
      gl={{ antialias: true, alpha: true }}
      camera={{ near: 0.1, far: 100 }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
