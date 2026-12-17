import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { valid, nearest, values, stations, url } from "../src/marine.js";
import { index, w, h } from "../src/terrain.js";
const data = JSON.parse(readFileSync("public/archive.json"));
test("Archive de trois jours et requête cohérente", () => {
  assert.ok(valid(data));
  assert.equal(
    new URL(url(stations)).searchParams.get("latitude").split(",").length,
    data.length,
  );
  assert.equal(valid(data.slice(1)), false);
  assert.equal(valid(null), false);
  assert.equal(data[0].hourly.time[0], "2026-12-16T00:00");
});
test("Valeurs de la maille la plus proche", () => {
  const d = nearest(data, -5.6, 35.95);
  assert.deepEqual(values(d, 9), [0.92, 293, 4.9, 86, 19.2]);
});
test("Relief orienté au nord et domaine borné", () => {
  const z = new Int16Array(
    Uint8Array.from(readFileSync("public/etopo.bin")).buffer,
  );
  assert.equal(z.length, w * h);
  assert.equal(z[index(-5.6, 35.95)], -691);
  assert.ok(z[index(-5.81, 35.76)] > 0);
  assert.equal(index(-10, 36), -1);
});
import { field } from "../src/current.js";
test("Courants GPU, conventions nord et est et données absentes", () => {
  const sample = (a) => ({
    longitude: -5,
    latitude: 36,
    hourly: { ocean_current_velocity: [2], ocean_current_direction: [a] },
  });
  const a = field([sample(0), sample(90), sample(null)], 0);
  assert.equal(a.length, 8);
  assert.equal(a[2], 0);
  assert.equal(a[3], 2);
  assert.equal(a[6], 2);
  assert.ok(Math.abs(a[7]) < 0.00001);
  for (let t = 0; t < 72; t++) assert.equal(field(data, t).length, 52);
});
import { view } from "../src/software.js";
import { elevation } from "../src/terrain.js";
test("La caméra oblique projette le centre et distingue les altitudes", () => {
  const project = view(-5.55, 35.96, 54500, 1.26, 0.49, -2800, 1280, 800);
  const p = [];
  project(-5.55, 35.96, -2800, p, 0);
  project(-5.55, 35.96, 0, p, 3);
  assert.deepEqual(p.slice(0, 3), [640, 400, 54500]);
  assert.ok(p[4] < 400 && p[5] < 54500);
  assert.equal(elevation(-100), -900);
  assert.equal(elevation(100), 300);
});
import { height } from "../src/terrain.js";
test("Surface et fond utilisent le même zéro vertical", () => {
  assert.equal(height(-691, true), 0);
  assert.equal(height(-691, false), -6219);
  assert.equal(height(100, true), 165);
  assert.equal(height(0, false), height(0, true));
});
test("Mosaïque Sentinel présente et complète", () => {
  const image = readFileSync("public/sentinel-2016.jpg");
  assert.equal(image.readUInt16BE(0), 0xffd8);
  assert.equal(image.readUInt16BE(image.length - 2), 0xffd9);
});
import { groups, windForHour } from "../src/layers.js";
test("Points géographiques et incertitude des observations", () => {
  const geo = JSON.parse(readFileSync("public/observations.geojson"));
  assert.equal(geo.features.length, 210);
  for (const f of geo.features) {
    assert.ok(groups[f.properties.kind]);
    assert.ok(index(...f.geometry.coordinates) >= 0);
    assert.match(f.properties.link, /^https:\/\/www\.(gbif|geonames)\.org\//);
    if (f.properties.kind === "CET")
      assert.ok(f.properties.uncertainty <= 5000);
  }
});
test("Synchronisation du vent avec les 72 heures marines", () => {
  const wind = JSON.parse(readFileSync("public/wind.json"));
  for (const time of data[0].hourly.time)
    assert.equal(windForHour(wind, time).length, 13);
  assert.equal(windForHour(wind, "2020-01-01T00:00").length, 0);
});
test("Dimensions des reliefs Copernicus et sommet de Gibraltar", () => {
  for (const file of ["land", "gibraltar"])
    assert.equal(readFileSync("public/" + file + ".bin").length, 721 * 481 * 2);
  const grid = new Int16Array(
    Uint8Array.from(readFileSync("public/gibraltar.bin")).buffer,
  );
  const values = [];
  for (let j = 155; j < 303; j++)
    for (let i = 350; i < 404; i++) values.push(grid[j * 721 + i]);
  assert.ok(Math.max(...values) > 350);
});
import { cityGeometry, buildingAt } from "../src/city.js";
test("Emprises, maillage et provenance des hauteurs du port", () => {
  const src = JSON.parse(readFileSync("public/harbour.json"));
  const city = cityGeometry(
    src,
    new Int16Array(
      Uint8Array.from(readFileSync("public/gibraltar.bin")).buffer,
    ),
  );
  assert.deepEqual(
    ["height", "levels", "estimate"].map(
      (k) => src.buildings.filter((b) => b.method === k).length,
    ),
    [3, 105, 2039],
  );
  assert.equal(src.roads.length, 1159);
  assert.ok(city.pos.every(Number.isFinite));
  assert.ok(city.idx.every((k) => k < city.ids.length));
  const b = src.buildings.find((b) => b.name === "Europlaza");
  const tri = b.tri.slice(0, 3).map((i) => b.ring[i]);
  assert.equal(
    buildingAt(
      city,
      ...[0, 1].map((n) => tri.reduce((a, p) => a + p[n] / 3, 0)),
    ).id,
    b.id,
  );
});
import { createRequire } from "node:module";
import { sample, level, csv } from "../src/profile.js";
import { clearance, flight } from "../src/dive.js";
import { currentRate } from "../src/current.js";
const C = createRequire(import.meta.url)("cesium");
const grid = new Int16Array(
  Uint8Array.from(readFileSync("public/etopo.bin")).buffer,
);
test("Coupe WGS84, profondeur sans amplification et export", () => {
  const rows = sample(C, grid, [-5.56, 36.008], [-5.56, 35.865]);
  assert.equal(Math.round(rows.at(-1).m), 15867);
  assert.equal(Math.round(Math.max(...rows.map((r) => r.d))), 701);
  assert.ok(rows.every((r, i) => i === 0 || r.m - rows[i - 1].m <= 150.001));
  assert.equal(csv(rows).split("\r\n").length, rows.length + 1);
  assert.ok(
    Math.abs(
      level(grid, -7 + 1 / 480 + 336 / 240, 37 + 1 / 480 - 253 / 240) -
        grid[253 * 721 + 336],
    ) < 1e-6,
  );
});
test("Rejet des tracés trop courts, terrestres et hors grille", () => {
  assert.throws(() => sample(C, grid, [-5.56, 36], [-5.56, 36.001]));
  assert.throws(() => sample(C, grid, [-5.56, 36], [-5.56, 36.08]));
  assert.ok(Number.isNaN(level(grid, -10, 38)));
});
test("Courant en km/h converti en degrés par seconde à vitesse ×972", () => {
  const [u, v] = currentRate([-5.56, 36, 1, 2], -5.56, 36);
  assert.ok(Math.abs(u * 111.32 * Math.cos(Math.PI / 5) - 0.27) < 1e-9);
  assert.ok(Math.abs(v * 110.95 - 0.54) < 1e-9);
  assert.equal(currentRate([], 0, 0), null);
});
test("Descente progressive et garde au-dessus du terrain", () => {
  const a = [-5.545, 35.965, 1.26, 0.49, 54500, 0],
    b = [-5.56, 35.96, -1.64, 0.32, 9300, -5800];
  assert.deepEqual(flight(a, b, 0), a);
  assert.ok(clearance(grid, b).metres > 300);
  for (let i = 0; i <= 100; i++) {
    const pose = flight(a, b, i / 100),
      r = clearance(grid, pose);
    assert.ok(Number.isFinite(r.aim) && r.aim >= pose[5] && r.metres >= 0);
  }
  assert.ok(clearance(grid, [...b.slice(0, 5), -50000]).aim > -50000);
});
import { mesh } from "../src/terrain.js";
test("Deux niveaux du maillage Cesium, mêmes limites et mêmes altitudes aux coins", () => {
  const full = mesh(C, grid),
    far = mesh(C, grid, false, false, 2);
  assert.equal(full.indices.length, 691200 * 3);
  assert.equal(far.indices.length, 172800 * 3);
  for (const key of ["position", "st"]) {
    const a = full.attributes[key],
      b = far.attributes[key];
    for (const i of [0, -a.componentsPerAttribute])
      assert.deepEqual(
        a.values.slice(i, i === 0 ? a.componentsPerAttribute : undefined),
        b.values.slice(i, i === 0 ? a.componentsPerAttribute : undefined),
      );
  }
  assert.ok(far.indices.every((i) => i < 361 * 241));
});
import { unpack, inRegion, inPort } from "../src/atlas.js";
const tiles = JSON.parse(readFileSync("public/tiles/tileset.json"));
test("CesiumJS charge les 19 tuiles racines du port", async () => {
  const old = C.ContextLimits._maximumCubeMapSize;
  try {
    C.ContextLimits._maximumCubeMapSize = 4096;
    const url =
      "data:application/json;base64," +
      Buffer.from(JSON.stringify(tiles)).toString("base64");
    const set = await C.Cesium3DTileset.fromUrl(url);
    assert.equal(set.root.children.length, 19);
    set.destroy();
  } finally {
    C.ContextLimits._maximumCubeMapSize = old;
  }
});
test("Couverture unique, indices, volumes et repère ENU des bâtiments", () => {
  const seen = new Set(),
    src = JSON.parse(readFileSync("public/harbour.json"));
  const matrix = C.Matrix4.fromArray(tiles.root.transform);
  for (const tile of tiles.root.children) {
    const box = tile.boundingVolume.box;
    const [xyz, rgba, uv, indices] = unpack(
      Uint8Array.from(readFileSync("public/tiles/" + tile.content.uri)).buffer,
    );
    assert.equal(xyz.length / 3, rgba.length / 4);
    assert.equal(uv.length / 2, rgba.length / 4);
    assert.ok(indices.every((i) => i < xyz.length / 3));
    let v = 0;
    for (const id of tile.extras.ids) {
      assert.ok(!seen.has(id));
      seen.add(id);
      const b = src.buildings[id];
      const pos = new C.Cartesian3(xyz[v], -xyz[v + 2], xyz[v + 1]);
      for (const [i, n] of [pos.x, pos.y, pos.z].entries())
        assert.ok(Math.abs(n - box[i]) <= box[3 + i * 4]);
      const p = C.Cartographic.fromCartesian(
        C.Matrix4.multiplyByPoint(matrix, pos, pos),
      );
      assert.ok(Math.abs(C.Math.toDegrees(p.longitude) - b.ring[0][0]) < 1e-7);
      assert.ok(Math.abs(C.Math.toDegrees(p.latitude) - b.ring[0][1]) < 1e-7);
      v += b.ring.length * 15;
    }
    assert.equal(v, xyz.length);
  }
  assert.equal(seen.size, 2147);
  assert.ok(
    inPort(-5.3563, 36.1417) && inRegion(-5.56, 35.95) && !inRegion(0, 0),
  );
});
