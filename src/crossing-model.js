import { transect } from "./profile.js";
import { elevation, height, north, west, w, h } from "./terrain.js";

const axes = [
  { name: "Tarifa", a: [-5.6, 36.015], b: [-5.52, 35.87] },
  { name: "Ouest", a: [-5.73, 36.069], b: [-5.756, 35.795] },
];

export function crossingProfiles(C, grid) {
  return axes.map((axis) => {
    const rows = transect(C, grid, axis.a, axis.b);
    const low = rows.reduce((a, b) => (a.z < b.z ? a : b));
    const corners = cutFloor(axis, 0).map(([x, y]) => [x, y]);
    const rim = [
      [1, 2],
      [2, 3],
      [3, 0],
    ].map(([i, j]) => transect(C, grid, corners[i], corners[j]));
    return { ...axis, rows, low, rim, length: rows.at(-1).m };
  });
}

export const limit = 3;
export const ruptured = (notch) => notch >= limit;
export const galleryLevel = (axis) => axis.low.z - 80;
export const at = (axis, fraction) =>
  axis.rows[Math.round(fraction * (axis.rows.length - 1))];
export const km = (m) =>
  (m / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " km";
export const metres = (m) => Math.round(m).toLocaleString("fr-FR") + " m";

export const cutWidth = 0.052;
export function sectionEnds(axis) {
  return [axis.a, axis.b].flatMap(([x, y]) => [
    ((x - west) * 240 + 0.5) / w,
    1 - ((north - y) * 240 + 0.5) / h,
  ]);
}

function cutFloor(axis, base) {
  const [u, v, s, t] = sectionEnds(axis);
  const scale = cutWidth / Math.hypot(s - u, t - v);
  const dx = (t - v) * scale,
    dy = (u - s) * scale;
  return [
    [u, v],
    [s, t],
    [s + dx, t + dy],
    [u + dx, v + dy],
  ].map(([x, y]) => [
    west + (x * w - 0.5) / 240,
    north - ((1 - y) * h - 0.5) / 240,
    base,
  ]);
}

function bridgeGeometry(axis, broken, line, face) {
  const deck = 780,
    tower = 1810;
  const [a, b] = [axis.rows[0], axis.rows.at(-1)];
  const east = 111320 * Math.cos(((a.y + b.y) * Math.PI) / 360);
  const northward = (b.y - a.y) * 110950,
    eastward = (b.x - a.x) * east;
  const span = Math.hypot(northward, eastward);
  const point = (fraction, z, offset = 0) => {
    const r = at(axis, fraction);
    return [
      r.x - ((northward / span) * offset) / east,
      r.y + ((eastward / span) * offset) / 110950,
      z,
    ];
  };
  const pier = "#ffca7e";
  for (const f of [0.27, 0.73]) {
    for (const side of [-1, 1]) {
      line(
        [
          point(f, elevation(at(axis, f).z), 190 * side),
          point(f, deck, 160 * side),
          point(f, tower, 60 * side),
        ],
        pier,
        3.5,
      );
      for (const offset of [-0.18, -0.115, -0.055, 0.055, 0.115, 0.18]) {
        line(
          [point(f, tower, 60 * side), point(f + offset, deck, 160 * side)],
          "#fff3de",
          1.25,
        );
      }
    }
    line([point(f, tower, -60), point(f, tower, 60)], pier, 3);
  }
  const slab = (start, end, z1, z2, color) => {
    const corners = [
      point(start, z1, -160),
      point(end, z2, -160),
      point(end, z2, 160),
      point(start, z1, 160),
    ];
    face(corners, color);
    for (const side of [-160, 160])
      line([point(start, z1 - 28, side), point(end, z2 - 28, side)], color, 3);
  };
  slab(0, 0.09, elevation(a.z) + 32, deck, pier);
  slab(0.91, 1, deck, elevation(b.z) + 32, pier);
  if (broken) {
    slab(0.09, 0.45, deck, deck, pier);
    slab(0.55, 0.91, deck, deck, pier);
    slab(0.455, 0.545, deck - 900, deck - 1200, "#ff846f");
  } else slab(0.09, 0.91, deck, deck, pier);
  return broken ? deck - 1100 : deck;
}

export function sceneGeometry(profiles, selected, step, notch) {
  const axis = profiles[selected];
  const lines = [];
  const labels = [];
  const faces = [];
  let wall;
  const line = (points, color, width) => lines.push({ points, color, width });
  const face = (points, color) => faces.push({ points, color });
  const pos = (r, z) => [r.x, r.y, z];
  const marker = (r, z, text, color) =>
    labels.push({ point: pos(r, z), text, color });
  const mint = "#8ff9de",
    gold = "#ffc574";
  const surface = step === 0 || step === 3;
  if (surface) {
    for (const [i, route] of profiles.entries()) {
      const points = route.rows.map((r) => pos(r, height(r.z, true) + 60));
      line(points, i === selected ? gold : "#b6d0dc", i === selected ? 5 : 2);
      if (i !== selected) marker(at(route, 0.5), 80, route.name, "#dae5eb");
    }
  } else {
    line(
      axis.rows.map((r) => pos(r, elevation(r.z) + 16)),
      mint,
      3,
    );
    const center = axis.low;
    line([pos(center, 0), pos(center, elevation(center.z))], mint, 2);
    marker(center, elevation(center.z), metres(-center.z) + " · fond", mint);
    if (step === 2) marker(center, 0, "Niveau marin · 0 m", "#def5ff");
  }
  for (const [r, text] of [
    [axis.rows[0], "A · Espagne"],
    [axis.rows.at(-1), "B · Maroc"],
  ]) {
    marker(r, height(r.z, surface) + 80, text, gold);
  }
  if (step === 1) {
    const broken = ruptured(notch);
    marker(
      at(axis, 0.5),
      bridgeGeometry(axis, broken, line, face),
      broken ? "Rupture fictive" : "Tablier fictif",
      gold,
    );
  }
  if (step === 2) {
    const gallery = galleryLevel(axis);
    wall = {
      top: axis.rows.map((r) => pos(r, elevation(r.z))),
      sides: axis.rim.map((edge) => edge.map((r) => pos(r, elevation(r.z)))),
      base: elevation(
        Math.min(gallery - 115, ...axis.rim.flat().map((r) => r.z - 10)),
      ),
    };
    face(cutFloor(axis, wall.base), "#243c49");
    for (let i = 0; i < 10; i++) {
      const f = 0.28 + i * 0.044;
      line(
        [
          pos(at(axis, f), elevation(gallery)),
          pos(at(axis, f + 0.029), elevation(gallery)),
        ],
        gold,
        4,
      );
    }
    marker(at(axis, 0.45), elevation(gallery), "Galerie fictive", gold);
    const r = at(axis, 0.82);
    marker(r, (elevation(r.z) + wall.base) / 2, "Nature inconnue", "#dce6e9");
  }
  return { lines, labels, faces, wall };
}
