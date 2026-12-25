import * as T from "three";
import {
  checkout,
  columnOffset,
  depth,
  sections,
  trees,
  width,
  type Product,
  type Section,
} from "./layout";
import { displayStock, type Storefront } from "./catalog";
import { lightbox } from "./architecture";
import {
  Model,
  brass,
  glow,
  panel,
  shade,
  shadow,
  texture,
  marble,
  wood,
  lacquer,
  surfaceMap,
  type Finish,
} from "./model";

const ivory: Finish = ["#fff9f4", marble],
  clay: Finish = ["#642a38", lacquer],
  ash: Finish = ["#fff3ed", wood],
  rose = "#da9e91";
const contact = new T.MeshBasicMaterial({
  map: shade,
  depthWrite: false,
  transparent: true,
  opacity: 0.8,
});
const tags = new Map<string, T.Material>();
function tag(p: Product, price = false) {
  const key = [p.id, price, p.price, p.image].join("/");
  if (!tags.has(key)) {
    const map = texture(384, price ? 118 : 320, (c) => {
      c.fillStyle = "#fff9ef";
      c.fillRect(0, 0, 384, 320);
      c.textAlign = "center";
      c.fillStyle = "#3c201c";
      if (price) {
        c.font = "bold 26px sans-serif";
        c.fillText(p.name, 192, 44, 360);
        c.font = "33px Georgia";
        c.fillText("$" + p.price, 192, 92);
      } else {
        c.font = "62px Georgia";
        c.fillText(p.variants ? "OSMOSIS" : "LUMIÈRE", 192, 102, 353);
        c.font = "30px Georgia";
        c.fillText(p.name, 192, 188, 352);
        c.font = "21px sans-serif";
        c.fillText(p.size, 192, 264);
      }
    });
    tags.set(key, new T.MeshStandardMaterial({ map, roughness: 0.61 }));
  }
  return tags.get(key)!;
}
const half = Math.PI / 2;
const demoBays: { name: Section; x: number; left: boolean }[] = [
  { name: "Makeup", x: -3.37, left: true },
  { name: "Skincare", x: 0, left: true },
  { name: "Skincare", x: 3.37, left: true },
  { name: "Skincare", x: -6.57, left: false },
  { name: "Haircare", x: -1.45, left: false },
  { name: "Fragrance", x: 1.33, left: false },
];

function lettering(
  group: T.Group,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color: string,
) {
  const map = texture(1024, 160, (ctx) => {
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "116px Georgia,serif";
    ctx.letterSpacing = "12px";
    ctx.fillText(text, 520, 85, 970);
  });
  panel(group, map, x, y, z, w, h);
}

