import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const cube = new T.BoxGeometry();
const round = new RoundedBoxGeometry(1, 1, 1, 2, 0.12);
const globe = new T.SphereGeometry(1, 16, 12);
const tube = new T.CylinderGeometry(1, 1, 1, 24);
const planes = new T.PlaneGeometry();
const matte = new T.MeshStandardMaterial({ roughness: 0.53 });
const metal = new T.MeshStandardMaterial({ roughness: 0.23, metalness: 0.87 });
const luminous = new T.MeshBasicMaterial();
export function surfaceMap(name: string, repeat = 1) {
  const map = new T.TextureLoader().load("/finishes/" + name + ".jpg");
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
export const marble = new T.MeshStandardMaterial({
  map: surfaceMap("marble", 0.78),
  roughness: 0.24,
});
export const wood = new T.MeshStandardMaterial({
  map: surfaceMap("wood"),
  roughness: 0.38,
});
export const lacquer = new T.MeshStandardMaterial({
  roughness: 0.18,
  metalness: 0.16,
});
const geometryCache = new Map<string, T.BufferGeometry>();

function geometry(key: string, factory: () => T.BufferGeometry) {
  if (!geometryCache.has(key)) geometryCache.set(key, factory());
  return geometryCache.get(key)!;
}

export type Finish = string | [string, "metal" | "light" | T.Material];
export const brass: Finish = ["#e1ac69", "metal"];
export const glow: Finish = ["#fffae4", "light"];

// Collect repeated parts (including thousands of small packages) in shared draws.
export class Model {
  group = new T.Group();
  private batches = new Map<
    T.BufferGeometry,
    Map<T.Material, { matrix: T.Matrix4; color: T.Color }[]>
  >();
  private part(
    geo: T.BufferGeometry,
    c: Finish,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const mat =
      typeof c === "string"
        ? matte
        : c[1] === "metal"
          ? metal
          : c[1] === "light"
            ? luminous
            : c[1];
    let batch = this.batches.get(geo);
    if (!batch) {
      batch = new Map();
      this.batches.set(geo, batch);
    }
    const items = batch.get(mat) ?? [];
    const matrix = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(rx, ry, rz, "YXZ"))
      .scale(new T.Vector3(sx, sy, sz))
      .setPosition(x, y, z);
    items.push({
      matrix,
      color: new T.Color(typeof c === "string" ? c : c[0]),
    });
    batch.set(mat, items);
  }
  decal(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    ry = 0,
    rx = 0,
  ) {
    this.part(planes, ["white", mat], x, y, z, w, h, 1, rx, ry);
  }
  box(
    c: Finish,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    soft = false,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    this.part(soft ? round : cube, c, x, y, z, w, h, d, rx, ry, rz);
  }
  oval(
    c: Finish,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    rx = 0,
    ry = 0,
  ) {
    this.part(globe, c, x, y, z, w / 2, h / 2, d / 2, rx, ry, rz);
  }
  cyl(
    c: Finish,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    top = 1,
    rz = 0,
    rx = 0,
  ) {
    const geo =
      top === 1
        ? tube
        : geometry("t" + top, () => new T.CylinderGeometry(top, 1, 1, 20));
    this.part(geo, c, x, y, z, r, h, r, rx, 0, rz);
  }
  // Horizontal slabs with a constant corner radius, also used upright for alcoves.
  slab(
    c: Finish,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
    vertical = false,
  ) {
    const geo = geometry([w, d, r].join("/"), () => {
      const a = w / 2,
        b = d / 2,
        s = new T.Shape();
      s.moveTo(-a + r, -b);
      s.lineTo(a - r, -b);
      s.absarc(a - r, -b + r, r, -Math.PI / 2, 0);
      s.lineTo(a, b - r);
      s.absarc(a - r, b - r, r, 0, Math.PI / 2);
      s.lineTo(-a + r, b);
      s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI);
      s.lineTo(-a, -b + r);
      s.absarc(-a + r, -b + r, r, Math.PI, 1.5 * Math.PI);
      return new T.ExtrudeGeometry(s, {
        depth: 1,
        bevelEnabled: false,
        curveSegments: 8,
      }).translate(0, 0, -0.5);
    });
    this.part(geo, c, x, y, z, 1, 1, h, vertical ? 0 : -Math.PI / 2);
  }
  finish() {
    for (const [geo, batch] of this.batches) {
      for (const [mat, items] of batch) {
        const mesh = new T.InstancedMesh(geo, mat, items.length);
        items.forEach((item, i) => {
          mesh.setMatrixAt(i, item.matrix);
          mesh.setColorAt(i, item.color);
        });
        mesh.castShadow = mat !== luminous && geo !== planes;
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }
    this.batches.clear();
    return this.group;
  }
}

export function texture(
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function panel(
  group: T.Group,
  map: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  horizontal = false,
) {
  const mesh = new T.Mesh(
    planes,
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  mesh.scale.set(w, h, 1);
  mesh.position.set(x, y, z);
  if (horizontal) mesh.rotation.x = -Math.PI / 2;
  group.add(mesh);
  return mesh;
}

export const shade = texture(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#461e0fc4");
  g.addColorStop(0.42, "#50221165");
  g.addColorStop(1, "#53281300");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
});
export function shadow(
  group: T.Group,
  x: number,
  z: number,
  w: number,
  d: number,
  opacity = 0.55,
  y = 0.012,
) {
  const mesh = panel(group, shade, x, y, z, w, d, true);
  mesh.material.opacity = opacity;
  return mesh;
}
