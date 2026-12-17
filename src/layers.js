import { index, height } from "./terrain.js";
import { stations } from "./marine.js";
export const groups = {
  PRT: ["Ports", "#ffc062", "⚓"],
  LTHSE: ["Phares", "#ffe4a3", "✦"],
  BCH: ["Plages", "#a4f6c6", "≋"],
  MT: ["Sommets", "#e6e9ed", "▲"],
  SHOL: ["Hauts-fonds", "#69dbff", "◇"],
  CET: ["Cétacés · archives", "#e9a1ff", "◉"],
  WIND: ["Vent à 10 m", "#c4f6ff", "↑"],
  SEA: ["Mailles marines", "#65eedb", "+"],
};
const species = {
  "Orcinus orca": "Orque",
  "Physeter macrocephalus": "Grand cachalot",
  "Globicephala melas": "Globicéphale noir",
  "Delphinus delphis": "Dauphin commun",
  "Stenella coeruleoalba": "Dauphin bleu et blanc",
  "Tursiops truncatus": "Grand dauphin",
};
export function windURL() {
  return (
    "https://api.open-meteo.com/v1/forecast?latitude=" +
    stations.map((p) => p[1]) +
    "&longitude=" +
    stations.map((p) => p[0]) +
    "&hourly=wind_speed_10m,wind_direction_10m&forecast_days=3&cell_selection=sea"
  );
}
export function windForHour(wind, time) {
  return wind.flatMap((d) => {
    const i = d.hourly.time.indexOf(time),
      speed = d.hourly.wind_speed_10m[i],
      direction = d.hourly.wind_direction_10m[i];
    return Number.isFinite(speed) && Number.isFinite(direction)
      ? [
          {
            x: d.longitude,
            y: d.latitude,
            kind: "WIND",
            name: "Vent à 10 m",
            speed,
            direction,
            source: "Open-Meteo",
            link: "https://open-meteo.com/en/docs",
          },
        ]
      : [];
  });
}
const $ = (s) => document.querySelector(s);
export function layers(ctx, project, z, geo, archive, focus) {
  const points = geo.features.map((f) => ({
    ...f.properties,
    x: f.geometry.coordinates[0],
    y: f.geometry.coordinates[1],
  }));
  let wind = archive,
    marine = [],
    hits = [],
    selected = [],
    cursor = 0,
    mode = 3;
  const enabled = new Set();
  const toggle = $("#catalog"),
    panel = $("#layers"),
    popup = $("#feature");
  const close = () => {
    popup.hidden = true;
    selected = [];
  };
  function label() {
    toggle.querySelector("b").textContent = enabled.size;
  }
  function open(v) {
    panel.hidden = !v;
    toggle.classList.toggle("on", v);
    if (v) close();
    toggle.setAttribute("aria-expanded", v);
  }
  toggle.onclick = () => open(panel.hidden);
  $("#dismiss").onclick = () => {
    if (!panel.hidden && innerWidth > 740 && $("#chooser").hidden)
      $("#fold").click();
    open(false);
  };
  $("#hideFeature").onclick = close;
  function info() {
    const p = selected[cursor];
    if (!p) return;
    const type = p.kind;
    $("#category").textContent = groups[type][0] + "  /  " + p.source;
    $("#objectName").textContent = species[p.name] || p.name;
    $("#objectData").textContent =
      type === "CET"
        ? p.name +
          " · " +
          p.date +
          " · Incertitude " +
          Math.round(p.uncertainty) +
          " m"
        : type === "WIND"
          ? p.speed +
            " km/h · provenance " +
            p.direction +
            "° · " +
            p.hour +
            " UTC"
          : type === "SEA"
            ? p.details
            : p.country +
              " · " +
              p.y.toFixed(4) +
              "° N  " +
              (-p.x).toFixed(4) +
              "° O";
    $("#ref").href = p.link;
    $("#nextFeature").hidden = selected.length < 2;
    $("#nextFeature").textContent =
      cursor + 1 + " / " + selected.length + "  ›";
    popup.hidden = false;
  }
  $("#nextFeature").onclick = () => {
    cursor = (cursor + 1) % selected.length;
    info();
  };
  $("#focus").onclick = () => {
    const p = selected[cursor];
    focus(p.x, p.y, p.kind);
    close();
  };
  function setup() {
    $("#options").replaceChildren();
    for (const [k, [name, color, icon]] of Object.entries(groups)) {
      const el = document.createElement("label");
      const n =
        k === "WIND" || k === "SEA"
          ? marine.filter((v) => v.kind === k).length
          : points.filter((v) => v.kind === k).length;
      el.innerHTML =
        '<i style="color:' +
        color +
        '">' +
        icon +
        "</i><span>" +
        name +
        "</span><b>" +
        n +
        '</b><input type="checkbox" aria-label="' +
        name +
        '">';
      const input = el.querySelector("input");
      input.checked = enabled.has(k);
      input.disabled = !n;
      input.onchange = () => {
        if (input.checked) enabled.add(k);
        else enabled.delete(k);
        close();
        label();
      };
      $("#options").append(el);
    }
    label();
  }
  $("#clear").onclick = () => {
    enabled.clear();
    close();
    setup();
  };
  let generation = 0;
  let initial;
  function update(data, t) {
    initial ??= data;
    const hour = data[0].hourly.time[t];
    marine = [
      ...windForHour(data === initial ? archive : wind, hour).map((p) => ({
        ...p,
        hour: hour.replace("T", " "),
        source:
          data === initial || wind === archive
            ? "Open-Meteo · archive"
            : "Open-Meteo",
      })),
      ...data.map((d, i) => ({
        kind: "SEA",
        x: d.longitude,
        y: d.latitude,
        name: "Maille " + (i + 1),
        details:
          (d.hourly.sea_surface_temperature[t] ?? "—") +
          " °C · vagues " +
          (d.hourly.wave_height[t] ?? "—") +
          " m · " +
          hour.replace("T", " ") +
          " UTC",
        source: "Open-Meteo",
        link: "https://open-meteo.com/en/docs/marine-weather-api",
      })),
    ];
    if (selected.some((p) => ["WIND", "SEA"].includes(p.kind))) {
      selected = selected
        .map((p) =>
          ["WIND", "SEA"].includes(p.kind)
            ? marine.find(
                (q) => q.kind === p.kind && q.x === p.x && q.y === p.y,
              )
            : p,
        )
        .filter(Boolean);
      if (!selected.length) close();
      else {
        cursor = Math.min(cursor, selected.length - 1);
        info();
      }
    }
    setup();
  }
  return {
    update,
    async sync(data, t) {
      const id = ++generation;
      wind = archive;
      try {
        const r = await fetch(windURL(), {
          signal: AbortSignal.timeout(11000),
        });
        const a = await r.json();
        if (
          generation === id &&
          r.ok &&
          Array.isArray(a) &&
          a.length === stations.length &&
          windForHour(a, data[0].hourly.time[0]).length
        )
          wind = a;
      } catch {}
      if (generation === id) update(data, t());
    },
    hide() {
      open(false);
      close();
      hits = [];
    },
    click(x, y) {
      const target = hits.find((v) => Math.hypot(x - v.x, y - v.y) < 17);
      close();
      open(false);
      if (!target) return false;
      selected = target.items;
      cursor = 0;
      info();
      return true;
    },
    draw(current) {
      mode = current;
      hits = [];
      for (const p of [...marine, ...points]) {
        if (!enabled.has(p.kind)) continue;
        const h = z[index(p.x, p.y)];
        const a = project(p.x, p.y, height(h, mode === 3) + 65);
        if (
          !a ||
          a.x < 10 ||
          a.x > innerWidth - 10 ||
          a.y < 75 ||
          a.y > innerHeight - 100
        )
          continue;
        let hit = hits.find((v) => Math.hypot(a.x - v.x, a.y - v.y) < 26);
        if (hit) hit.items.push(p);
        else hits.push({ x: a.x, y: a.y, items: [p] });
      }
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const { x, y, items } of hits) {
        const p = items[0],
          k = p.kind,
          [, c, icon] = groups[k];
        ctx.beginPath();
        ctx.arc(x, y, 11.5, 0, Math.PI * 2);
        ctx.fillStyle = "#061c2feb";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = c;
        ctx.stroke();
        ctx.save();
        ctx.translate(x, y);
        ctx.font = "bold 13px system-ui";
        ctx.fillStyle = c;
        if (k === "WIND" && items.length === 1) {
          const rad = ((p.direction + 180) * Math.PI) / 180;
          const q = project(
            p.x + 0.009 * Math.sin(rad),
            p.y + 0.0073 * Math.cos(rad),
            height(z[index(p.x, p.y)], mode === 3) + 65,
          );
          if (q) ctx.rotate(Math.atan2(q.x - x, y - q.y));
        }
        ctx.fillText(items.length > 1 ? String(items.length) : icon, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    },
  };
}