export function packageModel(
  m: Model,
  p: Product,
  x: number,
  y: number,
  z: number,
  s: number,
  boxed = false,
) {
  const c: Finish = [p.color, lacquer];
  const footprint =
    (p.shape === "jar" ? 0.248 : p.shape === "lip" ? 0.124 : 0.21) * s;
  m.decal(contact, x, y + 0.001, z, footprint, footprint, 0, -half);
  if (boxed) {
    m.box(c, x, y + 0.12 * s, z, 0.112 * s, 0.24 * s, 0.115 * s);
    m.box(
      ivory,
      x,
      y + 0.14 * s,
      z + 0.058 * s,
      0.068 * s,
      0.06 * s,
      0.004 * s,
    );
    m.box(brass, x, y + 0.025 * s, z, 0.114 * s, 0.014 * s, 0.117 * s);
    m.decal(tag(p), x, y + 0.14 * s, z + 0.061 * s, 0.079 * s, 0.068 * s);
    return;
  }
  const jar = p.shape === "jar",
    scent = p.shape === "perfume",
    lip = p.shape === "lip";
  const r = (jar ? 0.088 : scent ? 0.07 : lip ? 0.036 : 0.054) * s;
  const h =
    (jar
      ? 0.079
      : scent
        ? 0.125
        : lip
          ? 0.105
          : p.shape === "pump"
            ? 0.224
            : 0.167) * s;
  const cap = jar || lip ? r : r * 0.63;
  if (scent) {
    m.box(c, x, y + h / 2, z, 2 * r, h, 1.55 * r, true);
    m.box(
      ["#ffeece", lacquer],
      x,
      y + 0.012 * s,
      z,
      1.97 * r,
      0.019 * s,
      1.53 * r,
      true,
    );
    m.cyl(brass, x, y + h + 0.016 * s, z, cap + 0.004, 0.006 * s);
  } else m.cyl(lip ? "#41212a" : c, x, y + h / 2, z, r, h);
  m.cyl(brass, x, y + h + 0.009 * s, z, cap, 0.018 * s);
  if (lip) {
    m.cyl(brass, x, y + h + 0.035 * s, z, r * 0.8, 0.055 * s);
    m.cyl(c, x, y + h + 0.083 * s, z, r * 0.72, 0.06 * s);
    m.oval(c, x, y + h + 0.11 * s, z, r * 1.45, 0.033 * s, r * 1.45, 0.46);
  } else {
    const top = jar ? 0.04 : 0.062;
    m.cyl(
      scent ? "#35262a" : jar || p.shape === "pump" ? ivory : brass,
      x,
      y + h + (0.018 + top / 2) * s,
      z,
      cap,
      top * s,
    );
    if (p.shape === "pump")
      m.box(
        "#5a4236",
        x + 0.021 * s,
        y + h + 0.088 * s,
        z,
        0.08 * s,
        0.018 * s,
        0.032 * s,
      );
    if (p.shape === "dropper")
      m.oval(ivory, x, y + h + 0.095 * s, z, 0.044 * s, 0.075 * s, 0.044 * s);
    for (const side of [-1, 1])
      m.decal(
        tag(p),
        x,
        y + h * 0.53,
        z + side * (r * (scent ? 0.785 : 1.01)),
        r * 1.34,
        h * 0.62,
        side < 0 ? Math.PI : 0,
      );
  }
}

