import * as T from "three";
import { advisors, type Advisor, type Chat } from "./advisor";
import { distance, walkable, type Point } from "./layout";
import { presentation } from "./presentation";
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
  panelHeight = 0;
  private active?: Chat;
  private speech = 0;
  private held?: ReturnType<typeof presentation>;
  private anchor: Point = { x: 0, z: 0 };

  restore() {
    this.held?.restore();
  }
  leave() {
    this.held?.dispose();
    this.held = undefined;
    this.active = undefined;
  }

  frame(chat: Chat, rep: Person, shopper: Point, size: Size, dt: number) {
    const pos = rep.group.position;
    if (this.active !== chat) {
      if (this.active?.name !== chat.name)
        this.anchor = portraitPosition(pos, shopper);
      this.active = chat;
      this.speech = 3.8;
    }
    rep.facing = Math.atan2(this.anchor.x - pos.x, this.anchor.z - pos.z);
    this.speech -= dt;
    animate(rep, dt, 0, this.speech > 0);
    const p = chat.product;
    if (
      this.held &&
      (this.held.actor !== rep ||
        this.held.product.id !== p?.id ||
        this.held.product.variantId !== p?.variantId)
    ) {
      this.held.dispose();
      this.held = undefined;
    }
    if (p && !this.held) this.held = presentation(rep, p);
    this.held?.pose(dt);
    const camera = this.camera;
    const { width, height } = size;
    const sheet = width <= 760 && height > 500;
    // Frame the advisor in the visible space beside (or above) the dialogue.
    camera.position.set(this.anchor.x, 1.59, this.anchor.z);
    const panel = sheet ? Math.min(this.panelHeight, height * 0.85) : 0;
    // Leave enough space above either chat sheet for the lowered hand.
    const aim = chat.name === "Kenji" ? 1.43 : 1.34;
    camera.lookAt(pos.x, sheet ? aim : 1.3, pos.z);
    const frameHeight = sheet ? (1.06 * height) / (height - panel) : 1.28;
    camera.fov = T.MathUtils.radToDeg(
      2 * Math.atan(frameHeight / (2 * distance(this.anchor, pos))),
    );
    camera.setViewOffset(
      width,
      height,
      sheet ? 0 : Math.min(410, width * 0.4) / 2 + width * 0.02,
      panel / 2,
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
