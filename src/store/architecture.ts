import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { Model, brass, glow, panel, texture } from "./model";
import { depth, entrance, trees, width } from "./layout";

function polish() {
  // Render the room once at reduced resolution, then scatter the reflection
  // along the polished stone. The underlying tile mesh still receives shadows.
  const mirror = new Reflector(new T.PlaneGeometry(width, depth), {
    textureWidth: 640,
    textureHeight: 384,
    multisample: 0,
    clipBias: 0.0001,
  });
  const surface = mirror.material as T.ShaderMaterial;
  surface.fragmentShader = `
    uniform sampler2D tDiffuse;
    varying vec4 vUv;
    void main(){
      vec2 uv=vUv.xy/vUv.w;
      vec3 color=texture2D(tDiffuse,uv).rgb*4.;
      for(int i=0;i<10;i++){
        float phase=float(i)*2.4;
        vec2 delta=vec2(cos(phase),sin(phase)*2.)*sqrt(float(i)+1.)*.0016;
        color+=texture2D(tDiffuse,uv+delta).rgb;
      }
      gl_FragColor=vec4(color/14.,.16+.12*smoothstep(.0,.46,uv.y));
      #include <colorspace_fragment>
    }
  `;
  surface.transparent = true;
  surface.depthWrite = false;
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = 0.007;
  mirror.renderOrder = -2;
  return mirror;
}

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
  m.box(bronze, 0, 3.35, z, width, 0.43, 0.21);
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
  side.box(bronze, x, 3.3, 0, 0.13, 0.3, depth);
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

export function architecture(ceiling: T.Group, plant: T.Group, brand: string) {
  const shell = new T.Group();
  const facade = storefront();
  const roof = ceiling.clone();
  shell.add(roof, facade.front, facade.side);
  const doors = [slidingDoor(-1, brand), slidingDoor(1, brand)];
  const reflection = polish();
  shell.add(...doors, reflection);
  const greenery = new T.Group();
  trees.forEach(({ x, z }, i) => {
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
  const threshold = new T.Mesh(
    new T.BoxGeometry(2.91, 0.12, 1.94),
    new T.MeshStandardMaterial({ color: "#70564c" }),
  );
  threshold.position.set(entrance.x, -0.06, depth / 2 + 0.94);
  shell.add(threshold);
  let openness = 0;
  function update(pos: T.Vector3, camera: T.Camera, map: boolean, dt: number) {
    roof.visible = !map;
    reflection.visible = !map;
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
  return { shell, greenery, update, reflection };
}

// Local glow baked into the display backs keeps shelf lighting independent of GPU light limits.
export function lightbox(
  m: Model,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
) {
  const map = texture(64, 256, (c) => {
    const light = c.createLinearGradient(0, 0, 0, 256);
    light.addColorStop(0, "#fffef2");
    light.addColorStop(0.08, "#ffefd2");
    light.addColorStop(0.58, "#e8c6a4");
    light.addColorStop(0.91, "#bd876a");
    light.addColorStop(1, "#ffebc9");
    c.fillStyle = light;
    c.fillRect(0, 0, 64, 256);
  });
  panel(m.group, map, x, y, z, w, h);
  m.box(glow, x, y + h / 2, z + 0.01, w, 0.026, 0.035);
}