function bay(
  m: Model,
  x: number,
  w: number,
  name: Section,
  arch: boolean,
  products: Product[],
  testers: Tester[],
) {
  if (arch) {
    for (const [i, col] of [brass, glow, "#edbfab"].entries()) {
      m.slab(
        col,
        x,
        1.59,
        0.16 + i * 0.036,
        w - i * 0.095,
        0.12,
        3.58 - i * 0.095,
        (w - 0.1 - i * 0.095) / 2,
        true,
      );
    }
  } else {
    m.box(ash, x, 1.63, 0.15, w, 3.01, 0.24);
    m.box("#f4cdb0", x, 1.62, 0.29, w - 0.12, 2.9, 0.07);
    for (const side of [-1, 1])
      m.box(ash, x + side * (w / 2 - 0.035), 1.64, 0.38, 0.07, 2.98, 0.48);
    m.box(ash, x, 3.11, 0.39, w, 0.09, 0.56);
  }
  const shelfWidth = w - 0.21;
  m.box(ash, x, 0.39, 0.38, w - 0.08, 0.75, 0.64);
  for (let i = 0; i < 4; i++) {
    m.box(
      ash,
      x + ((i - 1.5) * (w - 0.08)) / 4,
      0.42,
      0.71,
      (w - 0.08) / 4 - 0.014,
      0.62,
      0.036,
    );
    m.box(
      brass,
      x + ((i - 1.5) * (w - 0.08)) / 4,
      0.66,
      0.744,
      0.16,
      0.024,
      0.035,
    );
  }
  for (let row = 0; row < 4; row++) {
    const y = 0.79 + row * 0.52;
    const span = shelfWidth - (row === 3 && arch ? 0.13 : 0);
    lightbox(
      m,
      x,
      y + (row === 3 ? 0.187 : 0.255),
      0.36,
      span - 0.025,
      row === 3 ? 0.359 : 0.486,
    );
    m.box(ivory, x, y, 0.48, span, 0.067, 0.52);
    m.box(brass, x, y - 0.009, 0.75, span, 0.028, 0.014);
    m.box(glow, x, y + 0.055, 0.345, span - 0.035, 0.048, 0.09);
    if (row < 3) m.box(glow, x, y + 0.454, 0.34, span - 0.03, 0.059, 0.083);
    const spacing = span / 4;
    for (let i = 0; i < 4; i++) {
      if (!products.length) break;
      const p = products[(i + row * 4) % products.length];
      const center = x + (i - 1.5) * spacing;
      const boxed = (row + i) % 2 === 0;
      const offset = spacing * 0.35;
      for (const side of [-1, 1]) {
        packageModel(
          m,
          p,
          center + side * offset,
          y + 0.034,
          0.567,
          0.98,
          boxed,
        );
      }
      if (p.image) {
        const card = Math.min(0.26, spacing * 0.42);
        m.box(brass, center, y + 0.17, 0.57, card + 0.012, 0.272, 0.024);
        m.decal(photoCard(p), center, y + 0.17, 0.584, card, card);
      } else {
        packageModel(m, p, center, y + 0.034, 0.567, 0.98, boxed);
      }
      m.decal(tag(p, true), center, y - 0.012, 0.76, 0.31, 0.095);
      testers.push({
        section: p.category as Section,
        product: p,
        box: new T.Box3().setFromCenterAndSize(
          new T.Vector3(center, y + 0.155, 0.622),
          new T.Vector3(spacing - 0.01, 0.434, 0.29),
        ),
      });
    }
  }
  lettering(m.group, name.toUpperCase(), x, 2.9, 0.374, 1.84, 0.25, "#613b2d");
}
function wall(
  left: boolean,
  store: Storefront,
  bays: typeof demoBays,
  allTesters: Tester[],
) {
  const testers: Tester[] = [];
  const m = new Model();
  const w = left ? depth : width;
  m.box("#f3deca", 0, 1.84, 0, w, 3.68, 0.32);
  m.box("#c28f74", 0, 0.095, 0.19, w, 0.19, 0.11);
  m.box("#e5bfa7", 0, 3.63, 0.07, w + 0.08, 0.13, 0.55);
  m.box(brass, 0, 3.55, 0.24, w, 0.034, 0.13);
  m.box(glow, 0, 3.51, 0.245, w, 0.046, 0.115);
  for (const b of bays.filter((b) => b.left === left))
    bay(
      m,
      b.x,
      left ? 2.99 : 2.65,
      b.name,
      left,
      displayStock(store, b.name),
      testers,
    );
  if (!left) {
    // A lightbox between the wall displays and a ribbed plaster feature behind the till.
    m.box(brass, -4.02, 1.82, 0.2, 2.2, 3.19, 0.16);
    m.box(glow, -4.02, 1.82, 0.292, 2.12, 3.11, 0.04);
    const ad = new T.TextureLoader().load("/beauty.jpg");
    ad.colorSpace = T.SRGBColorSpace;
    panel(m.group, ad, -4.02, 1.82, 0.316, 2.01, 3.015);
    m.box(
      store.campaign?.accent ?? "#612139",
      5.74,
      1.8,
      0.185,
      5.99,
      3.47,
      0.06,
    );
    for (let i = 0; i < 62; i++) {
      const x = 2.83 + i * 0.096;
      if (x < 3.59 || x > 7.67) m.cyl(ash, x, 1.8, 0.21, 0.044, 3.41);
    }
    const campaign = store.campaign;
    if (campaign?.banner) {
      const banner = new T.TextureLoader().load(campaign.banner);
      banner.colorSpace = T.SRGBColorSpace;
      m.box(campaign.trim, 5.63, 2.39, 0.27, 4.05, 1.32, 0.04);
      panel(m.group, banner, 5.63, 2.39, 0.3, 3.99, 1.26);
      lettering(
        m.group,
        campaign.title,
        5.63,
        2.38,
        0.32,
        3.55,
        0.32,
        "#fff9e8",
      );
      lettering(m.group, store.brand, 5.63, 1.53, 0.27, 1.66, 0.27, "#fff9e8");
    } else {
      lettering(m.group, store.brand, 5.63, 2.35, 0.259, 3.91, 0.67, "#fff9e8");
      lettering(m.group, "BEAUTY", 5.63, 1.87, 0.253, 1.44, 0.22, "#fff9e8");
    }
    for (const x of [3.64, 7.89]) {
      m.cyl(brass, x, 3.44, 1.22, 0.024, 2.1, 1, 0, half);
      m.cyl(brass, x, 3.13, 2.24, 0.019, 0.66);
      m.cyl(brass, x, 2.864, 2.24, 0.083, 0.13);
      m.oval(glow, x, 2.64, 2.24, 0.46, 0.46, 0.46);
    }
  }
  const group = m.finish();
  if (left) {
    group.rotation.y = half;
    group.position.x = -width / 2;
  } else group.position.z = -depth / 2;
  // Shelf packages are laid out in wall-local space, unlike the islands.
  group.updateMatrix();
  for (const tester of testers) {
    tester.box.applyMatrix4(group.matrix);
    tester.wall = group;
    allTesters.push(tester);
  }
  return group;
}

