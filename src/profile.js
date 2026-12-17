import { west, north, w, h } from "./terrain.js";
export function level(grid, lon, lat) {
  const x = (lon - west) * 240,
    y = (north - lat) * 240;
  if (x < 0 || x > w - 1 || y < 0 || y > h - 1) return NaN;
  const i = Math.min(w - 2, Math.floor(x)),
    j = Math.min(h - 2, Math.floor(y)),
    k = j * w + i,
    u = x - i,
    v = y - j;
  return (
    (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) +
    (grid[k + w] * (1 - u) + grid[k + w + 1] * u) * v
  );
}
export function transect(C, grid, a, b) {
  const route = new C.EllipsoidGeodesic(
    C.Cartographic.fromDegrees(...a),
    C.Cartographic.fromDegrees(...b),
  );
  const distance = route.surfaceDistance;
  if (!(distance >= 500))
    throw Error("Écarte les deux points d’au moins 500 m.");
  const n = Math.ceil(distance / 150);
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = route.interpolateUsingFraction(i / n);
    const x = C.Math.toDegrees(p.longitude),
      y = C.Math.toDegrees(p.latitude),
      z = level(grid, x, y);
    if (!Number.isFinite(z)) throw Error("La coupe sort de la grille.");
    return { x, y, z, m: (distance * i) / n };
  });
}
export function sample(C, grid, a, b) {
  return transect(C, grid, a, b).map(({ x, y, z, m }) => {
    if (z >= 0) throw Error("La coupe traverse la terre. Déplace B.");
    return { x, y, d: -z, m };
  });
}
export function csv(rows) {
  return [
    "distance_m,longitude_deg,latitude_deg,depth_m",
    ...rows.map(({ x, y, d, m }) =>
      [m.toFixed(1), x.toFixed(6), y.toFixed(6), d.toFixed(1)].join(","),
    ),
  ].join("\r\n");
}
const $ = (s) => document.querySelector(s);
export function profiler(C, grid, message) {
  const box = $("#profile"),
    graph = $("#plot"),
    slider = $("#cursor");
  let rows = [],
    a,
    active = 0;
  const pretty = (n) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  function show() {
    box.hidden = false;
    document.body.classList.add("survey");
    $("#cut").classList.add("on");
  }
  function close() {
    box.hidden = true;
    document.body.classList.remove("survey");
    $("#cut").classList.remove("on");
    a = null;
    rows = [];
  }
  function read(i) {
    active = Math.min(rows.length - 1, Math.max(0, Math.round(i)));
    const r = rows[active];
    slider.value = active;
    $("#readout").textContent =
      pretty(r.m / 1000) + " km · " + Math.round(r.d) + " m de fond";
    slider.setAttribute("aria-valuetext", $("#readout").textContent);
    $("#guide").style.left = (active * 100) / (rows.length - 1) + "%";
  }
  function trace(start, end) {
    rows = sample(C, grid, start, end);
    a = null;
    const deepest = rows.reduce((i, r, j) => (r.d > rows[i].d ? j : i), 0);
    const max = rows[deepest].d;
    const path = rows
      .map(
        ({ d }, i) =>
          "L" +
          ((i * 600) / (rows.length - 1)).toFixed(2) +
          " " +
          ((d / max) * 95).toFixed(2),
      )
      .join("");
    graph.innerHTML =
      '<defs><linearGradient id="ocean" x2="0" y2="1"><stop stop-color="#21b8c5"/><stop offset="1" stop-color="#123e74"/></linearGradient></defs><path fill="url(#ocean)" d="M0 0' +
      path +
      'L600 0Z"/><path stroke="#78ffdf" fill="none" stroke-width="2" vector-effect="non-scaling-stroke" d="M' +
      path.slice(1) +
      '"/><path stroke="#ffffff44" stroke-dasharray="4 5" d="M0 47.5H600"/>';
    $("#summary").textContent =
      pretty(rows.at(-1).m / 1000) + " km · max. " + Math.round(max) + " m";
    $("#transect").hidden = false;
    $("#save").disabled = false;
    slider.max = rows.length - 1;
    read(deepest);
  }
  function clear() {
    a = null;
    rows = [];
    $("#summary").textContent = "Choisis A en mer";
    $("#transect").hidden = true;
    $("#save").disabled = true;
  }
  function pick(p) {
    if (!(-level(grid, ...p) > 0)) return message("Choisis un point en mer.");
    if (!a) {
      clear();
      a = p;
      $("#summary").textContent = "Choisis B en mer";
      return;
    }
    try {
      trace(a, p);
    } catch (e) {
      message(e.message);
    }
  }
  $("#again").onclick = clear;
  $("#closePlot").onclick = close;
  $("#save").onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([csv(rows)], { type: "text/csv" }),
    );
    link.download = "OceanScope-ETOPO-2022.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  slider.oninput = () => read(+slider.value);
  function track(e) {
    const rect = graph.getBoundingClientRect();
    read(((e.clientX - rect.left) / rect.width) * (rows.length - 1));
  }
  graph.onpointerdown = (e) => {
    graph.setPointerCapture(e.pointerId);
    track(e);
  };
  graph.onpointermove = track;
  function paint(ctx, project) {
    ctx.save();
    ctx.lineWidth = 2;
    ctx.font = "bold 13px system-ui";
    ctx.textAlign = "center";
    function dot(p, name) {
      if (!p) return;
      ctx.fillStyle = name ? "#ffdb93" : "white";
      ctx.strokeStyle = "#092536";
      ctx.beginPath();
      ctx.arc(p.x, p.y, name ? 11 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#082231";
      ctx.fillText(name, p.x, p.y + 4);
    }
    if (a) dot(project(...a, 0), "A");
    if (rows.length) {
      const points = rows.map((r) => project(r.x, r.y, -9 * r.d));
      ctx.beginPath();
      for (const p of points) if (p) ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = "#002039";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = "#ffdb93";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      dot(points[0], "A");
      dot(points.at(-1), "B");
      const r = rows[active],
        p = points[active],
        q = project(r.x, r.y, 0);
      if (p && q) {
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.strokeStyle = "white";
        ctx.stroke();
        ctx.setLineDash([]);
      }
      dot(p, "");
    }
    ctx.restore();
  }
  return {
    close,
    paint,
    pick,
    get open() {
      return !box.hidden;
    },
    start() {
      show();
      trace([-5.56, 36.008], [-5.56, 35.865]);
    },
  };
}
