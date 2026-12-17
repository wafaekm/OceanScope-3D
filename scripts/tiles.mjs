import { createRequire } from "node:module";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { cityGeometry } from "../src/city.js";
const C = createRequire(import.meta.url)("cesium");
const out = "public/tiles/";
mkdirSync(out, { recursive: true });
const source = JSON.parse(readFileSync("public/harbour.json"));
const grid = new Int16Array(
  Uint8Array.from(readFileSync("public/gibraltar.bin")).buffer,
);
const origin = C.Cartesian3.fromDegrees(-5.35, 36.13, 0);
const transform = C.Transforms.eastNorthUpToFixedFrame(origin);
const inverse = C.Matrix4.inverseTransformation(transform, new C.Matrix4());
const groups = new Map();
source.buildings.forEach((b, id) => {
  const [x, y] = b.ring[0];
  const key = Math.floor((x + 5.37) * 125) + "-" + Math.floor((y - 36.1) * 125);
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(id);
});
function volume(min, max) {
  const center = min.map((v, i) => (max[i] + v) / 2),
    half = min.map((v, i) => (max[i] - v) / 2 + 1);
  return { box: [...center, half[0], 0, 0, 0, half[1], 0, 0, 0, half[2]] };
}
function word(x) {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(x);
  return b;
}
const rootMin = [Infinity, Infinity, Infinity],
  rootMax = rootMin.map((x) => -x),
  children = [];
for (const [key, ids] of groups) {
  const g = cityGeometry(
    { buildings: ids.map((i) => source.buildings[i]) },
    grid,
  );
  const count = g.ids.length,
    position = new Float32Array(count * 3),
    color = new Uint8Array(count * 4),
    min = [Infinity, Infinity, Infinity],
    max = min.map((x) => -x);
  for (let i = 0; i < count; i++) {
    const p = C.Matrix4.multiplyByPoint(
      inverse,
      C.Cartesian3.fromDegrees(...g.pos.subarray(i * 3, i * 3 + 3)),
      new C.Cartesian3(),
    );
    position.set([p.x, p.z, -p.y], i * 3);
    for (let k = 0; k < 3; k++) {
      const v = position[i * 3 + k];
      min[k] = Math.min(min[k], v);
      max[k] = Math.max(max[k], v);
      color[i * 4 + k] = Math.round(
        255 * Math.pow(g.rgb[i * 3 + k] / 255, 2.2),
      );
    }
    color[i * 4 + 3] = 255;
  }
  const lo = [min[0], -max[2], min[1]],
    hi = [max[0], -min[2], max[1]];
  for (let k = 0; k < 3; k++) {
    rootMin[k] = Math.min(rootMin[k], lo[k]);
    rootMax[k] = Math.max(rootMax[k], hi[k]);
  }
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAHklEQVR4nGP4TyJgGOQa+hbvwYpGNQxyDcQA2msAAMqLsJ8eQE8mAAAAAElFTkSuQmCC",
    "base64",
  );
  const arrays = [position, color, g.tex, g.idx],
    binary = Buffer.concat([
      ...arrays.map((a) => Buffer.from(a.buffer)),
      png,
      Buffer.alloc((4 - (png.length % 4)) % 4),
    ]);
  let offset = 0;
  const views = arrays.map((a, i) => {
    const entry = {
      buffer: 0,
      byteOffset: offset,
      byteLength: a.byteLength,
      target: i === 3 ? 34963 : 34962,
    };
    offset += a.byteLength;
    return entry;
  });
  views.push({ buffer: 0, byteOffset: offset, byteLength: png.length });
  const doc = {
    asset: {
      version: "2.0",
      copyright: "© OpenStreetMap contributors, ODbL 1.0",
    },
    extensionsUsed: ["KHR_materials_unlit"],
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [
      {
        primitives: [
          {
            attributes: { POSITION: 0, COLOR_0: 1, TEXCOORD_0: 2 },
            indices: 3,
            material: 0,
          },
        ],
      },
    ],
    images: [{ bufferView: 4, mimeType: "image/png" }],
    textures: [{ source: 0 }],
    materials: [
      {
        pbrMetallicRoughness: { baseColorTexture: { index: 0 } },
        doubleSided: true,
        extensions: { KHR_materials_unlit: {} },
      },
    ],
    buffers: [{ byteLength: binary.length }],
    bufferViews: views,
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: "VEC3", min, max },
      {
        bufferView: 1,
        componentType: 5121,
        count,
        type: "VEC4",
        normalized: true,
      },
      { bufferView: 2, componentType: 5126, count, type: "VEC2" },
      {
        bufferView: 3,
        componentType: 5125,
        count: g.idx.length,
        type: "SCALAR",
      },
    ],
  };
  let json = Buffer.from(JSON.stringify(doc));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const uri = key + ".glb";
  writeFileSync(
    out + uri,
    Buffer.concat([
      Buffer.from("glTF"),
      word(2),
      word(28 + json.length + binary.length),
      word(json.length),
      Buffer.from("JSON"),
      json,
      word(binary.length),
      word(0x004e4942),
      binary,
    ]),
  );
  children.push({
    boundingVolume: volume(lo, hi),
    geometricError: 0,
    content: { uri },
    extras: { ids },
  });
}
writeFileSync(
  out + "tileset.json",
  JSON.stringify({
    asset: { version: "1.1" },
    geometricError: 5000,
    root: {
      transform: C.Matrix4.toArray(transform),
      boundingVolume: volume(rootMin, rootMax),
      geometricError: 5000,
      refine: "ADD",
      children,
    },
  }),
);
console.log(children.length, "tuiles");