function floor() {
  const m = new Model();
  m.box("#ad7f69", 0, -0.235, 0, width - 0.15, 0.21, depth - 0.15);
  m.box("#e2c8b2", 0, -0.105, 0, width + 0.28, 0.21, depth + 0.28);
  m.box(brass, 0, -0.18, 0, width + 0.293, 0.02, depth + 0.29);
  const map = texture(2048, 1280, (ctx) => {
    // Honed stone tiles with subtle tonal variation and contact shading.
    let seed = 1;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    ctx.fillStyle = "#452b21";
    ctx.fillRect(0, 0, 2048, 1280);
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 10; j++) {
        ctx.fillStyle = "hsl(31,46%," + (85 + rand() * 4) + "%)";
        ctx.fillRect(i * 128, j * 128, 126.25, 126.25);
      }
    for (let i = 0; i < 120000; i++) {
      ctx.fillStyle = rand() > 0.5 ? "#ffffff21" : "#a16b4310";
      ctx.fillRect(rand() * 2048, rand() * 1280, rand() * 6, rand() * 3);
    }
    ctx.fillStyle = "#60341780";
    ctx.shadowColor = "#331b0ddf";
    for (const blur of [120, 38]) {
      ctx.shadowBlur = blur;
      ctx.fillRect(-60, 0, 106, 1280);
      ctx.fillRect(0, -62, 2048, 96);
      for (const s of [...sections, checkout]) {
        const w = s === checkout ? 452 : 361;
        ctx.fillRect(
          (s.x / width + 0.5) * 2048 - w / 2,
          (s.z / depth + 0.5) * 1280 - 49,
          w,
          98,
        );
      }
    }
  });
  const tiles = new T.Mesh(
    new T.PlaneGeometry(width + 0.27, depth + 0.27),
    new T.MeshStandardMaterial({
      map: surfaceMap("marble", 4),
      aoMap: map,
      aoMapIntensity: 0.74,
      roughness: 0.37,
      color: "#ebdfcf",
    }),
  );
  tiles.rotation.x = -half;
  tiles.position.y = 0.003;
  tiles.receiveShadow = true;
  m.group.add(tiles);
  return m.finish();
}

// Store one pick volume per group of matching testers as the display is built.
export interface Tester {
  wall?: T.Group;
  box: T.Box3;
  section: Section;
  product: Product;
}
const photos = new Map<string, Promise<T.Texture>>();
export function productPhoto(url: string) {
  let pending = photos.get(url);
  if (!pending) {
    pending = new T.TextureLoader().loadAsync(url).then((map) => {
      map.colorSpace = T.SRGBColorSpace;
      return map;
    });
    photos.set(url, pending);
  }
  return pending;
}
const cards = new Map<string, T.Material>();
function photoCard(product: Product) {
  if (!product.image) return tag(product);
  const saved = cards.get(product.image);
  if (saved) return saved;
  const material = new T.MeshBasicMaterial({
    color: 0xfffaf4,
    map: (tag(product) as T.MeshStandardMaterial).map,
  });
  productPhoto(product.image)
    .then((map) => {
      material.map = map;
      material.needsUpdate = true;
    })
    .catch(() => photos.delete(product.image!));
  cards.set(product.image, material);
  return material;
}

