import * as T from "three";
import { advisors, type Advisor } from "./advisor";
import { distance, walkable, type Point } from "./layout";
import { animate, type Person } from "./people";

type Staff = Record<Advisor, Person>;
interface Size {
  width: number;
  height: number;
}

export function nearest(staff: Staff, position: Point) {
  return advisors.reduce((best, name) =>
    distance(staff[name].group.position, position) <
    distance(staff[best].group.position, position)
      ? name
      : best,
  );
}

// Prefer the shopper's side of the rep, with room for the camera in an aisle.
function portraitPosition(rep: Point, shopper: Point) {
  const yaw = Math.atan2(shopper.x - rep.x, shopper.z - rep.z);
  for (const radius of [1.54, 1.18, 0.86]) {
    for (const turn of [0, 0.65, -0.65, 1.3, -1.3, 2, -2, Math.PI]) {
      const x = rep.x + radius * Math.sin(yaw + turn);
      const z = rep.z + radius * Math.cos(yaw + turn);
      if (
        walkable({ x, z }) &&
        walkable({ x: (x + rep.x) / 2, z: (z + rep.z) / 2 })
      )
        return { x, z };
    }
  }
  return { x: rep.x, z: rep.z + 0.8 };
}

export class ConversationView {
  camera = new T.PerspectiveCamera(44, 1, 0.04, 100);
  private active?: Advisor;
  private speech = 0;
  private anchor: Point = { x: 0, z: 0 };

  speak() {
    this.speech = 3.8;
  }
  leave() {
    this.active = undefined;
  }

  frame(name: Advisor, rep: Person, shopper: Point, size: Size, dt: number) {
    const pos = rep.group.position;
    if (this.active !== name) {
      this.anchor = portraitPosition(pos, shopper);
      this.active = name;
      this.speak();
    }
    rep.facing = Math.atan2(this.anchor.x - pos.x, this.anchor.z - pos.z);
    this.speech -= dt;
    animate(rep, dt, 0, this.speech > 0);
    const camera = this.camera;
    const { width, height } = size;
    const sheet = width <= 760 && height > 500;
    // Frame the advisor in the visible space beside (or above) the dialogue.
    camera.position.set(this.anchor.x, 1.59, this.anchor.z);
    camera.lookAt(pos.x, sheet ? 1.51 : 1.3, pos.z);
    const frameHeight = sheet ? 1.84 : 1.28;
    camera.fov = T.MathUtils.radToDeg(
      2 * Math.atan(frameHeight / (2 * distance(this.anchor, pos))),
    );
    camera.setViewOffset(
      width,
      height,
      sheet ? 0 : Math.min(410, width * 0.4) / 2 + width * 0.02,
      sheet ? height * 0.305 : 0,
      width,
      height,
    );
    camera.updateMatrixWorld();
    return camera;
  }
}

const screen = new T.Vector3();
export function positionSigns(
  layer: HTMLDivElement,
  staff: Staff,
  shopper: Point,
  camera: T.Camera,
  size: Size,
  map: boolean,
) {
  const closest = nearest(staff, shopper);
  advisors.forEach((name, index) => {
    const button = layer.children[index] as HTMLElement;
    const actor = staff[name].group;
    screen
      .copy(actor.position)
      .setY(name === "Aisha" ? 1.86 : 1.98)
      .project(camera);
    const x = ((1 + screen.x) * size.width) / 2;
    const y = ((1 - screen.y) * size.height) / 2;
    const visible =
      actor.visible &&
      Math.abs(screen.z) < 1 &&
      x > 24 &&
      x < size.width - 24 &&
      y > 102 &&
      y < size.height - 60;
    button.style.visibility = visible ? "visible" : "hidden";
    if (visible) {
      button.classList.toggle(
        "near",
        !map &&
          size.width > 700 &&
          name === closest &&
          distance(actor.position, shopper) < 5.5,
      );
      button.style.transform =
        "translate3d(" + x + "px," + y + "px,0) translate(-50%,-100%)";
    }
  });
}
