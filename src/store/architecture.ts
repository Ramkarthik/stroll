import * as T from "three";

import { christmas, firPlanter } from "./christmas";
import { Model, wood, brass, glow, panel, texture } from "./model";
import { depth, entrance, trees, width } from "./layout";

function glass(w: number, h: number) {
  return new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({
      color: "#c6e4e7",
      roughness: 0.07,
      metalness: 0.48,
      opacity: 0.128,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
}
const bronze = "#43302a",
  doorWidth = 1.46;
function slidingDoor(sign: number, brand: string) {
  const m = new Model();
  for (const side of [-1, 1]) {
    m.box(brass, (side * doorWidth) / 2, 1.58, 0, 0.034, 3.16, 0.054);
    m.box(bronze, 0, 1.58 + 1.55 * side, 0, doorWidth, 0.05, 0.072);
  }
  const pane = glass(doorWidth, 3.1);
  pane.position.y = 1.58;
  m.group.add(pane);
  const frosting = texture(512, 80, (c) => {
    c.textAlign = "center";
    c.font = "34px Georgia";
    c.letterSpacing = "9px";
    c.fillStyle = "#ffffffce";
    c.fillText(brand, 256, 52, 480);
    c.fillRect(0, 4, 512, 2);
    c.fillRect(0, 74, 512, 2);
  });
  const logo = panel(m.group, frosting, 0, 1.39, -0.01, doorWidth, 0.21);
  logo.rotation.y = Math.PI;
  const group = m.finish();
  group.position.set(entrance.x + (sign * doorWidth) / 2, 0, depth / 2);
  return group;
}

function storefront() {
  const m = new Model();
  const z = depth / 2 + 0.08;
  for (const [start, end] of [
    [-width / 2, entrance.x - doorWidth],
    [entrance.x + doorWidth, width / 2],
  ]) {
    const count = Math.ceil((end - start) / 2.4);
    for (let i = 0; i <= count; i++)
      m.box(
        bronze,
        start + (i * (end - start)) / count,
        1.77,
        z,
        0.055,
        3.54,
        0.136,
      );
    m.box(bronze, (start + end) / 2, 0.08, z, end - start, 0.16, 0.16);
    const pane = glass(end - start, 3.16);
    pane.position.set((start + end) / 2, 1.58, z);
    m.group.add(pane);
  }
  m.box(bronze, 0, 3.4, z, width, 0.54, 0.21);
  m.box(brass, 0, 3.13, z, width, 0.036, 0.22);
  const front = m.finish();
  const side = new Model();
  for (let row = 0; row < 6; row++) {
    for (let i = -13; i < 13; i++) {
      side.box(
        (i + row) % 3 === 0 ? "#83766b" : "#8e8177",
        i * 0.946 + (row % 2) * 0.473,
        -0.067,
        z + row * 0.546 + 0.195,
        0.938,
        0.117,
        0.539,
      );
    }
  }
  for (let i = 0; i < 26; i++)
    side.box("#56403c", entrance.x, 0.007, 5.7 + i * 0.043, 2.95, 0.016, 0.035);
  const x = width / 2;
  for (let i = -2; i <= 2; i++) {
    const pane = glass(2.16, 3.65);
    pane.position.set(x, 1.825, i * 2.16);
    pane.rotation.y = -Math.PI / 2;
    side.group.add(pane);
    side.box(bronze, x, 1.82, i * 2.16 - 1.08, 0.15, 3.64, 0.054);
  }
  side.box(bronze, x, 0.095, 0, 0.17, 0.19, depth);
  side.box(brass, x, 3.12, 0, 0.146, 0.034, depth);
  side.box(bronze, x, 3.4, 0, 0.13, 0.54, depth);
  const street = new T.Texture();
  // Keep the panorama within the texture limit of lower-memory phones.
  new T.ImageBitmapLoader()
    .setOptions({
      imageOrientation: "flipY",
      resizeWidth: 4096,
      resizeHeight: 2048,
    })
    .load("/finishes/street.jpg", (image) => {
      street.image = image;
      street.needsUpdate = true;
    });
  street.colorSpace = T.SRGBColorSpace;
  const exterior = new T.Mesh(
    new T.SphereGeometry(43, 64, 32),
    new T.MeshBasicMaterial({
      map: street,
      side: T.BackSide,
      color: new T.Color(2.35, 2.4, 2.5),
    }),
  );
  exterior.position.y = 1.55;
  side.group.add(exterior);
  return { front, side: side.finish() };
}

function timberCeiling() {
  const m = new Model();
  const plaster = "#fff6e7";
  m.box(plaster, 0, 3.78, 0, width, 0.24, depth);
  m.slab(diffuser, 0, 3.636, 0, 12.97, 0.086, 6.98, 0.84);
  m.slab("#281a11", 0, 3.59, 0, 12.48, 0.06, 6.48, 0.75);
  // Trim each batten to the radiused corners of the recessed panel.
  for (let i = -62; i <= 62; i++) {
    const x = i * 0.1;
    const edge = Math.max(0, Math.abs(x) - 5.49);
    const length = 4.98 + 2 * Math.sqrt(0.75 ** 2 - edge ** 2);
    m.box(
      [["#cfdae1", "#d6e0e9", "#c6d2d9"][Math.abs(i) % 3], wood],
      x,
      3.554,
      0,
      0.076,
      0.052,
      length,
    );
  }
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i++) {
      m.cyl(brass, i * 1.53, 3.645, side * 4.79, 0.075, 0.034);
      m.cyl(glow, i * 1.53, 3.625, side * 4.79, 0.062, 0.015);
    }
    for (const offset of [7.78, 7.86])
      m.box("#493e35", side * offset, 3.649, 0, 0.03, 0.03, 8.6);
  }
  for (const [x, z] of [
    [-4.9, 2.45],
    [0.3, 2.45],
    [-4.9, -1.65],
    [0.3, -1.65],
  ]) {
    m.cyl(brass, x, 3.5, z, 0.15, 0.06);
    for (const [offset, y, r] of [
      [-0.37, 2.73, 0.56],
      [0.41, 2.94, 0.49],
    ]) {
      m.pendant(brass, x + offset, y, z, r, 0.033, 0.027);
      m.pendant(diffuser, x + offset, y - 0.027, z, r, 0.025, 0.004);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const dx = offset + Math.sin(a) * r,
          dz = Math.cos(a) * r;
        const dy = 3.48 - y;
        m.cable(x, 3.48, z, dx, -dy, dz);
      }
    }
  }
  for (let i = -4; i <= 4; i++) {
    for (const z of [-2.98, 2.98]) {
      m.cyl(brass, i * 1.4, 3.525, z, 0.054, 0.014);
      m.cyl(diffuser, i * 1.4, 3.516, z, 0.039, 0.006);
    }
  }
  return m.finish();
}

