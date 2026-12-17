const $ = (s) => document.querySelector(s);
export function inPort(x, y) {
  return x >= -5.39 && x <= -5.31 && y >= 36.099 && y <= 36.16;
}
export function inRegion(x, y) {
  return x >= -6.7 && x <= -4.3 && y >= 35.2 && y <= 36.8;
}
export function unpack(buffer) {
  const view = new DataView(buffer);
  if (
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(8, true) !== buffer.byteLength
  )
    throw Error("GLB invalide");
  const size = view.getUint32(12, true);
  const doc = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 20, size)),
  );
  return doc.bufferViews.slice(0, 4).map((v, i) => {
    const Type = [Float32Array, Uint8Array, Float32Array, Uint32Array][i];
    return new Type(
      buffer,
      28 + size + v.byteOffset,
      v.byteLength / Type.BYTES_PER_ELEMENT,
    );
  });
}
export async function softwareTiles(C, buildings) {
  const { root } = await (await fetch("./tiles/tileset.json")).json();
  const transform = C.Matrix4.fromArray(root.transform);
  const chunks = await Promise.all(
    root.children.map(async (tile) => [
      tile.extras.ids,
      ...unpack(
        await (await fetch("./tiles/" + tile.content.uri)).arrayBuffer(),
      ),
    ]),
  );
  const count = chunks.reduce((n, c) => n + c[1].length / 3, 0);
  const pos = new Float64Array(count * 3),
    rgb = new Uint8Array(count * 3),
    tex = new Float32Array(count * 2),
    idx = new Uint32Array(chunks.reduce((n, c) => n + c[4].length, 0)),
    ids = new Uint16Array(count);
  let offset = 0,
    a = 0;
  const p = new C.Cartesian3();
  for (const [list, xyz, rgba, uv, indices] of chunks) {
    let cursor = offset;
    for (const id of list) {
      const end = cursor + buildings[id].ring.length * 5;
      ids.fill(id, cursor, end);
      cursor = end;
    }
    if (cursor - offset !== xyz.length / 3)
      throw Error("Index de tuile incohérent");
    tex.set(uv, offset * 2);
    for (let i = 0; i < xyz.length; i += 3) {
      C.Cartesian3.fromElements(xyz[i], -xyz[i + 2], xyz[i + 1], p);
      C.Matrix4.multiplyByPoint(transform, p, p);
      const q = C.Cartographic.fromCartesian(p);
      pos.set(
        [C.Math.toDegrees(q.longitude), C.Math.toDegrees(q.latitude), q.height],
        offset * 3 + i,
      );
      for (let j = 0; j < 3; j++)
        rgb[offset * 3 + i + j] = Math.round(
          255 * Math.pow(rgba[(i / 3) * 4 + j] / 255, 1 / 2.2),
        );
    }
    for (const index of indices) idx[a++] = index + offset;
    offset = cursor;
  }
  return { pos, rgb, tex, idx, ids, buildings };
}
export function atlas(C, scene, redraw, notify) {
  let natural,
    osm,
    aerial,
    terrain,
    active = false;
  const base = new C.EllipsoidTerrainProvider();
  if (scene) {
    scene.globe.show = false;
    scene.globe.baseColor = C.Color.fromCssColorString("#33668c");
    scene.screenSpaceCameraController.enableCollisionDetection = false;
    C.TileMapServiceImageryProvider.fromUrl(
      C.buildModuleUrl("Assets/Textures/NaturalEarthII"),
    )
      .then((p) => {
        natural = scene.imageryLayers.addImageryProvider(p, 0);
        scene.requestRender();
      })
      .catch(() => notify("Fond mondial indisponible"));
  }
  function sync(enabled) {
    active = enabled;
    document.body.classList.toggle("world", enabled);
    if (!scene) return;
    scene.globe.show = enabled;
    if (osm) osm.show = enabled && $("#osm").checked;
    if (aerial) aerial.show = $("#aerial").checked;
    const provider = terrain && $("#terrain").checked ? terrain : base;
    if (scene.terrainProvider !== provider) scene.terrainProvider = provider;
    scene.requestRender();
  }
  $("#ionOpen").onclick = () => $("#ion").showModal();
  $("#ionReturn").onclick = () => {
    redraw();
    $("#ion").close();
  };
  $("#ionClose").onclick = () => $("#ion").close();
  if (!scene)
    $("#ionMessage").textContent =
      "WebGL 2 indisponible. Le globe logiciel et les 3D Tiles locales restent accessibles.";
  $("#connect").disabled = !scene;
  $("#connect").onclick = async () => {
    const token = $("#token").value.trim();
    if (!token) {
      $("#ionMessage").textContent = "Saisis un jeton public de lecture.";
      return;
    }
    $("#token").value = "";
    $("#connect").disabled = true;
    $("#ionMessage").textContent = "Connexion à Cesium ion…";
    C.Ion.defaultAccessToken = token;
    const results = await Promise.allSettled([
      C.createWorldTerrainAsync(),
      C.createOsmBuildingsAsync(),
      C.createWorldImageryAsync(),
    ]);
    const failed = [];
    for (const [i, result] of results.entries()) {
      const id = ["terrain", "osm", "aerial"][i];
      const el = $("#" + id);
      if (result.status === "rejected") {
        failed.push(el.parentNode.textContent.trim());
        continue;
      }
      if (i === 0) terrain = result.value;
      if (i === 1) {
        if (osm) scene.primitives.remove(osm);
        osm = scene.primitives.add(result.value);
      }
      if (i === 2) {
        if (aerial) scene.imageryLayers.remove(aerial);
        aerial = scene.imageryLayers.addImageryProvider(result.value);
      }
      el.disabled = false;
      el.checked = true;
      el.onchange = () => sync(active);
    }
    sync(active);
    $("#connect").disabled = false;
    $("#ionMessage").textContent = failed.length
      ? "Accès indisponible pour " + failed.join(", ")
      : "Trois couches disponibles sur le globe.";
    if (failed.length < 3) {
      $("#ionReturn").hidden = false;
      redraw();
    }
  };
  return sync;
}
