import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const cube = new T.BoxGeometry();
const round = new RoundedBoxGeometry(1, 1, 1, 2, 0.12);
const globe = new T.SphereGeometry(1, 16, 12);
const tube = new T.CylinderGeometry(1, 1, 1, 24);
const planes = new T.PlaneGeometry();
const matte = new T.MeshStandardMaterial({ roughness: 0.53 });
const metal = new T.MeshPhysicalMaterial({
  roughness: 0.32,
  metalness: 0.94,
  anisotropy: 0.54,
});
const luminous = new T.MeshBasicMaterial();
function pbr(name: string, relief: number, roughness: number) {
  function load(suffix: string) {
    const map = new T.TextureLoader().load(
      "/finishes/" + name + "_" + suffix + ".jpg",
    );
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  }
  const map = load("diff");
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({
    map,
    normalMap: load("nor_gl"),
    normalScale: new T.Vector2(relief, relief),
    roughnessMap: load("rough"),
    roughness,
  });
}
export const marble = pbr("ivory", 0.22, 0.85);
const limestone = pbr("limestone", 0.38, 1);
export const wood = pbr("teak", 0.55, 0.96);

// Project the metre-square veneer in part space before instancing. Grain runs
// along the longest axis, with a different cut for each door, slat and reed.
const projectTeak: T.Material["onBeforeCompile"] = (shader) => {
  shader.vertexShader = shader.vertexShader.replace(
    "#include <uv_vertex>",
    `
    #include <uv_vertex>
    #ifdef USE_INSTANCING
      vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 p=position*size;
      vec2 grain;
      if(size.y>.5 && size.z<1.){
        grain=vec2(p.y,abs(normal.x)>.7?p.z:p.x);
      }else if(size.z>size.x){
        grain=vec2(p.z,abs(normal.y)>.7?p.x:p.y);
      }else{
        grain=vec2(p.x,abs(normal.y)>.7?p.z:p.y);
      }
      grain+=mat2(.91,1.19,.71,.83)*instanceMatrix[3].xz;
      vMapUv=vNormalMapUv=vRoughnessMapUv=grain;
    #endif
  `,
  );
};
wood.onBeforeCompile = projectTeak;
export const header = wood.clone();
header.onBeforeCompile = projectTeak;
marble.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    `
    #include <map_fragment>
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.83,.75),.68);
  `,
  );
};
export function honedStone() {
  const stone = limestone.clone();
  stone.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
    #include <map_fragment>
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.53,.44),.55);
  `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `
    #include <roughnessmap_fragment>
    roughnessFactor=.62+.26*roughnessFactor;
  `,
    );
  };
  return stone;
}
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
export const brass: Finish = ["#e6bf84", "metal"];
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
    // Cut a consistent 3 mm edge on cabinet doors and horizontal shelves.
    // Retain instancing for the hundreds of ceiling slats and small packages.
    if (
      typeof c !== "string" &&
      (c[1] === wood || c[1] === marble) &&
      w > 0.55 &&
      h < 0.7 &&
      d > 0.02 &&
      d < 0.5
    ) {
      const board = geometry(["board", w, h, d].join("/"), () =>
        new RoundedBoxGeometry(w, h, d, 1, 0.003).scale(1 / w, 1 / h, 1 / d),
      );
      this.part(board, c, x, y, z, w, h, d, rx, ry, rz);
      return;
    }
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
  pendant(
    c: Finish,
    x: number,
    y: number,
    z: number,
    r: number,
    halfWidth: number,
    halfHeight: number,
  ) {
    // Flat brass channel with rolled edges around a recessed diffuser.
    const geo = geometry(
      ["pendant", r, halfWidth, halfHeight].join("/"),
      () => {
        const crossSection = new T.Shape();
        const w = halfWidth,
          h = halfHeight,
          b = 0.002;
        crossSection.moveTo(r + w, -h + b);
        crossSection.lineTo(r + w, h - b);
        crossSection.absarc(r + w - b, h - b, b, 0, Math.PI / 2);
        crossSection.absarc(r - w + b, h - b, b, Math.PI / 2, Math.PI);
        crossSection.absarc(r - w + b, -h + b, b, Math.PI, Math.PI * 1.5);
        crossSection.absarc(r + w - b, -h + b, b, Math.PI * 1.5, 2 * Math.PI);
        return new T.LatheGeometry(crossSection.getPoints(2), 96);
      },
    );
    this.part(geo, c, x, y, z, 1, 1, 1);
  }
  cable(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    const length = Math.hypot(dx, dy, dz);
    this.part(
      tube,
      brass,
      x + dx / 2,
      y + dy / 2,
      z + dz / 2,
      0.003,
      length,
      0.003,
      Math.acos(dy / length),
      Math.atan2(dx, dz),
    );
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
    const bevel = Math.min(0.006, h * 0.18, r * 0.24);
    const geo = geometry([w, h, d, r].join("/"), () => {
      const a = w / 2 - bevel,
        b = d / 2 - bevel,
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
        depth: h - 2 * bevel,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 3,
        curveSegments: 8,
      }).translate(0, 0, bevel - h / 2);
    });
    this.part(geo, c, x, y, z, 1, 1, 1, vertical ? 0 : -Math.PI / 2);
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
  g.addColorStop(0, "#241c15c4");
  g.addColorStop(0.42, "#312a2365");
  g.addColorStop(1, "#312a2300");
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