function island(
  m: Model,
  s: Storefront["fixtures"][number],
  testers: Tester[],
  products: Product[],
  campaign?: Storefront["campaign"],
) {
  function tester(
    product: Product,
    x: number,
    y: number,
    z: number,
    h: number,
  ) {
    const box = new T.Box3().setFromCenterAndSize(
      new T.Vector3(x, y + h / 2, z),
      new T.Vector3(products.length === 10 ? 0.54 : 0.59, h, 0.28),
    );
    testers.push({
      box,
      section: product.featured ? "Featured" : (product.category as Section),
      product,
    });
  }
  const { x, z, name } = s;
  const special = name === "Featured" ? campaign : undefined;

  for (const side of [-1, 1]) {
    const mark = texture(1024, 188, (c) => {
      c.fillStyle = "#fff5db";
      c.font = "94px Georgia";
      c.textAlign = "center";
      c.letterSpacing = "10px";
      if (special) {
        c.letterSpacing = "6px";
        c.font = "42px Georgia";
        c.fillText("✦   FEATURED   ✦", 512, 54, 930);
        c.letterSpacing = "1px";
        c.font = "72px Georgia";
        c.fillText(special.title, 512, 145, 970);
      } else c.fillText(name.toUpperCase(), 517, 123, 960);
    });
    const plate = panel(m.group, mark, x, 0.58, z + side * 0.594, 1.95, 0.36);
    if (side < 0) plate.rotation.y = Math.PI;
    const end = panel(m.group, mark, x + side * 1.598, 0.57, z, 0.83, 0.175);
    end.rotation.y = side * half;
  }
  const pink = name === "Makeup" || name === "Haircare";
  const finish: Finish = special
    ? [special.accent, lacquer]
    : pink
      ? clay
      : ash;
  shadow(m.group, x, z, 5.2, 2.49, 0.81);
  m.slab(brass, x, 0.093, z, 3.01, 0.18, 1, 0.22);
  m.slab(finish, x, 0.536, z, 3.13, 0.79, 1.11, 0.23);
  for (const side of [-1, 1]) {
    for (let i = -19; i <= 19; i++)
      m.cyl(finish, x + i * 0.068, 0.534, z + side * 0.553, 0.028, 0.78);
    for (let i = -4; i <= 4; i++)
      m.cyl(finish, x + side * 1.561, 0.534, z + i * 0.07, 0.028, 0.78);
  }
  m.slab(brass, x, 0.91, z, 3.19, 0.042, 1.17, 0.22);
  m.slab(ivory, x, 0.986, z, 3.28, 0.12, 1.27, 0.24);
  m.slab(ivory, x, 1.125, z, 2.85, 0.157, 0.53, 0.12);
  if (!products.length) return;
  if (campaign || products.length === 10) {
    const card = special && products.length <= 6 ? 0.62 : 0.41;
    for (const p of products) {
      const side = p.side === "front" ? 1 : -1;
      const px = x + columnOffset(p.column);
      const pz = z + side * 0.41;
      tester(p, px, 1.05, pz, 0.33);
      const count = p.facings ?? 3;
      for (let i = 0; i < count; i++)
        packageModel(
          m,
          p,
          px + (i - (count - 1) / 2) * 0.17,
          1.051,
          pz,
          0.92,
          /brush|kit/i.test(p.name),
        );
      const face = side === 1 ? 0 : Math.PI;
      m.box(brass, px, 1.104, z + side * 0.556, 0.334, 0.107, 0.02);
      m.decal(tag(p, true), px, 1.104, z + side * 0.568, 0.32, 0.099, face);
      const center = 1.21 + card / 2;
      m.box(
        special?.trim ?? brass,
        px,
        center,
        z + side * 0.012,
        card + 0.024,
        card + 0.024,
        0.022,
      );
      const image = photoCard(p);
      m.decal(image, px, center, z + side * 0.025, card, card, face);
      tester(p, px, 1.21, z + side * 0.141, card + 0.02);
    }
    return;
  }
  for (let i = 0; i < 4; i++) {
    const px = x + (i - 1.5) * 0.677;
    for (const side of [-1, 1]) {
      const p = products[side > 0 ? i : 3 - i];
      tester(p, px, 1.05, z + side * 0.41, p.shape === "jar" ? 0.14 : 0.29);
      for (let j = -1; j <= 1; j++)
        packageModel(m, p, px + 0.185 * j, 1.051, z + side * 0.41, 1.04);
      m.decal(
        tag(p, true),
        px,
        1.079,
        z + side * 0.568,
        0.17,
        0.052,
        side === 1 ? 0 : Math.PI,
      );
      m.box(brass, px, 1.079, z + side * 0.55, 0.18, 0.057, 0.027);
    }
    if ((i === 1 || i === 2) && name === "Makeup") {
      m.cyl(brass, px, 1.39, z, 0.02, 0.38);
      m.cyl(brass, px, 1.66, z, 0.237, 0.059, 1, 0, half);
      m.cyl("#d3d8df", px, 1.66, z + 0.033, 0.214, 0.02, 1, 0, half);
    } else {
      tester(products[i], px, 1.21, z, 0.33);
      for (let j = -1; j <= 1; j++)
        packageModel(
          m,
          products[i],
          px + j * 0.197,
          1.21,
          z,
          1.24,
          j !== 0 && name !== "Fragrance",
        );
    }
  }
}

