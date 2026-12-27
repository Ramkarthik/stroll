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
  panel,
  shade,
  shadow,
  texture,
  marble,
  honedStone,
  header,
  wood,
  lacquer,
  type Finish,
} from "./model";

const ivory: Finish = ["#fff9f4", marble],
  teak: Finish = ["#b4b1ad", wood],
  rose = "#da9e91";
const riserOcclusion = new T.MeshBasicMaterial({
  transparent: true,
  depthWrite: false,
  opacity: 0.58,
  map: texture(512, 128, (c) => {
    c.shadowColor = "#241609";
    c.fillStyle = "#241609";
    for (const blur of [12, 4]) {
      c.shadowBlur = blur;
      c.beginPath();
      c.roundRect(21, 23, 470, 82, 32);
      c.fill();
    }
  }),
});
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
        c.font = "bold 33px sans-serif";
        c.fillText(p.name, 192, 44, 360);
        c.font = "36px Georgia";
        c.fillText("$" + p.price, 192, 92);
      } else {
        c.font = "62px Georgia";
        c.fillText(p.variants ? "LITTLE INTERLUDE" : "LUMIÈRE", 192, 102, 353);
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
// Fixed wall washers share one irradiance map across the three header panels.
header.lightMap = texture(128, 128, (c) => {
  const pool = c.createRadialGradient(64, 54, 1, 64, 54, 73);
  pool.addColorStop(0, "#ffe4ba");
  pool.addColorStop(0.58, "#946338");
  pool.addColorStop(1, "#000");
  c.fillStyle = pool;
  c.fillRect(0, 0, 128, 128);
});
header.lightMapIntensity = 6;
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
  s *= 0.79;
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
  products: Product[],
  testers: Tester[],
) {
  m.box(teak, x, 1.84, 0.25, w, 3.66, 0.22);
  for (const side of [-1, 1])
    m.box(teak, x + side * (w / 2 - 0.05), 1.84, 0.54, 0.1, 3.65, 0.48);
  for (let leaf = -1; leaf <= 1; leaf++)
    m.box(
      leaf === 0 ? ["#b4b1ad", header] : teak,
      x + (leaf * (w - 0.2)) / 3,
      3.25,
      0.54,
      (w - 0.2) / 3 - 0.004,
      0.81,
      0.48,
    );
  m.box(brass, x, 2.856, 0.786, w - 0.2, 0.018, 0.018);
  m.box("#392419", x, 0.394, 0.698, w - 0.11, 0.655, 0.018);
  const shelfWidth = w - 0.21;
  m.box(teak, x, 0.39, 0.38, w - 0.08, 0.75, 0.61);
  for (let i = 0; i < 4; i++) {
    m.box(
      teak,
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
  // Group bottles by product so the entire facing is selectable.
  for (let row = 0; row < 5; row++) {
    const y = 0.78 + row * 0.414;
    const span = shelfWidth;
    lightbox(m, x, y + 0.207, 0.37, span, 0.414);
    m.box(row === 0 ? ivory : teak, x, y, 0.56, span, 0.043, 0.43);
    const columns = Math.min(3, products.length);
    const spacing = span / columns;
    for (let i = 0; i < columns; i++) {
      const p = products[(row * columns + i) % products.length];
      const center = x + (i - (columns - 1) / 2) * spacing;
      for (let k = -1; k <= 1; k++)
        packageModel(
          m,
          p,
          center + k * 0.149,
          y + 0.023,
          0.59,
          k === 0 ? 1.05 : 0.94,
          k === -1 && (row + i) % 3 === 0,
        );
      m.decal(tag(p, true), center, y, 0.779, 0.176, 0.046);
      testers.push({
        section: p.category as Section,
        product: p,
        box: new T.Box3().setFromCenterAndSize(
          new T.Vector3(center, y + 0.18, 0.59),
          new T.Vector3(spacing - 0.015, 0.409, 0.42),
        ),
      });
    }
  }
  lettering(m.group, name.toUpperCase(), x, 3.11, 0.79, 1.31, 0.16, "#f3d5a2");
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
  m.box(teak, 0, 1.84, 0, w, 3.68, 0.32);
  m.box(brass, 0, 0.08, 0.19, w, 0.16, 0.11);
  for (const b of bays.filter((b) => b.left === left))
    bay(
      m,
      b.x,
      left ? 2.99 : 2.65,
      b.name,
      displayStock(store, b.name),
      testers,
    );
  if (!left) {
    // A recessed botanical niche separates the shelf banks.
    m.box("#192714", -4.02, 1.86, 0.22, 2.19, 3.6, 0.12);
    m.slab(ivory, -4.02, 0.235, 0.51, 2.13, 0.46, 0.59, 0.14);
    m.slab("#493427", -4.02, 0.47, 0.51, 2, 0.02, 0.49, 0.13);
    m.box(
      store.campaign?.accent ?? "#153b31",
      5.74,
      1.8,
      0.185,
      5.99,
      3.47,
      0.06,
    );
    for (let i = 0; i < 62; i++) {
      const x = 2.83 + i * 0.096;
      if (x < 3.59 || x > 7.67) m.cyl(teak, x, 1.8, 0.21, 0.044, 3.41);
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
      lettering(m.group, store.brand, 5.63, 2.97, 0.259, 3.26, 0.49, "#edca92");
      lettering(m.group, "BEAUTY", 5.63, 2.56, 0.253, 1.44, 0.22, "#edca92");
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

function floor(fixtures: Storefront["fixtures"]) {
  const m = new Model();
  m.box("#ad7f69", 0, -0.235, 0, width - 0.15, 0.21, depth - 0.15);
  m.box("#e2c8b2", 0, -0.105, 0, width + 0.28, 0.21, depth + 0.28);
  m.box(brass, 0, -0.18, 0, width + 0.293, 0.02, depth + 0.29);
  // Bake floor occlusion separately from the tiled PBR maps.
  const ao = texture(1024, 640, (ctx) => {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1024, 640);
    ctx.scale(1024 / (width + 0.27), 640 / (depth + 0.27));
    ctx.translate((width + 0.27) / 2, (depth + 0.27) / 2);
    ctx.fillStyle = "#101010";
    ctx.shadowColor = "#000000ee";
    for (const blur of [54, 16, 5]) {
      ctx.shadowBlur = blur;
      ctx.fillRect(-9, -6, 1, 12);
      ctx.fillRect(-9, -6, 11.6, 1.28);
      for (const s of [...fixtures, checkout]) {
        const w = s === checkout ? 3.95 : 2.98;
        ctx.beginPath();
        ctx.roundRect(s.x - w / 2, s.z - 0.48, w, 0.96, 0.22);
        ctx.fill();
      }
    }
  });
  ao.colorSpace = T.NoColorSpace;
  // Diffuse sky through the right-hand glazing. Project the fixed obstructions
  // into a blurred mask, keeping moving cast shadows in the directional pass.
  const sky = texture(1024, 640, (ctx) => {
    const light = ctx.createLinearGradient(0, 0, 1024, 0);
    light.addColorStop(0, "#171719");
    light.addColorStop(0.38, "#959698");
    light.addColorStop(1, "#f8fbff");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 1024, 640);
    ctx.filter = "blur(17px)";
    ctx.scale(1024 / (width + 0.27), 640 / (depth + 0.27));
    ctx.translate((width + 0.27) / 2, (depth + 0.27) / 2);
    ctx.fillStyle = "#080808ed";
    for (const s of [...fixtures, checkout]) {
      const w = s === checkout ? 4 : 3;
      ctx.beginPath();
      ctx.roundRect(s.x - w / 2 - 1.42, s.z - 1.06, w + 1.5, 1.73, 0.52);
      ctx.fill();
    }
    ctx.fillRect(-9, -6, 1.26, 12);
    ctx.fillRect(-9, -6, 11.6, 1.32);
  });
  const stone = honedStone();
  stone.lightMap = sky;
  stone.lightMapIntensity = 4.4;
  stone.aoMap = ao;
  stone.color.set("#fffdf9");
  for (const map of [stone.map, stone.normalMap, stone.roughnessMap]) {
    map!.repeat.set((width + 0.27) / 3.6, (depth + 0.27) / 3.6);
  }
  const tiles = new T.Mesh(
    new T.PlaneGeometry(width + 0.27, depth + 0.27),
    stone,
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
      map.anisotropy = 4;
      return map;
    });
    photos.set(url, pending);
  }
  return pending;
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
    w = 0.59,
    depth = 0.28,
  ) {
    const box = new T.Box3().setFromCenterAndSize(
      new T.Vector3(x, y + h / 2, z),
      new T.Vector3(w, h, depth),
    );
    testers.push({
      box,
      section: product.featured ? "Featured" : (product.category as Section),
      product,
    });
  }
  const { x, z, name } = s;
  const special = name === "Featured" ? campaign : undefined;

  const finish: Finish = ["#66707a", wood];
  const mark = texture(768, 128, (ctx) => {
    ctx.fillStyle = "#fff4db";
    ctx.font = "53px Georgia";
    ctx.textAlign = "center";
    ctx.fillText(special?.title ?? name.toUpperCase(), 384, 83, 740);
  });
  m.box(special?.accent ?? "#625345", x, 1.613, z, 0.65, 0.108, 0.026, true);
  m.cyl(brass, x, 1.38, z, 0.009, 0.34);
  for (const side of [-1, 1]) {
    const sign = panel(m.group, mark, x, 1.613, z + side * 0.014, 0.63, 0.105);
    if (side < 0) sign.rotation.y = Math.PI;
  }
  shadow(m.group, x, z, 5.2, 2.49, 0.81);
  m.slab(["#927968", wood], x, 0.068, z, 3.03, 0.13, 1.02, 0.32);
  m.slab(finish, x, 0.544, z, 3.13, 0.87, 1.11, 0.33);
  // Half-round reeds follow the continuous perimeter, including corner returns.
  for (const side of [-1, 1]) {
    for (let i = -22; i <= 22; i++)
      m.cyl(teak, x + i * 0.055, 0.54, z + side * 0.553, 0.025, 0.85);
    for (let i = -4; i <= 4; i++)
      m.cyl(teak, x + side * 1.563, 0.54, z + i * 0.05, 0.025, 0.85);
    for (const end of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const angle = 0.074 + i * 0.158;
        m.cyl(
          teak,
          x + side * (1.235 + 0.328 * Math.cos(angle)),
          0.54,
          z + end * (0.225 + 0.328 * Math.sin(angle)),
          0.025,
          0.85,
        );
      }
    }
  }
  m.slab(brass, x, 0.974, z, 3.19, 0.024, 1.17, 0.36);
  m.slab(ivory, x, 1.016, z, 3.28, 0.06, 1.27, 0.4);
  m.decal(riserOcclusion, x, 1.0465, z, 3.05, 0.76, 0, -half);
  m.slab(teak, x, 1.112, z, 2.8, 0.13, 0.49, 0.195);
  m.slab(ivory, x, 1.19, z, 2.85, 0.027, 0.53, 0.21);
  if (!products.length) return;
  if (products[0].column !== undefined) {
    const perSide = Math.ceil(products.length / 2);
    for (const p of products) {
      const side = p.side === "front" ? 1 : -1;
      const px = x + columnOffset(p.column);
      const face = side === 1 ? 0 : Math.PI;
      const w = Math.min(0.48, 2.65 / perSide);
      const trim = special?.trim ?? brass;
      packageModel(m, p, px, 1.047, z + side * 0.39, 1.02);
      packageModel(m, p, px, 1.205, z + side * 0.137, 1.08);
      if (p.facings !== 2 && w >= 0.4)
        packageModel(m, p, px + 0.169, 1.205, z + side * 0.137, 0.91, true);
      m.box(trim, px, 1.079, z + side * 0.554, 0.254, 0.066, 0.026);
      m.decal(tag(p, true), px, 1.079, z + side * 0.569, 0.245, 0.059, face);
      tester(p, px, 1.046, z + side * 0.43, 0.32, w, 0.33);
      tester(p, px, 1.204, z + side * 0.135, 0.36, w, 0.26);
    }
    return;
  }
  for (let i = 0; i < 4; i++) {
    const px = x + (i - 1.5) * 0.677;
    for (const side of [-1, 1]) {
      const p = products[side > 0 ? i : 3 - i];
      tester(p, px, 1.05, z + side * 0.41, p.shape === "jar" ? 0.14 : 0.29);
      packageModel(m, p, px, 1.047, z + side * 0.41, 1.04);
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
      for (const j of [-0.5, 0.5])
        packageModel(
          m,
          products[i],
          px + j * 0.197,
          1.204,
          z,
          1.24,
          j < 0 && name !== "Fragrance",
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
  m.slab(teak, x, 0.56, z, 4.08, 0.91, 1, 0.18);
  for (let i = -26; i <= 26; i++)
    m.cyl(teak, x + i * 0.07, 0.55, z + 0.499, 0.028, 0.89);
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
  m.slab("#976748", x, 0.31, z, 3.34, 0.23, 1.07, 0.49);
  m.slab("#deb48c", x, 0.483, z, 3.35, 0.179, 1.08, 0.49);
  for (let i = -1; i <= 1; i++)
    m.box(
      i === 0 ? "#f6ccae" : "#c39771",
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
  m.cyl(teak, 6.45, 0.644, 1.28, 0.568, 0.084);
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
    floor: floor(store.fixtures),
    fixtures: m.finish(),
    bays,
    left: wall(true, store, bays, testers),
    back: wall(false, store, bays, testers),
  };
}
