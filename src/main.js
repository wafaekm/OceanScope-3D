import { guide, reading } from "./story";
import { crossing, studyRoute } from "./crossing.js";
import { crossingProfiles, at, cutWidth } from "./crossing-model.js";
import { crossingScene } from "./crossing-scene.js";
import { atlas, inPort, inRegion, softwareTiles } from "./atlas.js";
import { earth } from "./earth.js";
import { controls } from "./interface.js";
import { profiler } from "./profile.js";
import { flight, clearance } from "./dive.js";
import { cesiumCity, buildingAt, ground } from "./city.js";
import { localData } from "./terrain";
import { layers } from "./layers";
import { glints } from "./sea";
import { height, loadCoast } from "./terrain";
import { software } from "./software";
import { createCurrent, surfaceTracks } from "./current";
import "cesium/Build/Cesium/Widgets/widgets.css";
import { stations, valid, url, nearest, values } from "./marine";
import { mesh, texture, index, palettes, elevation } from "./terrain";
const $ = (s) => document.querySelector(s);
const notice = $("output");
let timer;
function message(s) {
  clearTimeout(timer);
  notice.hidden = false;
  notice.textContent = s;
  timer = setTimeout(() => (notice.hidden = true), 3200);
}
async function start() {
  window.CESIUM_BASE_URL = "./Cesium/";
  const script = document.createElement("script");
  script.src = "./Cesium/Cesium.js";
  const loaded = new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = reject;
  });
  document.head.append(script);
  const [buffer, archive, geo, wind, landGrid, local] = await Promise.all([
    fetch("./etopo.bin").then((r) => r.arrayBuffer()),
    fetch("./archive.json").then((r) => r.json()),
    fetch("./observations.geojson").then((r) => r.json()),
    fetch("./wind.json").then((r) => r.json()),
    fetch("./land.bin")
      .then((r) => r.arrayBuffer())
      .then((b) => new Int16Array(b)),
    localData(),
    loaded,
    loadCoast().catch(() => null),
  ]);
  const C = window.Cesium,
    original = new Int16Array(buffer),
    z = original.slice();
  const cut = profiler(C, original, message);
  let study;
  let travel = null,
    submerged = false;
  for (let k = 0; k < z.length; k++) if (z[k] >= 0) z[k] = landGrid[k];
  let catalog;
  let widget;
  try {
    widget = new C.CesiumWidget("map", {
      baseLayer: false,
      skyBox: false,
      skyAtmosphere: false,
      sun: false,
      moon: false,
      scene3DOnly: true,
      requestRenderMode: true,
      maximumRenderTimeChange: Infinity,
    });
  } catch {
    widget = null;
  }
  const flat = widget ? null : software(z);
  const { scene, camera, canvas } = widget || flat;
  if (!flat) {
    scene.msaaSamples = 4;
    scene.backgroundColor = C.Color.fromCssColorString("#69a7c4");
    scene.screenSpaceCameraController.enableInputs = false;
  }
  const xyz = C.Cartesian3.fromDegrees;
  let data = archive,
    t = 9,
    mode = 3,
    point = [-5.6, 35.95],
    flow = false,
    dive = false,
    playing = false,
    rate = 1;
  let gpu,
    reference = null;
  try {
    if (flat) throw Error("Rendu logiciel");
    gpu = createCurrent($("#gpu"), z, C, camera);
  } catch (error) {
    if (!flat) console.error(error);
    $("#flow").title = "Courants de surface · CPU";
    gpu = surfaceTracks(
      $("#overlay").getContext("2d"),
      (a, b) => project(a, b),
      (a, b) => z[index(a, b)],
    );
  }
  $("#info").onclick = () => $("dialog").showModal();
  let x, y, heading, pitch, range, depth;
  let detail = false,
    detailMesh,
    farBed,
    makeMesh,
    seaLight,
    land,
    sea,
    material,
    orbit = false;
  let buildings,
    selected,
    place,
    world = false,
    ionMode = false,
    approach = null,
    loading = false;
  const globe = flat ? earth() : null;
  const sync = atlas(
    C,
    scene,
    () => {
      if (mode !== 3 || dive) layer(3);
      if (!inRegion(x, y) || range > 140000) reset(4);
      ionMode = true;
      switchDetail(false);
      position();
    },
    message,
  );
  const city = $("#city");
  async function loadTiles() {
    if (loading) return;
    loading = true;
    $("#tileState").textContent = "Chargement des tuiles…";
    try {
      if (flat) local.city = await softwareTiles(C, local.city.buildings);
      else {
        buildings = await C.Cesium3DTileset.fromUrl("./tiles/tileset.json", {
          maximumScreenSpaceError: 10,
        });
        buildings.tileFailed.addEventListener(() => {
          $("#tileState").textContent = "Tuile indisponible";
        });
        scene.primitives.add(buildings);
      }
      $("#tileState").textContent = "3D Tiles · 2 147 bâtiments";
    } catch {
      if (!flat) buildings = scene.primitives.add(cesiumCity(C, local.city));
      $("#tileState").textContent = "Repli sur le maillage local";
    }
    position();
  }
  city.onchange = () => {
    inspect();
    position();
  };
  $("#visit").onclick = () => {
    const start = [x, y, heading, pitch, range, depth];
    city.checked = true;
    if (mode !== 3 || dive) layer(3);
    reset();
    approach = { start, time: performance.now() };
    if (innerWidth <= 740 && !$("#chooser").hidden) $("#fold").click();
  };
  $("#world").onclick = () => {
    if (world) {
      reset();
      return;
    }
    if (mode !== 3 || dive) layer(3);
    reset();
    range = 15600000;
    pitch = 1.56;
    position();
    if (innerWidth <= 740 && !$("#chooser").hidden) $("#fold").click();
  };

  function inspect(b) {
    selected = b;
    $("#building").hidden = !b;
    if (b) $("section").hidden = true;
    $("#bname").textContent = b
      ? b.name || "Bâtiment " + b.id
      : "2 147 bâtiments";
    $("#binfo").textContent = b
      ? b.area.toLocaleString("fr-FR") +
        " m² au sol · " +
        b.height.toLocaleString("fr-FR") +
        " m " +
        {
          height: "(hauteur OSM)",
          levels: "(calcul sur " + b.levels + " niveaux)",
          estimate: "(estimation)",
        }[b.method]
      : "3 hauteurs renseignées, 105 déduites des étages et 2 039 estimées.";
    $("#burl").hidden = !b;
    if (b) $("#burl").href = "https://www.openstreetmap.org/way/" + b.id;
    $("#unselect").hidden = !b;
  }
  $("#unselect").onclick = () => inspect();
  const views = [
    innerWidth < 600
      ? [-5.58, 35.953, 0, 1.14, 110500, -2800]
      : [-5.635, 35.953, 0, 1.14, 83400, -2800],
    [-5.55, 35.955, 0, 1.47, 98000, 0],
    [-5.435, 35.98, -1.76, 0.36, 30400, -4800],
    [-5.56, 35.96, -1.64, 0.32, 9300, -5800],
    [-5.349, 36.133, 0.98, 0.37, 5900, 115],
    [-5.3563, 36.1417, 1.49, 0.32, 1880, 104],
  ];
  function position() {
    seaLight?.invalidate();
    const global =
      mode === 3 && !dive && (ionMode || range > 126000 || !inRegion(x, y));
    if (global !== world) {
      if (!global && !detail) depth = 0;
      world = global;
      sync(world);
      $("section").hidden = true;
      inspect();
      $("#world").lastChild.textContent = world ? "Détroit" : "Globe";
      $("#viewMenu span").textContent = world
        ? "Globe terrestre"
        : "Détroit de Gibraltar";
      $("#earth").hidden = !flat || !world;
      if (flat) {
        $("#tilt").disabled = world;
        $("#orbit").disabled = world;
        if (world) {
          heading = 0;
          orbit = false;
          $("#orbit").classList.remove("on");
          $("#tilt").classList.remove("on");
          $("#tilt").setAttribute("aria-pressed", false);
        }
      }
    }
    $("#gpu").hidden = world || dive || !flow;
    if (sea) sea.show = !detail && !world && mode === 3;
    if (buildings) buildings.show = detail && city.checked && !world;
    if (detail && city.checked && !world) loadTiles();

    $("#center").textContent =
      Math.abs(y).toFixed(4) +
      (y < 0 ? "° S   " : "° N   ") +
      Math.abs(x).toFixed(4) +
      (x < 0 ? "° O" : "° E");
    if (world && flat) return globe(x, y, range);
    if (world && ionMode)
      depth = scene.globe.getHeight(C.Cartographic.fromDegrees(x, y)) ?? 0;
    if (detail) {
      const offset = range * Math.cos(pitch);
      const floor = ground(
        local.grid,
        x - (offset * Math.sin(heading)) / 90200,
        y - (offset * Math.cos(heading)) / 110950,
      );
      depth = Math.max(
        range > 3800 ? 115 : 104,
        floor + 85 - range * Math.sin(pitch),
      );
    }
    if (dive) {
      const safe = clearance(z, [
        x,
        y,
        heading,
        pitch,
        range,
        travel ? depth : views[3][5],
      ]);
      depth = safe.aim;
      submerged = safe.metres > 0;
      const attenuation = Math.min(1, safe.metres / 550);
      document.body.classList.toggle("sub", submerged);
      $("#water").style.opacity = String(Math.min(0.74, safe.metres / 45));
      $("#water").style.filter = "brightness(" + (1 - 0.67 * attenuation) + ")";
      if (material) material.uniforms.sub = Math.min(1, safe.metres / 50);
      $("#station").textContent = submerged
        ? "IMMERSION · " + Math.round(safe.metres) + " m"
        : travel
          ? "TRANSIT · CHENAL"
          : "AU-DESSUS DE LA SURFACE";
    }
    $("#north").style.transform = "rotate(" + -heading + "rad)";
    if (flat)
      return flat.position(
        x,
        y,
        range,
        heading,
        pitch,
        depth,
        dive && submerged,
        mode === 3,
        detail ? local.grid : null,
        detail && city.checked ? local.city : null,
      );
    if (land) {
      const far = mode !== 3 && range >= 80000 && !dive;
      if (far && !farBed) farBed = makeMesh(false, false, 2);
      land.show = mode !== 3 && !far;
      if (farBed) farBed.show = far;
    }
    camera.lookAt(
      xyz(x, y, depth),
      new C.HeadingPitchRange(heading, -pitch, range),
    );
    camera.lookAtTransform(C.Matrix4.IDENTITY);
    scene.backgroundColor = C.Color.fromCssColorString(
      world ? "#06182c" : dive && submerged ? "#084057" : "#69a7c4",
    );
    scene.requestRender();
  }
  function switchDetail(v) {
    if (v === detail) return;
    detail = v;
    document.body.classList.toggle("urban", v);
    if (!flat) {
      if (detail && !detailMesh) detailMesh = makeMesh(true, true);
      if (detailMesh) detailMesh.show = detail;
      sea.show = !detail && mode === 3;
      material.uniforms.localView = detail ? 1 : 0;
      material.uniforms.image = detail
        ? local.render()
        : texture(z, mode, data, t);
    }
  }
  function reset(n = 0) {
    approach = null;
    ionMode = false;
    travel = null;
    place = null;
    $("#search").value = "";
    $("section").hidden = true;
    cut.close();
    if (n >= 4 && mode !== 3) layer(3);
    const changed = detail !== n >= 4;
    switchDetail(n >= 4);

    inspect();
    orbit = false;
    $("#orbit").classList.remove("on");
    dive = n === 3;
    catalog?.hide();
    $("#catalog").hidden = dive;
    document.body.classList.toggle("sub", dive);
    $("#gpu").hidden = dive || !flow;
    $("#flow").disabled = dive || !gpu;
    $("#station").hidden = !dive;
    [x, y, heading, pitch, range, depth] = views[n];
    $("#dive span").textContent = dive ? "Surface" : "Plonger";
    $("#dive").classList.toggle("on", dive);
    $("#viewMenu span").textContent = dive
      ? "En immersion"
      : document.querySelectorAll("#views button")[n >= 4 ? n - 1 : n]
          .textContent;
    document
      .querySelectorAll("#views button")
      .forEach((el, i) =>
        el.classList.toggle("on", (i >= 3 ? i + 1 : i) === n),
      );
    if (material) material.uniforms.sub = dive ? 1 : 0;
    if (mode === 3 && !dive && !detail) depth = 0;
    position();
    if (changed && flat)
      flat.paint(detail ? local.render() : texture(z, mode, data, t));
  }
  reset();
  document
    .querySelectorAll("#views button")
    .forEach((el, i) => (el.onclick = () => reset(i >= 3 ? i + 1 : i)));
  $("#orbit").onclick = () => {
    orbit = !orbit;
    $("#orbit").classList.toggle("on", orbit);
  };

  const initial = texture(z, mode, data, t);

  if (flat) flat.paint(initial);
  else {
    material = new C.Material({
      fabric: {
        type: "OceanRelief",
        uniforms: {
          insetMap: local.inset,
          image: initial,
          sub: 0.0,
          localView: 0.0,
          sliceEnds: new C.Cartesian4(),
        },
        source: `
uniform sampler2D image;uniform sampler2D insetMap;
uniform float sub;
uniform float localView;
uniform vec4 sliceEnds;
czm_material czm_getMaterial(czm_materialInput inputData){
czm_material m=czm_getDefaultMaterial(inputData);
if(sliceEnds.x>0.){
  vec2 axis=sliceEnds.zw-sliceEnds.xy, rel=inputData.st-sliceEnds.xy;
  float along=dot(rel,axis)/dot(axis,axis);
  float side=(rel.x*axis.y-rel.y*axis.x)/length(axis);
  if(along>0. && along<1. && side>-.0008 && side<${cutWidth}) discard;
}
float dist=length(inputData.positionToEyeEC);
vec3 rgb=texture(image,inputData.st).rgb;
if(localView>.5){
vec2 cell=inputData.st*vec2(721.,481.)-vec2(.5);
vec2 q=(cell-vec2(280.,120.))/vec2(160.,200.);
vec2 edge=min(q,1.-q);
float f=clamp(min(edge.x,edge.y)*22.,0.,1.);
rgb=mix(rgb,texture(insetMap,q).rgb,f);
}
float fog=mix(clamp((dist-52000.0)/86000.0,0.0,1.0),1.0-exp(-max(0.0,dist-1800.0)/12200.0),sub);
fog=mix(fog,clamp((dist-3000.0)/7000.0,0.0,1.0),localView);
m.diffuse=czm_gammaCorrect(mix(rgb,mix(vec3(.412,.655,.769),vec3(.02,.23,.32),sub),fog));
m.alpha=1.0;
return m;
}`,
      },
      translucent: false,
    });
    makeMesh = function (surface, fine = false, stride = 1) {
      return scene.primitives.add(
        new C.Primitive({
          show: surface,
          geometryInstances: new C.GeometryInstance({
            geometry: mesh(C, fine ? local.grid : z, surface, fine, stride),
          }),
          appearance: new C.EllipsoidSurfaceAppearance({
            material,
            flat: true,
            translucent: false,
            aboveGround: true,
          }),
          asynchronous: false,
          compressVertices: false,
        }),
      );
    };
    sea = makeMesh(true);
  }
  const fmt = (n) => n.toFixed(3).replace(".", ",");
  const coords = ([lon, lat]) => fmt(lat) + "° N · " + fmt(-lon) + "° O";
  const date = (i) =>
    new Date(data[0].hourly.time[i] + "Z").toLocaleString("fr-FR", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    }) + " UTC";
  let chapter = -1,
    savedFlow,
    savedCity;
  function evidence() {
    if (chapter === 1)
      $("#evidence").textContent =
        "Courant de surface au centre du détroit · " +
        reading(
          values(nearest(data, -5.6, 35.95), t)[2],
          date(t),
          data === archive,
        );
  }
  function refresh(change = false) {
    evidence();
    gpu?.set(data, t);
    catalog?.update(data, t);
    const d = nearest(data, ...point),
      [wave, dir, speed, bearing, temp] = values(d, t);
    $("#coords").textContent = coords(point);
    $("#time").value = t;
    $("#date").textContent = date(t);
    $("#days").innerHTML = [0, 24, 48, 71]
      .map((i) => "<span>" + date(i) + "</span>")
      .join("");
    const unit = (v, u) =>
      Number.isFinite(v) ? String(v).replace(".", ",") + u : "—";
    $("#metrics").innerHTML = [
      ["Profondeur", -z[index(...point)], " m"],
      ["Surface", temp, " °C"],
      ["Vagues", wave, " m"],
      ["Provenance", dir, "°"],
      ["Courant", speed, " km/h"],
      ["Direction", bearing, "°"],
    ]
      .map(
        ([label, v, u]) => "<div>" + label + "<b>" + unit(v, u) + "</b></div>",
      )
      .join("");
    $("#cell").textContent =
      "Maille proche · " + coords([d.longitude, d.latitude]);
    $("#delta").hidden = reference === null;
    $("#compare").textContent =
      reference === null
        ? "Comparer à cette heure"
        : "Effacer la comparaison ×";
    if (reference !== null) {
      const before = values(d, reference);
      const change = (val, i, suffix) => {
        if (!Number.isFinite(before[i]) || !Number.isFinite(val)) return "—";
        const n = +(val - before[i]).toFixed(2);
        return (n > 0 ? "+" : "") + n.toLocaleString("fr-FR") + suffix;
      };
      $("#delta").textContent =
        "Écart depuis le " +
        date(reference) +
        " · " +
        change(temp, 4, " °C") +
        " · vagues " +
        change(wave, 0, " m") +
        " · courant " +
        change(speed, 2, " km/h");
    }
    const series = d.hourly.wave_height,
      max = Math.max(0.1, ...series);
    $("#chart").innerHTML =
      '<path fill="none" stroke="#155cab" stroke-width="2" d="' +
      series
        .map((v, i) =>
          v == null
            ? ""
            : (series[i - 1] == null ? "M" : "L") +
              i * 3.35 +
              " " +
              (49 - (45 * v) / max),
        )
        .join(" ") +
      '"/><path stroke="#e65b35" d="M' +
      t * 3.35 +
      ' 0v52"/>';
    $("#legend").hidden = mode === 3;
    $("#scale").textContent =
      mode === 3 ? "Terres ×1,65" : "Fonds ×9 · Terres ×3";
    if (mode !== 3) {
      $("#bar").style.background =
        "linear-gradient(90deg," + palettes[mode] + ")";
      $("#unit").textContent = ["Profondeur · m", "Surface · °C", "Vagues · m"][
        mode
      ];
      $("#ticks").innerHTML = [
        [0, 81, 325, 731, 1300],
        [14, 17, 20, 23, 26],
        [0, 1, 2, 3, 4],
      ][mode]
        .map((v) => "<span>" + v + "</span>")
        .join("");
    }
    if (change || mode === 1 || mode === 2) {
      const next = texture(z, mode, data, t);
      if (flat) return flat.paint(next);
      material.uniforms.image = next;
      scene.requestRender();
    }
  }
  $("#compare").onclick = () => {
    reference = reference === null ? t : null;
    refresh();
    if (reference !== null)
      message("Déplace le curseur temporel pour comparer.");
  };
  $("#chart").onclick = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    t = Math.max(
      0,
      Math.min(71, Math.round(((e.clientX - box.left) * 71) / box.width)),
    );
    refresh();
  };
  refresh();
  notice.hidden = true;
  async function update() {
    const btn = $("#source");
    btn.disabled = true;
    btn.textContent = "Mise à jour…";
    try {
      const r = await fetch(url(stations), {
        signal: AbortSignal.timeout(10000),
      });
      const a = await r.json();
      if (!r.ok || !valid(a)) throw Error();
      data = a;
      t = Math.max(
        0,
        Math.min(
          71,
          Math.floor(
            (Date.now() - Date.parse(a[0].hourly.time[0] + "Z")) / 3600000,
          ),
        ),
      );
      btn.textContent = "Prévisions ↻";
    } catch {
      data = archive;
      t = 9;
      btn.textContent = "Archive 16/12/26 ↻";
      if (!study?.active)
        message("API indisponible · archive du 16 décembre 2026");
    }
    reference = null;
    catalog?.sync(data, () => t);
    btn.disabled = false;
    refresh();
  }
  $("#source").onclick = update;
  function layer(n) {
    cut.close();
    if (travel) reset();
    if (detail || world) reset(0);
    if (dive && n === 3) reset();
    mode = n;
    if (!flat) {
      if (mode !== 3 && !land) land = makeMesh(false);
      if (land) land.show = mode !== 3;
      sea.show = mode === 3;
    }
    if (!dive) depth = mode === 3 ? 0 : -2200;
    document
      .querySelectorAll("nav button")
      .forEach((el, i) => el.classList.toggle("on", i === mode));
    position();
    refresh(true);
  }
  $("nav").onclick = (e) => {
    if (e.target.tagName !== "BUTTON") return;
    layer([...$("nav").children].indexOf(e.target));
  };
  $("#time").oninput = (e) => {
    t = +e.target.value;
    refresh();
  };
  $("#speed").onclick = (e) => {
    rate = rate === 4 ? 1 : rate * 2;
    e.target.textContent = rate + "×";
  };
  $("#play").onclick = (e) => {
    playing = !playing;
    e.target.textContent = playing ? "Ⅱ" : "▶︎";
  };
  $("#reset").onclick = () => {
    $("#tilt").classList.remove("on");
    $("#tilt").setAttribute("aria-pressed", false);
    reset();
    if (mode !== 3) layer(3);
  };
  $("#cut").onclick = () => {
    if (cut.open) return cut.close();
    reset(0);
    layer(0);
    x = -5.56;
    y = 35.937;
    heading = 1.38;
    pitch = 0.91;
    range = 35900;
    depth = -4500;
    position();
    cut.start();
    $("#viewMenu span").textContent = "Détroit de Gibraltar";
  };
  $("#dive").onclick = () => {
    if (world) {
      approach = {
        start: [x, y, heading, pitch, range, depth],
        time: performance.now(),
        plunge: true,
      };
      ionMode = false;
      return;
    }

    const up = dive,
      from = [x, y, heading, pitch, range, depth];
    if (!up) {
      if (mode !== 0) layer(0);
      reset(3);
    }
    travel = {
      from,
      to: up ? views[0] : views[3],
      up,
      time: performance.now(),
      duration: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 2350,
    };
    orbit = false;
    $("#orbit").classList.remove("on");
    [x, y, heading, pitch, range, depth] = from;
    position();
  };
  $("#flow").onclick = (e) => {
    if ((detail || world) && !flow) reset();
    flow = !flow;
    if (flow) message("Courants de surface · vitesse visuelle × 972");
    $("#gpu").hidden = !flow;
    e.currentTarget.classList.toggle("on", flow);
    e.currentTarget.setAttribute("aria-pressed", flow);
  };
  function collapse(v) {
    $("section").hidden = v;
  }
  collapse(true);
  $("#collapse").onclick = () => collapse(true);
  $("#tilt").onclick = () => {
    const on = $("#tilt").classList.toggle("on");
    $("#tilt").setAttribute("aria-pressed", on);
    message(
      on ? "Glisse pour orienter la vue" : "Glisse pour déplacer la carte",
    );
  };
  let drag, pinch;
  const touches = new Map();
  function surfaceMove() {
    const near = !ionMode && inPort(x, y) && range <= 8200;
    const change = near !== detail;
    if (change) {
      switchDetail(near);
      inspect();
      depth = 0;
      $("#viewMenu span").textContent = near
        ? "Gibraltar · 3D"
        : "Détroit de Gibraltar";
    }
    position();
    if (change && flat)
      flat.paint(near ? local.render() : texture(z, 3, data, t));
  }
  function zoom(factor, pointer) {
    approach = null;
    if (study?.active) {
      range = Math.max(13000, Math.min(115000, range * factor));
      position();
      return;
    }
    if (mode === 3 && !dive) {
      const old = range;
      range = Math.max(
        ionMode ? 200 : inPort(x, y) ? 450 : 9000,
        Math.min(24000000, range * factor),
      );
      if (pointer && factor < 1 && !world) {
        let focus;
        if (flat) focus = flat.pick(...pointer);
        else if (scene.pickPositionSupported) {
          const p = scene.pickPosition(new C.Cartesian2(...pointer));
          if (p) {
            const c = C.Cartographic.fromCartesian(p);
            focus = [c.longitude, c.latitude].map(C.Math.toDegrees);
          }
        }
        if (focus && inRegion(...focus)) {
          const f = 1 - range / old;
          x += (focus[0] - x) * f;
          y += (focus[1] - y) * f;
        }
      }
      if (
        range < 13000 &&
        !detail &&
        !ionMode &&
        Math.abs(x + 5.35) < 0.074 &&
        Math.abs(y - 36.134) < 0.064
      ) {
        x += (-5.353 - x) * 0.55;
        y += (36.137 - y) * 0.55;
      }
      if (range > 130000) pitch = 1.56;
      if (!ionMode && inPort(x, y) && range < 11000 && old > range)
        pitch = Math.max(0.4, pitch - 0.16);
      if (!ionMode && !inPort(x, y)) range = Math.max(9000, range);
      surfaceMove();
      return;
    }
    range = Math.min(
      dive ? 10800 : 113000,
      Math.max(
        dive ? 4200 : Math.max(15000, (4500 - depth) / Math.sin(pitch)),
        range * factor,
      ),
    );
    position();
  }
  function gap() {
    const [a, b] = [...touches.values()];
    return Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
  }
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    inspect();
    orbit = false;
    $("#orbit").classList.remove("on");
    approach = null;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size > 1) {
      pinch = gap();
      drag = null;
      return;
    }
    drag = [
      e.clientX,
      e.clientY,
      e.button !== 0 ||
        e.shiftKey ||
        dive ||
        $("#tilt").classList.contains("on"),
      0,
    ];
  };
  canvas.onpointermove = (e) => {
    if (touches.has(e.pointerId))
      touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size > 1) {
      const next = gap();
      zoom(pinch / next);
      pinch = next;
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag[0],
      dy = e.clientY - drag[1];
    drag[0] += dx;
    drag[1] += dy;
    drag[3] += Math.abs(dx) + Math.abs(dy);
    if (study?.active) {
      heading = Math.max(0.35, Math.min(2.65, heading - dx * 0.004));
      pitch = Math.max(0.24, Math.min(1.48, pitch + dy * 0.004));
      position();
      return;
    }
    if (drag[2] && !(world && flat)) {
      heading -= dx * 0.006;
      pitch = Math.max(dive ? -0.15 : 0.24, Math.min(1.56, pitch + dy * 0.005));
      if (dive) pitch = Math.min(0.45, pitch);
      else if (!detail && mode !== 3)
        range = Math.max(range, (4200 - depth) / Math.sin(pitch));
    } else {
      if (mode === 3) {
        const f = range / (Math.max(innerWidth, innerHeight) * 0.866);
        x =
          ((((x +
            540 +
            (f * (-dx * Math.cos(heading) + dy * Math.sin(heading))) /
              (111320 * Math.max(0.1, Math.cos((y * Math.PI) / 180)))) %
            360) +
            360) %
            360) -
          180;
        y = Math.min(
          89.8,
          Math.max(
            -89.8,
            y +
              (f * (dy * Math.cos(heading) + dx * Math.sin(heading))) / 110950,
          ),
        );
        if (!ionMode && !inPort(x, y)) range = Math.max(range, 9000);
        surfaceMove();
        return;
      }
      const s = range / canvas.clientWidth;
      x = Math.max(
        -6.7,
        Math.min(
          -4.3,
          x + (s * (-dx * Math.cos(heading) + dy * Math.sin(heading))) / 90000,
        ),
      );
      y = Math.max(
        35.2,
        Math.min(
          36.8,
          y + (s * (dy * Math.cos(heading) + dx * Math.sin(heading))) / 111000,
        ),
      );
    }
    if (detail) {
      x = Math.max(-5.389, Math.min(-5.31, x));
      y = Math.max(36.1, Math.min(36.156, y));
    }
    position();
  };
  canvas.onpointercancel = (e) => {
    touches.delete(e.pointerId);
    drag = null;
  };
  canvas.onpointerup = (e) => {
    touches.delete(e.pointerId);
    const click = drag && drag[3] < 5;
    drag = null;
    if (!click || travel || world || study?.active) return;
    if (detail && flat && city.checked) {
      const b = flat.building(e.clientX, e.clientY);
      if (b) return inspect(b);
    }
    if (!cut.open && !dive && catalog.click(e.clientX, e.clientY)) {
      $("section").hidden = true;
      return;
    }
    let xy;
    if (flat) xy = flat.pick(e.clientX, e.clientY);
    else {
      if (!scene.pickPositionSupported) return;
      const p = scene.pickPosition(new C.Cartesian2(e.clientX, e.clientY));
      if (!p) return;
      const c = C.Cartographic.fromCartesian(p);
      xy = [c.longitude, c.latitude].map(C.Math.toDegrees);
    }
    if (cut.open) return cut.pick(xy);
    if (detail) {
      const b = city.checked && buildingAt(local.city, ...xy);
      inspect(b);
      if (b) return;
      if (z[index(...xy)] < 0) reset();
    }
    if (!(z[index(...xy)] < 0)) return message("Choisis un point en mer");
    point = xy;
    collapse(false);
    refresh();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.001), [e.clientX, e.clientY]);
  };
  const overlay = $("#overlay"),
    ctx = overlay.getContext("2d");
  const project = flat
    ? flat.project
    : (lon, lat, alt = 0) =>
        scene.cartesianToCanvasCoordinates(xyz(lon, lat, alt));
  catalog = layers(ctx, project, z, geo, wind, (lon, lat, kind) => {
    inspect();
    orbit = false;
    $("#orbit").classList.remove("on");
    if (detail) reset();
    x = lon;
    y = lat;
    range = kind === "WIND" ? 35000 : 19500;
    pitch = 0.69;
    depth = height(z[index(lon, lat)], mode === 3);
    if (z[index(lon, lat)] < 0) {
      point = [lon, lat];
      refresh();
    }
    position();
  });
  catalog.update(data, t);
  update();
  seaLight = glints(ctx, project, z, local.inset);
  controls(
    geo,
    (lon, lat, name) => {
      if (lat === undefined) return reset(lon);
      reset();
      x = lon;
      y = lat;
      range = 23000;
      pitch = 1.15;
      place = [name, lon, lat];
      $("#viewMenu span").textContent = name;
      position();
    },
    zoom,
    () => {
      heading = 0;
      orbit = false;
      $("#orbit").classList.remove("on");
      position();
    },
    (i) => texture(z, i, data, t),
  );
  const begin = guide(
    (i) => {
      if (chapter < 0) {
        savedFlow = flow;
        savedCity = city.checked;
      }
      chapter = i;
      reset();
      if (flow !== (i === 1 || i === 4)) $("#flow").click();
      if (i === 0) {
        city.checked = true;
        reset(5);
        $("#evidence").textContent =
          "Gibraltar · 2 147 emprises OpenStreetMap · hauteurs en partie estimées";
      } else if (i === 1) {
        layer(3);
        reset(1);
        evidence();
      } else if (i === 2) {
        layer(0);
        reset(1);
        $("#evidence").textContent =
          "NOAA ETOPO 2022 · " +
          -z[index(-5.6, 35.95)] +
          " m de profondeur à 35,95° N, 5,60° O";
      } else if (i === 3) {
        layer(0);
        $("#dive").onclick();
        $("#evidence").textContent =
          "La profondeur affichée en haut est celle de la caméra.";
      } else {
        layer(3);
        reset();
      }
    },
    () => {
      chapter = -1;
      city.checked = savedCity;
      if (flow !== savedFlow) $("#flow").onclick({ currentTarget: $("#flow") });
      position();
    },
  );
  const models = crossingProfiles(C, original);
  const studyScene = crossingScene(C, scene, (ends) => {
    if (!material) return;
    material.uniforms.sliceEnds = ends
      ? C.Cartesian4.fromArray(ends)
      : C.Cartesian4.ZERO;
    scene.requestRender();
  });
  study = crossing(
    models,
    archive,
    studyScene,
    (profiles, selected, step) => {
      const overview = step === 0 || step === 3;
      const axis = profiles[selected],
        mid = at(axis, 0.5);
      reset();
      const targetMode = overview ? 3 : 0;
      if (mode !== targetMode) layer(targetMode);
      widget?.resize();
      x = overview ? -5.651 : mid.x;
      y = overview ? 35.939 : mid.y;
      heading = overview ? 0.96 : 1.52;
      pitch = overview ? 0.96 : step === 1 ? 0.52 : 0.4;
      depth = overview ? 0 : step === 2 ? axis.low.z * 5 : -1150;
      range =
        (overview ? 48200 : axis.length * 1.34) *
        Math.max(1, canvas.clientHeight / canvas.clientWidth);
      position();
    },
    () => {
      widget?.resize();
      reset();
      if (mode !== 3) layer(3);
    },
  );
  $("#brand").addEventListener("click", () => {
    if (study.active) study.close();
  });
  function navigate() {
    const route = studyRoute(location.hash);
    if (route) {
      if (chapter >= 0) $("#leave").click();
      study.show(route.step, route.axis);
      return;
    }
    if (study.active) study.close();
    if (location.hash === "#recit") begin();
    else if (location.hash === "#courants") {
      if (chapter >= 0) $("#leave").click();
      reset();
      if (mode !== 3) layer(3);
      if (!flow) $("#flow").click();
    } else if (location.hash === "#coupe") $("#cut").click();
    else if (location.hash === "#port") reset(5);
    else if (location.hash === "#globe") $("#world").click();
    else reset(0);
  }
  navigate();
  window.addEventListener("hashchange", navigate);
  window.addEventListener("resize", () => {
    seaLight.invalidate();
    if (study.active) study.refocus();
    else if (world) position();
  });
  let rotated = 0,
    prev = 0,
    last = 0;
  function draw(now) {
    requestAnimationFrame(draw);
    if (now - prev < 32) return;
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    if (approach) {
      const f = matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : Math.min(1, (now - approach.time) / 1800);
      const u = f * f * (3 - 2 * f),
        a = approach.start,
        b = approach.plunge ? views[0] : views[5];
      [x, y, heading, pitch, range, depth] = flight(a, b, f);
      range = Math.exp(
        Math.log(Math.max(450, a[4])) * (1 - u) + Math.log(b[4]) * u,
      );
      if (f >= 1 && approach.plunge) {
        reset();
        $("#dive").click();
      } else if (f >= 1) reset(5);
      else surfaceMove();
    } else if (travel) {
      const f = (now - travel.time) / travel.duration;
      [x, y, heading, pitch, range, depth] = flight(travel.from, travel.to, f);
      position();
      if (f >= 1) {
        const up = travel.up;
        travel = null;
        if (up) {
          reset();
          layer(3);
        }
      }
    } else if (orbit && (!flat || now - rotated > 90)) {
      heading += Math.min(0.2, (now - rotated) / 1000) * 0.1;
      rotated = now;
      position();
    }
    if (playing && now - last > 1100 / rate) {
      last = now;
      t = (t + 1) % 72;
      refresh();
    }
    if (
      overlay.width !== overlay.clientWidth ||
      overlay.height !== overlay.clientHeight
    ) {
      overlay.width = overlay.clientWidth;
      overlay.height = overlay.clientHeight;
    }
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    if (study.active) return study.paint(ctx, project);
    if (world) return;
    if (dive) {
      if (!submerged) return;
      ctx.fillStyle = "#a5f2ee70";
      for (let i = 0; i < 95; i++) {
        const a = (i * 873.71 + now * 0.006) % innerWidth,
          b =
            innerHeight -
            ((i * 63.21 + now * (0.001 + 0.001 * (i % 6))) % innerHeight);
        ctx.beginPath();
        ctx.arc(a, b, 0.4 + (i % 4) * 0.28, 0, 7);
        ctx.fill();
      }
      return;
    }
    if (mode === 3)
      seaLight.paint(
        now,
        heading,
        pitch,
        nearest(data, ...point).hourly.wave_height[t] ?? 1,
        detail,
      );
    if (flow) gpu?.render(dt);
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    ctx.font = "600 14px system-ui";
    ctx.fillStyle = "white";
    ctx.shadowColor = "#03121f";
    ctx.shadowBlur = 5;
    for (const [name, lon, lat] of [
      ["Tanger", -5.81, 35.775],
      ["Tarifa", -5.605, 36.014],
      ["Gibraltar", -5.35, 36.14],
      ["Ceuta", -5.32, 35.89],
      ["Algésiras", -5.455, 36.13],
      ["Asilah", -6.03, 35.46],
    ]) {
      if (detail) continue;
      const q = project(
        lon,
        lat,
        Math.max(120, height(z[index(lon, lat)], mode === 3)),
      );
      if (
        q &&
        q.x > 26 &&
        q.x < innerWidth - 26 &&
        q.y > 90 &&
        q.y < innerHeight - 115
      ) {
        ctx.fillText(name, q.x, q.y - 18);
        ctx.beginPath();
        ctx.arc(q.x, q.y, 3, 0, 7);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;
    if (cut.open) return cut.paint(ctx, project);
    catalog.draw(mode);
    if (place) {
      const [name, lon, lat] = place,
        r = project(lon, lat, height(z[index(lon, lat)], mode === 3));
      if (r) {
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.fillStyle = "#1153a4";
        ctx.strokeStyle = "white";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -10, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    if (detail && selected) {
      const [a, b] = selected.ring[0],
        p = project(a, b, ground(local.grid, a, b) + selected.height);
      if (p) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.strokeStyle = "white";
        ctx.lineWidth = 2;
        ctx.fillStyle = "#00baad";
        ctx.fill();
        ctx.stroke();
      }
    }
    const q = project(...point, height(z[index(...point)], mode === 3));
    if (q && !$("section").hidden) {
      ctx.strokeStyle = "white";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(q.x, q.y, 11, 0, 7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(q.x, q.y, 4, 0, 7);
      ctx.fill();
    }
  }
  requestAnimationFrame(draw);
}
start().catch((e) => {
  console.error(e);
  notice.hidden = false;
  notice.textContent =
    "Chargement impossible. Vérifie WebGL 2 et le serveur local.";
});