export function architecture(plant: T.Group, brand: string) {
  const shell = new T.Group();
  const facade = storefront();
  const roof = timberCeiling();
  shell.add(roof, facade.front, facade.side);
  const doors = [slidingDoor(-1, brand), slidingDoor(1, brand)];
  shell.add(...doors);
  const greenery = new T.Group();
  greenery.add(christmas());
  trees.forEach((planter, i) => {
    if (planter === firPlanter) return;
    const { x, z } = planter;
    const leaves = plant.clone();
    leaves.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    leaves.position.set(x, 0.61, z);
    leaves.rotation.y = i * 1.94;
    leaves.scale.setScalar(i === 0 ? 1.17 : 0.93);
    greenery.add(leaves);
  });
  // Reuse the leaf meshes in a vertical garden with a single draw per material.
  plant.updateMatrixWorld();
  const placement = new T.Object3D();
  plant.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    const leaves = new T.InstancedMesh(part.geometry, part.material, 24);
    for (let i = 0; i < leaves.count; i++) {
      const row = Math.floor(i / 4);
      placement.position.set(
        -4.02 + ((i % 4) - 1.5) * 0.49,
        0.43 + row * 0.47,
        -depth / 2 + 0.41,
      );
      placement.rotation.set(0.25, 2.4 * i, 0.25 * Math.sin(i * 3.7));
      placement.scale.setScalar(0.54 + 0.07 * Math.sin(i * 1.3));
      placement.updateMatrix();
      leaves.setMatrixAt(i, placement.matrix.multiply(part.matrixWorld));
      leaves.setColorAt(i, new T.Color().setScalar(0.54 + (0.4 * (i % 4)) / 3));
    }
    leaves.receiveShadow = true;
    greenery.add(leaves);
  });
  const threshold = new T.Mesh(
    new T.BoxGeometry(2.91, 0.12, 1.94),
    new T.MeshStandardMaterial({ color: "#70564c" }),
  );
  threshold.position.set(entrance.x, -0.06, depth / 2 + 0.94);
  shell.add(threshold);
  let openness = 0;
  function update(pos: T.Vector3, camera: T.Camera, map: boolean, dt: number) {
    roof.visible = !map;
    // Cut away only the facade between the shoulder camera and the player.
    const cutaway = pos.z <= depth / 2 && camera.position.z > depth / 2 - 0.28;
    facade.front.visible = !map && !cutaway;
    facade.side.visible = !map;
    // Keep an entry mat visible for shoppers standing in the vestibule on the map.
    threshold.visible = map && pos.z > depth / 2;

    const closeToDoor = Math.abs(pos.x - entrance.x) < 2 && pos.z > 3.37;
    openness = T.MathUtils.damp(openness, closeToDoor ? 1 : 0, 5.2, dt);
    doors.forEach((door, i) => {
      door.position.x =
        entrance.x + (i === 0 ? -1 : 1) * doorWidth * (0.5 + openness);
      door.visible = !map && !cutaway;
    });
  }
  return { shell, greenery, update };
}

// Bake one strip's falloff and jamb occlusion for all shelf recesses.
// Use a light map so the backing still receives cast shadows and reflections.
const wash = texture(512, 128, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "#fffbe6");
  g.addColorStop(0.13, "#ffe7c2");
  g.addColorStop(0.48, "#ad957b");
  g.addColorStop(0.87, "#846951");
  g.addColorStop(1, "#402911");
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 128);
  const edges = c.createLinearGradient(0, 0, 512, 0);
  for (const t of [0, 1]) {
    edges.addColorStop(t, "#180e06d0");
    edges.addColorStop(0.06 + 0.88 * t, "#180e0600");
  }
  c.fillStyle = edges;
  c.fillRect(0, 0, 512, 128);
});
const backing = new T.MeshStandardMaterial({
  color: "#a78d74",
  lightMap: wash,
  lightMapIntensity: 9,
  roughness: 0.83,
});
const diffuser: [string, T.Material] = [
  "#fff4d8",
  new T.MeshStandardMaterial({
    emissive: new T.Color(4, 2.65, 1.34),
  }),
];
export function lightbox(
  m: Model,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
) {
  m.decal(backing, x, y, z, w, h);
  m.box(diffuser, x, y + h / 2 - 0.029, z + 0.11, w, 0.013, 0.039);
  m.box(brass, x, y + h / 2 - 0.025, z + 0.37, w, 0.009, 0.029);
}
