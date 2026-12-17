import { index, elevation } from "./terrain.js";
export function flight(a, b, f) {
  const u = Math.max(0, Math.min(1, f)),
    t = u * u * (3 - 2 * u);
  return a.map((v, i) => {
    let delta = b[i] - v;
    if (i === 2) delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    return v + delta * t;
  });
}
export function clearance(grid, [x, y, heading, pitch, range, depth]) {
  const offset = range * Math.cos(pitch);
  const eye = index(
    x - (offset * Math.sin(heading)) / 90200,
    y - (offset * Math.cos(heading)) / 110950,
  );
  const floor = Math.max(
    ...[-722, -721, -720, -1, 0, 1, 720, 721, 722].map((i) =>
      elevation(grid[eye + i] ?? 0),
    ),
  );
  const rise = range * Math.sin(pitch);
  const aim = Math.max(depth, floor + 320 - rise);
  return { aim, metres: Math.max(0, -(aim + rise) / 9) };
}
