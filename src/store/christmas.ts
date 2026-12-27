import * as T from "three";
import { checkout, trees } from "./layout";
import { brass, lacquer, Model, texture, type Finish } from "./model";

export const firPlanter = trees[2];
const cranberry: Finish = ["#922433", lacquer];
const champagne: Finish = ["#ffce80", "metal"];

// Each spray fans out along local Z. Folded tips catch the window light.
function sprayGeometry() {
  const vertices = [];
  for (let i = 0; i < 18; i++) {
    const z = i / 20;
    const spread = 0.27 * (1 - z);
    for (const side of [-1, 1]) {
      const tip = [side * spread, 0.08 + 0.06 * Math.cos(i * 4), z + 0.19];
      vertices.push(
        0,
        0,
        z,
        ...tip,
        side * spread * 0.5,
        0.09,
        z + 0.18,
        0,
        0,
        z,
        side * spread * 0.5,
        0.09,
        z + 0.18,
        0,
        0,
        z + 0.24,
      );
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const needles = sprayGeometry();
const pine = new T.MeshStandardMaterial({
  side: T.DoubleSide,
  roughness: 0.86,
});
const halo = texture(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#fffbea");
  g.addColorStop(0.14, "#ffdf95");
  g.addColorStop(0.28, "#ffad4544");
  g.addColorStop(1, "#ff922000");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
});

function star(m: Model, x: number, y: number, z: number, size: number) {
  for (let i = 0; i < 4; i++) {
    const length = size * (i % 2 ? 0.62 : 1);
    m.oval(
      champagne,
      x,
      y,
      z,
      size * 0.095,
      length,
      size * 0.095,
      (i * Math.PI) / 4,
    );
  }
  m.oval(["#fff1bc", "light"], x, y, z, size * 0.18, size * 0.18, size * 0.18);
}

export function christmas() {
  const m = new Model();
  const { x, z } = firPlanter;
  const lights: number[] = [];
  const sprays: T.Matrix4[] = [];
  const branch = new T.Object3D();
  const random = T.MathUtils.seededRandom;
  random(2512);
  function spray(
    px: number,
    py: number,
    pz: number,
    length: number,
    yaw: number,
    pitch: number,
  ) {
    branch.position.set(px, py, pz);
    branch.rotation.set(pitch, yaw, random() - 0.5, "YXZ");
    branch.scale.setScalar(length);
    branch.updateMatrix();
    sprays.push(branch.matrix.clone());
  }

  m.cyl("#563929", x, 1.74, z, 0.065, 2.42, 0.2);
  const radius = (t: number) => 0.64 * (1 - t) + 0.055;
  for (let i = 0; i < 620; i++) {
    const t = i / 620,
      a = i * 2.4,
      r = radius(t);
    const offset = r * random() * 0.65;
    spray(
      x + Math.sin(a) * offset,
      0.93 + t * 2,
      z + Math.cos(a) * offset,
      (r - offset) * (0.95 + random() * 0.28) + 0.08,
      a,
      0.35 - 0.68 * t + 0.4 * (random() - 0.5),
    );
  }
  for (let i = 0; i < 174; i++) {
    const t = 1 - Math.sqrt((i + 1) / 175),
      a = i * 2.4;
    const r = radius(t) + 0.035;
    const px = x + Math.sin(a) * r,
      py = 0.8 + 2.13 * t,
      pz = z + Math.cos(a) * r;
    if (i % 5 === 0) {
      const d = 0.085 + random() * 0.045;
      m.oval(i % 3 ? champagne : cranberry, px, py, pz, d, d, d);
      m.cyl(brass, px, py + d / 2, pz, 0.014, 0.026);
    } else lights.push(px, py, pz);
  }
  m.cyl(brass, x, 3, z, 0.009, 0.3);
  star(m, x, 3.17, z, 0.39);

  // Two shallow swags sit just below the stone counter edge.
  for (let i = 0; i <= 160; i++) {
    const t = i / 160;
    const px = checkout.x + 3.78 * (t - 0.5),
      py = 0.97 - 0.27 * Math.abs(Math.sin(t * 2 * Math.PI)),
      pz = checkout.z + 0.56;
    spray(
      px,
      py,
      pz,
      0.15 + random() * 0.08,
      (t < 0.5 ? 1 : -1) * (1 + random() * 0.6),
      random() * 1.25 - 0.42,
    );
    if (i % 4 === 0) lights.push(px, py - 0.04 + random() * 0.07, pz + 0.07);
    if (i % 80 === 0) {
      m.oval(cranberry, px, py - 0.07, pz + 0.09, 0.13, 0.13, 0.13);
      m.oval(champagne, px + 0.09, py - 0.03, pz + 0.1, 0.09, 0.09, 0.09);
    }
  }
  for (const [sx, sy, sz, size] of [
    [1.53, 2.74, 1.97, 0.44],
    [1.92, 3.01, 2.04, 0.25],
    [-3.4, 2.62, -1.5, 0.36],
  ]) {
    m.cable(sx, sy, sz, 0, 3.56 - sy, 0);
    star(m, sx, sy, sz, size);
  }
  const foliage = new T.InstancedMesh(needles, pine, sprays.length);
  sprays.forEach((matrix, i) => {
    foliage.setMatrixAt(i, matrix);
    foliage.setColorAt(
      i,
      new T.Color(["#194331", "#34563c", "#153d33", "#446047"][i % 4]),
    );
  });
  foliage.castShadow = foliage.receiveShadow = true;
  const bulbs = new T.BufferGeometry();
  bulbs.setAttribute("position", new T.Float32BufferAttribute(lights, 3));
  m.group.add(
    foliage,
    new T.Points(
      bulbs,
      new T.PointsMaterial({
        map: halo,
        size: 0.26,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  return m.finish();
}
