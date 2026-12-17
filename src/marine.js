export const stations = [
  [-6.3, 35.9],
  [-6.06, 36],
  [-6, 35.78],
  [-5.83, 35.92],
  [-5.68, 35.98],
  [-5.6, 35.95],
  [-5.48, 36.03],
  [-5.37, 35.97],
  [-5.23, 36.1],
  [-5.12, 35.81],
  [-4.88, 36.22],
  [-4.77, 35.95],
  [-4.6, 35.58],
];
export const keys = [
  "wave_height",
  "wave_direction",
  "ocean_current_velocity",
  "ocean_current_direction",
  "sea_surface_temperature",
];
export function url(points) {
  return (
    "https://marine-api.open-meteo.com/v1/marine?latitude=" +
    points.map((p) => p[1]) +
    "&longitude=" +
    points.map((p) => p[0]) +
    "&hourly=" +
    keys +
    "&forecast_days=3"
  );
}
export function valid(data) {
  return (
    Array.isArray(data) &&
    data.length === stations.length &&
    data.every(
      (d) =>
        d.hourly?.time?.length === 72 &&
        keys.every(
          (k) =>
            d.hourly[k]?.length === 72 && d.hourly[k].some(Number.isFinite),
        ),
    )
  );
}
export function nearest(data, x, y) {
  let best = Infinity,
    station;
  for (const d of data) {
    const dist = ((d.longitude - x) * 0.81) ** 2 + (d.latitude - y) ** 2;
    if (dist < best) {
      best = dist;
      station = d;
    }
  }
  return station;
}
export function values(d, t) {
  return keys.map((k) => d.hourly[k][t]);
}
