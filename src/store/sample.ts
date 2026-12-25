import * as T from "three";
import { packageModel, productPhoto } from "./interior";
import type { Product } from "./layout";
import { brass, Model } from "./model";

// Use the catalog photo as a projected label on a solid of revolution.
// Only single, centered items on white can supply a useful profile.
const boxed = /kit|quad|mascara|lip therapy/i;
function turnedPackage(map: T.Texture, product: Product) {
  if (boxed.test(product.name)) return;
  const side = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(map.image as HTMLImageElement, 0, 0, side, side);
  const pixels = ctx.getImageData(0, 0, side, side).data;
  const rows: { y: number; radius: number }[] = [];
  for (let y = 0; y < side; y += 2) {
    let left = side,
      right = 0;
    for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4;
      if (
        pixels[i + 3] < 128 ||
        Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) > 208
      )
        continue;
      left = Math.min(left, x);
      right = x;
    }
    // Ignore corner badges and the faint reflection beneath the bottle.
    if (Math.abs(left + right - side) > 20 || right - left < 6) continue;
    rows.push({ y, radius: (right - left) / 2 });
  }
  if (rows.length < 20) return;
  const top = rows[0].y,
    bottom = rows[rows.length - 1].y;
  const radius = Math.max(...rows.map((r) => r.radius));
  if (radius > 116 || bottom - top < radius * 1.4) return;
  const scale = Math.min(
    0.061 / radius,
    (product.size === "50 mL" ? 0.157 : 0.215) / (bottom - top),
  );
  const points = rows
    .reverse()
    .map(
      ({ y, radius }) => new T.Vector2(radius * scale, (bottom - y) * scale),
    );
  points.unshift(new T.Vector2(0, 0));
  points.push(new T.Vector2(0, (bottom - top) * scale));
  const geometry = new T.LatheGeometry(points, 32);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(
      i,
      0.5 + (position.getX(i) * 0.95) / (side * scale),
      1 - (bottom - position.getY(i) / scale) / side,
    );
  }
  const material = new T.MeshStandardMaterial({ map, roughness: 0.46 });
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = true;
  return mesh;
}

// Irregular products and sets are presented in a retail carton.
function carton(map: T.Texture) {
  const model = new Model();
  const front = new T.MeshBasicMaterial({ map });
  model.box("#fffaf5", 0, 0.077, 0, 0.116, 0.154, 0.055, true);
  model.box(brass, 0, 0.015, 0, 0.117, 0.004, 0.056);
  model.decal(front, 0, 0.085, 0.028, 0.11, 0.11);
  const box = model.finish();
  box.rotation.y = -0.2;
  return { box, front };
}

export function sample(product: Product) {
  const group = new T.Group();
  const fallback = new Model();
  const hold = /brush/i.test(product.name)
    ? "brush"
    : boxed.test(product.name) ||
        product.shape === "jar" ||
        product.shape === "perfume" ||
        (product.category === "Wellness" && !/elixir/i.test(product.name))
      ? "palm"
      : "bottle";
  if (hold === "brush") {
    fallback.cyl("#292325", 0, 0.079, 0, 0.009, 0.158);
    fallback.cyl(brass, 0, 0.153, 0, 0.012, 0.038);
    fallback.oval("#b68f73", 0, 0.18, 0, 0.04, 0.054, 0.04);
  } else
    packageModel(
      fallback,
      product,
      0,
      0,
      0,
      product.shape === "jar" ? 0.67 : 0.72,
    );
  group.add(fallback.finish());
  let disposed = false;
  let release: (() => void) | undefined;
  function clear() {
    group.traverse((mesh) => {
      if (mesh instanceof T.InstancedMesh) mesh.dispose();
    });
    group.clear();
  }
  if (product.image) {
    productPhoto(product.image)
      .then((map) => {
        if (disposed) return;
        const mesh = turnedPackage(map, product);
        clear();
        if (mesh) {
          group.add(mesh);
          release = () => {
            mesh.geometry.dispose();
            mesh.material.dispose();
          };
        } else {
          const { box, front } = carton(map);
          group.add(box);
          release = () => front.dispose();
        }
      })
      .catch(() => {
        /* Keep the shelf model when a photo cannot be read. */
      });
  }
  return {
    group,
    hold,
    dispose() {
      disposed = true;
      group.removeFromParent();
      clear();
      release?.();
    },
  };
}