function plant(m: Model, x: number, z: number, s: number) {
  shadow(m.group, x, z, 1.8 * s, 1.7 * s);
  m.cyl("#ead4bd", x, 0.34 * s, z, 0.32 * s, 0.68 * s, 1.26);
  m.cyl(brass, x, 0.075 * s, z, 0.346 * s, 0.064 * s);
  m.cyl("#563a29", x, 0.684 * s, z, 0.382 * s, 0.025);
}

function till(m: Model, brand: string) {
  const { x, z } = checkout;
  m.slab(brass, x, 0.07, z, 3.99, 0.14, 0.94, 0.17);
  m.slab(ash, x, 0.56, z, 4.08, 0.91, 1, 0.18);
  for (let i = -26; i <= 26; i++)
    m.cyl(ash, x + i * 0.07, 0.55, z + 0.499, 0.028, 0.89);
  m.slab(brass, x, 1.018, z, 4.16, 0.033, 1.074, 0.18);
  m.slab(ivory, x, 1.09, z, 4.21, 0.12, 1.12, 0.18);
  for (const dx of [-1.19, 0.47]) {
    m.box("#514447", x + dx, 1.18, z, 0.32, 0.055, 0.2);
    m.cyl("#403238", x + dx, 1.27, z, 0.033, 0.18);
    m.box("#272226", x + dx, 1.385, z, 0.5, 0.282, 0.065, true, 0, -0.19);
    lettering(m.group, brand, x + dx, 1.38, z + 0.04, 0.23, 0.044, "#fef6e3");
    m.box("#766365", x + dx, 1.202, z + 0.32, 0.17, 0.089, 0.21, true);
  }
  for (let i = 0; i < 2; i++) {
    lettering(
      m.group,
      brand,
      x + 1.5 + i * 0.18,
      1.343,
      z + i * 0.19 + 0.089,
      0.28,
      0.049,
      "#4d1b27",
    );
    m.box(
      "#f8e9cf",
      x + 1.5 + i * 0.18,
      1.341,
      z + i * 0.19,
      0.34,
      0.38,
      0.174,
    );
    m.cyl(
      brass,
      x + 1.5 + i * 0.18,
      1.534,
      z + i * 0.19,
      0.082,
      0.026,
      1,
      0,
      half,
    );
    m.cyl(
      ivory,
      x + 1.5 + i * 0.18,
      1.53,
      z + i * 0.19,
      0.067,
      0.03,
      1,
      0,
      half,
    );
  }
}

