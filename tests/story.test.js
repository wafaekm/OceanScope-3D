import test from "node:test";
import assert from "node:assert/strict";
import { reading, chapters } from "../src/story.js";
test("Visite du port à la coupe", () => {
  assert.equal(chapters.length, 5);
  assert.match(chapters[0][0], /Port/);
  assert.match(chapters.at(-1)[3], /coupe/);
});
test("Archives et lacunes distinctes des prévisions", () => {
  assert.equal(reading(0, "09 UTC", true), "Archive · 09 UTC · 0 km/h");
  assert.equal(
    reading(null, "09 UTC", false),
    "Prévision · 09 UTC · Vitesse indisponible",
  );
});
