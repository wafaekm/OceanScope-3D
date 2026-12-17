import { cityGeometry } from "./city.js";
export const w = 721,
  h = 481,
  west = -7 + 1 / 480,
  north = 37 + 1 / 480;
export function index(x, y) {
  const i = Math.round((x - west) * 240),
    j = Math.round((north - y) * 240);
  return i < 0 || j < 0 || i >= w || j >= h ? -1 : j * w + i;
}
export const palettes = [
  ["#9df4db", "#1bc3c4", "#0782ae", "#124677", "#061a3e"],
  ["#3343aa", "#0096c6", "#43e5be", "#ffc85d", "#fb694f"],
  ["#102d61", "#1e86ba", "#48ddce", "#f7c868", "#ed5961"],
];
export function mesh(C, z, surface = false, detail = false, stride = 1) {
  const cols = (w - 1) / stride + 1,
    rows = (h - 1) / stride + 1;
  const pos = new Float64Array(cols * rows * 3),
    st = new Float32Array(cols * rows * 2),
    idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
  let n = 0;
  for (let k = 0; k < cols * rows; k++) {
    const i = (k % cols) * stride,
      j = Math.floor(k / cols) * stride;
    C.Cartesian3.pack(
      C.Cartesian3.fromDegrees(
        detail ? localWest + i * localStep : west + i / 240,
        detail ? localNorth - j * localStep : north - j / 240,
        height(z[j * w + i], surface),
      ),
      pos,
      k * 3,
    );
    st[k * 2] = (i + 0.5) / w;
    st[k * 2 + 1] = 1 - (j + 0.5) / h;
    if (i < w - 1 && j < h - 1) {
      idx.set([k, k + cols, k + 1, k + 1, k + cols, k + cols + 1], n);
      n += 6;
    }
  }
  const attribute = (values, componentsPerAttribute, componentDatatype) =>
    new C.GeometryAttribute({
      values,
      componentsPerAttribute,
      componentDatatype,
    });
  return new C.Geometry({
    attributes: {
      position: attribute(pos, 3, C.ComponentDatatype.DOUBLE),
      st: attribute(st, 2, C.ComponentDatatype.FLOAT),
    },
    indices: idx,
    primitiveType: C.PrimitiveType.TRIANGLES,
    boundingSphere: C.BoundingSphere.fromVertices(pos),
  });
}
export function texture(z, mode, data, t) {
  if (mode === 3) return (coast ??= relief(z, true));
  if (!mode) return (base ??= relief(z));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d"),
    img = ctx.createImageData(w, h);
  const scale = palettes[mode].map((s) =>
    s
      .slice(1)
      .match(/../g)
      .map((a) => parseInt(a, 16)),
  );
  const points = data
    .map((d) => [
      d.longitude,
      d.latitude,
      d.hourly[mode === 1 ? "sea_surface_temperature" : "wave_height"][t],
    ])
    .filter((p) => Number.isFinite(p[2]));
  for (let k = 0; k < z.length; k++) {
    const a = z[k],
      x = west + (k % w) / 240,
      y = north - Math.floor(k / w) / 240;
    const slope =
      (z[k + 1] ?? a) - (z[k - 1] ?? a) + (z[k + w] ?? a) - (z[k - w] ?? a);
    let shade = 1 + 0.44 * Math.tanh(slope / 135);
    let rgb;
    if (a >= 0) {
      const r = Math.min(a / 850, 1);
      rgb = [71 + 118 * r, 100 + 72 * r, 96 + 55 * r];
      if (a < 8) rgb = [171, 182, 155];
      if (satellite) {
        const offset =
          ((Math.floor(k / w) * 4 + 2) * w * 4 + (k % w) * 4 + 2) * 4;
        rgb = [
          satellite[offset] + 9,
          satellite[offset + 1] * 1.05 + 9,
          satellite[offset + 2] + 4,
        ];
        shade = 1 + 0.22 * Math.tanh(slope / 135);
      }
    } else {
      let f = Math.sqrt(-a / 1300);
      if (mode && points.length) {
        let sum = 0,
          weight = 0;
        for (const [lon, lat, v] of points) {
          const q = 1 / (0.0005 + ((lon - x) * 0.81) ** 2 + (lat - y) ** 2);
          sum += q * v;
          weight += q;
        }
        f = mode === 1 ? (sum / weight - 14) / 12 : sum / weight / 4;
      }
      const p = Math.min(3.999, Math.max(0, 4 * f)),
        i = Math.floor(p);
      rgb = scale[i].map((v, c) => v + (scale[i + 1][c] - v) * (p - i));
      if (!mode && Math.abs(a % 100) < 5) shade += 0.1;
    }
    for (let c = 0; c < 3; c++) img.data[k * 4 + c] = rgb[c] * shade;
    img.data[k * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const stops = palettes[0].map((s) =>
  s
    .slice(1)
    .match(/../g)
    .map((a) => parseInt(a, 16)),
);
export const elevation = (a) => (a < 0 ? a * 9 : a * 3);
export function height(z, surface) {
  return surface ? Math.max(z, 0) * 1.65 : elevation(z);
}
let base, coast, satellite, lighting;
export async function loadCoast() {
  const image = new Image();
  image.src = "./sentinel-2016.jpg";
  await image.decode();
  const c = document.createElement("canvas");
  c.width = w * 4;
  c.height = h * 4;
  const ctx = c.getContext("2d");
  ctx.drawImage(image, 0, 4, (w - 1) * 4, (h - 1) * 4);
  satellite = ctx.getImageData(0, 0, c.width, c.height).data;
  const shadow = new Image();
  shadow.src = "./shade.png";
  await shadow.decode();
  ctx.drawImage(shadow, 0, 0, c.width, c.height);
  lighting = ctx.getImageData(0, 0, c.width, c.height).data;
}
function relief(z, surface = false) {
  const size = 4,
    W = w * size,
    H = h * size;
  const img = new ImageData(W, H),
    v = img.data;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = Math.max(0, Math.min(w - 1.001, (i + 0.5) / size - 0.5)),
        y = Math.max(0, Math.min(h - 1.001, (j + 0.5) / size - 0.5));
      const k = (y | 0) * w + (x | 0),
        u = x % 1,
        t = y % 1;
      const a = z[k],
        b = z[k + 1],
        c = z[k + w],
        d = z[k + w + 1];
      const e = (a + (b - a) * u) * (1 - t) + (c + (d - c) * u) * t;
      const dx = (b - a) * (1 - t) + (d - c) * t,
        dy = (c - a) * (1 - u) + (d - b) * u;
      const gain = e < 0 ? 0.018 : 0.007;
      const light =
        (0.77 + (0.72 * dx + 0.39 * dy) * gain) /
        Math.sqrt(1 + (dx * dx + dy * dy) * gain * gain);
      const grain = (Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1;
      let shade = 0.56 + 0.62 * light + grain * 0.035;
      const n = (j * W + i) * 4;
      let R, G, B;
      if (satellite && e >= 0) {
        const sand = Math.max(0, 1 - e / 8);
        R = satellite[n] * 0.95 + 10 + sand * 22;
        G = satellite[n + 1] * 1.05 + 9 + sand * 19;
        B = satellite[n + 2] * 0.94 + 6 + sand * 12;
        shade = lighting
          ? 0.29 + 0.22 * light + (0.61 * lighting[n]) / 165
          : 0.66 + 0.47 * light + grain * 0.022;
      } else if (e >= 0) {
        const q = Math.min(1, Math.sqrt(e / 920)),
          shore = Math.max(0, 1 - e / 24);
        R = 89 + q * 102 + shore * 137;
        G = 120 + q * 57 + shore * 92;
        B = 94 + q * 57 + shore * 67;
      } else if (surface) {
        const shoal = Math.exp(e / 27),
          foam = Math.exp(e / 3.5);
        const ripples =
          grain * 3 +
          Math.sin(0.28 * j + Math.sin(0.09 * i) + Math.sin(0.032 * j)) * 1.6;
        const tint = Math.exp(e / 240);
        const swirls =
          Math.sin(
            i * 0.027 +
              Math.sin(j * 0.037) * 1.3 +
              Math.sin(i * 0.073 + j * 0.013) * 0.7,
          ) +
          Math.cos(
            j * 0.05 + Math.sin(i * 0.04) + Math.cos(j * 0.11 + i * 0.09) * 0.3,
          );
        const fleck =
          grain * 0.75 +
          Math.sin(
            i * 0.19 +
              j * 0.93 +
              swirls * 4 +
              Math.sin(i * 0.18 + j * 0.31) * 2.5,
          ) *
            0.24;
        R = 6 + 14 * shoal + 98 * foam + ripples + fleck * 5;
        G =
          55 +
          80 * shoal +
          57 * foam +
          31 * tint +
          ripples +
          swirls * 3 +
          fleck * 7;
        B =
          83 +
          58 * shoal +
          42 * foam +
          23 * tint +
          ripples +
          swirls * 3 +
          fleck * 7;
        shade = 1;
      } else {
        const q = Math.min(0.99999, Math.sqrt(-e / 1300)) * 4,
          l = q | 0,
          f = q - l;
        const line = Math.max(
          0,
          1 -
            (Math.abs(e / 100 - Math.round(e / 100)) * 100) /
              (1.3 + 0.038 * Math.hypot(dx, dy)),
        );
        const col = stops[l],
          next = stops[l + 1];
        R = col[0] + (next[0] - col[0]) * f + line * 18;
        G = col[1] + (next[1] - col[1]) * f + line * 32;
        B = col[2] + (next[2] - col[2]) * f + line * 33;
      }
      v[n] = R * shade;
      v[n + 1] = G * shade;
      v[n + 2] = B * shade;
      v[n + 3] = 255;
    }
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  canvas.getContext("2d").putImageData(img, 0, 0);
  return canvas;
}
export const localWest = -5.44,
  localNorth = 36.193,
  localStep = 0.00025;
export async function localData() {
  const img = new Image();
  img.src = "./gibraltar.jpg";
  const inset = new Image();
  inset.src = "./quays.jpg";
  const [bytes, , source] = await Promise.all([
    fetch("./gibraltar.bin").then((r) => r.arrayBuffer()),
    img.decode(),
    fetch("./harbour.json").then((r) => r.json()),
    inset.decode(),
  ]);
  const grid = new Int16Array(bytes);
  let cache;
  function render() {
    if (cache) return cache;
    const c = document.createElement("canvas"),
      s = 4;
    c.width = w * s;
    c.height = h * s;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 2, 2, c.width - 4, c.height - 4);
    const pixels = ctx.getImageData(0, 0, c.width, c.height),
      v = pixels.data;
    for (let j = 0; j < c.height; j++)
      for (let i = 0; i < c.width; i++) {
        const x = Math.min(w - 1.001, Math.max(0, (i + 0.5) / s - 0.5)),
          y = Math.min(h - 1.001, Math.max(0, (j + 0.5) / s - 0.5));
        const k = (y | 0) * w + (x | 0),
          n = (j * c.width + i) * 4;
        const u = x % 1,
          t = y % 1,
          a = grid[k],
          b = grid[k + 1],
          m = grid[k + w],
          d = grid[k + w + 1];
        const dx = (b - a) * (1 - t) + (d - m) * t,
          dy = (m - a) * (1 - u) + (d - b) * u;
        const gain =
          (0.68 + (0.77 * dx + 0.39 * dy) / 26) /
          Math.sqrt(1 + (dx * dx + dy * dy) / 2200);
        const shade = 0.67 + 0.58 * gain;
        if (v[n + 2] > v[n] * 1.35 && v[n + 2] > v[n + 1] * 1.04 && a < 12) {
          const ripple =
            ((Math.sin(i * 42.1 + j * 93.7) * 33117.2) % 1) * 0.5 * 8 +
            Math.sin(
              j * 0.31 + Math.sin(i * 0.27) * 2 + Math.cos(i * 0.03 + j * 0.1),
            ) *
              2;
          v[n] = v[n] * 0.35 + ripple;
          v[n + 1] = v[n + 1] * 1.1 + 27 + ripple;
          v[n + 2] = v[n + 2] * 1.18 + 27 + ripple;
        } else {
          v[n] = v[n] * shade + 5;
          v[n + 1] = v[n + 1] * shade + 7;
          v[n + 2] = v[n + 2] * shade + 5;
        }
      }
    ctx.putImageData(pixels, 0, 0);
    c.inset = inset;
    cache = c;
    return c;
  }
  return { grid, render, inset, city: cityGeometry(source, grid) };
}