function lounge(m: Model) {
  const x = 6.6,
    z = 2.75;
  shadow(m.group, x, z, 5.36, 2.25);
  m.slab(brass, x, 0.135, z, 3.03, 0.23, 0.87, 0.38);
  m.slab("#ca8177", x, 0.31, z, 3.34, 0.23, 1.07, 0.49);
  m.slab("#e59d94", x, 0.483, z, 3.35, 0.179, 1.08, 0.49);
  for (let i = -1; i <= 1; i++)
    m.box(
      i === 0 ? "#f6ccae" : "#bb685f",
      x + i * 0.99,
      0.726,
      z + 0.374,
      0.98,
      0.52,
      0.296,
      true,
      0,
      0.21,
    );
  shadow(m.group, 6.45, 1.28, 2.04, 1.93);
  m.cyl(brass, 6.45, 0.31, 1.28, 0.28, 0.587, 0.63);
  m.cyl(ivory, 6.45, 0.644, 1.28, 0.568, 0.084);
  m.box("#a9525d", 6.52, 0.721, 1.38, 0.46, 0.056, 0.32, false, 0.23);
  m.box("#fbdfb8", 6.5, 0.766, 1.38, 0.423, 0.038, 0.31, false, -0.09);
  m.cyl(rose, 6.25, 0.824, 1.12, 0.115, 0.277, 0.79);
  m.cyl(brass, 6.25, 0.963, 1.12, 0.095, 0.019);
  // A low arrangement of ranunculus, with progressively tighter inner petals.
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4,
      ring = i < 6 ? 0.13 : 0.048;
    const x = 6.25 + Math.sin(angle) * ring,
      z = 1.12 + Math.cos(angle) * ring;
    const y = 1.047 + (i % 3) * 0.017 + (i < 6 ? 0 : 0.079);
    m.oval(
      "#46623d",
      (x + 6.25) / 2,
      0.98,
      (z + 1.12) / 2,
      0.027,
      0.229,
      0.027,
      0,
      0.52,
      angle,
    );
    m.oval("#477442", x, 0.997, z, 0.069, 0.023, 0.207, 0, 0.21, angle);
    m.oval("#ecaa76", x, y, z, 0.049, 0.054, 0.053);
    for (let j = 0; j < 14; j++) {
      const phase = j * 2.4,
        radius = 0.019 + 0.0034 * j;
      const color =
        i % 3 === 0
          ? j < 7
            ? "#d5a28c"
            : "#fff1d8"
          : j < 8
            ? "#a6344c"
            : "#e68186";
      m.oval(
        color,
        x + radius * Math.sin(phase),
        y - j * 0.001,
        z + radius * Math.cos(phase),
        0.089,
        0.079,
        0.018,
        0,
        0.175 + j * 0.055,
        phase,
      );
    }
  }
}

export function interior(store: Storefront) {
  const bays = demoBays.map((b) => ({
    ...b,
    name:
      store.campaign && b.name === "Fragrance"
        ? ("Makeup" as const)
        : store.fixtures[sections.findIndex((s) => s.name === b.name)].name,
  }));
  const m = new Model();
  const testers: Tester[] = [];
  store.fixtures.forEach((s) =>
    island(m, s, testers, displayStock(store, s.name), store.campaign),
  );
  till(m, store.brand);
  lounge(m);
  trees.forEach(({ x, z }, i) =>
    plant(m, x, z, i === 0 ? 1.02 : i === 2 ? 0.86 : 0.8),
  );
  return {
    testers,
    floor: floor(),
    fixtures: m.finish(),
    bays,
    left: wall(true, store, bays, testers),
    back: wall(false, store, bays, testers),
  };
}
