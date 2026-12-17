import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import {
  crossingProfiles,
  galleryLevel,
  sceneGeometry,
} from "../src/crossing-model.js";

const C = createRequire(import.meta.url)("cesium");
const buf = readFileSync("public/etopo.bin");
const grid = new Int16Array(buf.buffer, buf.byteOffset, buf.byteLength / 2);
const profiles = crossingProfiles(C, grid);

test("Deux axes de rive à rive : le plus court n’a pas le fond le moins profond", () => {
  const [tarifa, ouest] = profiles;
  assert.ok(tarifa.length < ouest.length && tarifa.low.z < ouest.low.z);
  for (const p of profiles) {
    assert.ok(p.rows[0].z > 0 && p.rows.at(-1).z > 0);
    assert.ok(
      p.rows.every(
        (r, i, rows) =>
          i === 0 || (r.m > rows[i - 1].m && r.m - rows[i - 1].m <= 150.001),
      ),
    );
    assert.equal(p.low.z, Math.min(...p.rows.map((r) => r.z)));
  }
});

test("La limite scénarisée change le tablier sans changer le relief et se réinitialise", () => {
  const draw = (notch) => sceneGeometry(profiles, 0, 1, notch);
  const before = draw(0),
    after = draw(3);
  assert.deepEqual(draw(2), before);
  assert.notDeepEqual(after.lines, before.lines);
  assert.deepEqual(after.lines[0], before.lines[0]);
  assert.deepEqual(draw(0), before);
  assert.equal(after.wall, undefined);
});

test("La fenêtre et la galerie restent sous le profil réel de chaque axe", () => {
  for (const [i, p] of profiles.entries()) {
    const { wall, lines } = sceneGeometry(profiles, i, 2, 0);
    assert.equal(wall.top.length, p.rows.length);
    const gallery = galleryLevel(p);
    assert.ok(gallery < p.low.z && wall.base < gallery * 9);
    const below = lines.filter((l) =>
      l.points.every((v) => v[2] === gallery * 9),
    );
    assert.ok(below.length > 1);
    assert.ok(
      below.every((l) =>
        l.points.every((v) => v[2] < Math.min(...wall.top.map((p) => p[2]))),
      ),
    );
    assert.equal(sceneGeometry(profiles, i, 0, 0).wall, undefined);
  }
});
