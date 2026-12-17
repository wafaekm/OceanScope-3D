import { paintCity } from "./city.js";
import { localWest, localNorth, localStep } from "./terrain.js";
import { west, north, w, h, height as visualHeight } from "./terrain.js";
export function view(lon, lat, r, az, tilt, target, W, H) {
  const ca = Math.cos(az),
    sa = Math.sin(az),
    ct = Math.cos(tilt),
    st = Math.sin(tilt),
    f = Math.max(W, H) * 0.8660254;
  const east = 111320 * Math.cos((lat * Math.PI) / 180);
  function transform(x, y, z, out, i) {
    const e = (x - lon) * east,
      n = (y - lat) * 110950;
    const a = e * sa + n * ca,
      b = z - target - (e * e + n * n) / 12742000;
    const d = r + a * ct - b * st;
    out[i] = W * 0.5 + (f * (e * ca - n * sa)) / d;
    out[i + 1] = H * 0.5 - (f * (a * st + b * ct)) / d;
    out[i + 2] = d;
  }
  return transform;
}
export function software(z) {
  const canvas = document.createElement("canvas");
  document.querySelector("#map").replaceChildren(canvas);
  canvas.style.touchAction = "none";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  const ctx = canvas.getContext("2d", { alpha: false });
  const vertices = new Float32Array(w * h * 3);
  let pixels,
    depth,
    uv,
    colors,
    tw,
    th,
    W,
    H,
    params,
    paintId,
    scheduled = false,
    ratio,
    objects,
    inset;
  function triangle(a, b, c) {
    const i = a * 3,
      j = b * 3,
      k = c * 3;
    const z0 = vertices[i + 2],
      z1 = vertices[j + 2],
      z2 = vertices[k + 2];
    if (z0 < 50 || z1 < 50 || z2 < 50) return;
    const ax = vertices[i],
      ay = vertices[i + 1],
      bx = vertices[j],
      by = vertices[j + 1],
      cx = vertices[k],
      cy = vertices[k + 1];
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
      x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx)));
    if (x1 < x0) return;
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
      y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)));
    if (y1 < y0) return;
    const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(det) < 0.00001) return;
    const u0 = a % w,
      v0 = (a / w) | 0,
      du1 = (b % w) - u0,
      dv1 = ((b / w) | 0) - v0,
      du2 = (c % w) - u0,
      dv2 = ((c / w) | 0) - v0;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const l1 = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / det;
        if (l1 < -0.00001) continue;
        const l2 = ((y - ay) * (bx - ax) - (x - ax) * (by - ay)) / det;
        if (l2 < -0.00001 || l1 + l2 > 1.00001) continue;
        const d = 1 / ((1 - l1 - l2) / z0 + l1 / z1 + l2 / z2),
          p = y * W + x;
        if (d >= depth[p]) continue;
        depth[p] = d;
        uv[2 * p] = u0 + d * ((l1 * du1) / z1 + (l2 * du2) / z2);
        uv[2 * p + 1] = v0 + d * ((l1 * dv1) / z1 + (l2 * dv2) / z2);
      }
  }
  function draw(quick = false) {
    if (!params || !colors) return;
    const sub = params[6],
      local = params[8];
    const { clientWidth, clientHeight } = canvas;
    ratio = Math.min(
      1,
      (quick ? (local ? 820 : 600) : 1600) /
        Math.max(clientWidth, clientHeight),
    );
    const width = Math.round(clientWidth * ratio),
      height = Math.round(clientHeight * ratio);
    if (width !== W || height !== H) {
      canvas.width = W = width;
      canvas.height = H = height;
      pixels = ctx.createImageData(W, H);
      depth = new Float32Array(W * H);
      uv = new Float32Array(W * H * 2);
    }
    depth.fill(Infinity);
    const project = view(...params.slice(0, 6), W, H);
    const step = quick
      ? local
        ? 2
        : 3
      : !params[7] && params[2] >= 80000
        ? 2
        : 1;
    for (let j = 0; j < h; j += step)
      for (let i = 0; i < w; i += step) {
        const k = j * w + i;
        project(
          local ? localWest + i * localStep : west + i / 240,
          local ? localNorth - j * localStep : north - j / 240,
          visualHeight(local ? local[k] : z[k], params[7]),
          vertices,
          k * 3,
        );
      }
    for (let j = 0; j < h - 1; j += step)
      for (let i = 0; i < w - 1; i += step) {
        const a = j * w + i,
          b = a + w * step;
        triangle(a, b, a + step);
        triangle(a + step, b, b + step);
      }
    const out = pixels.data;
    for (let p = 0; p < W * H; p++) {
      const d = depth[p],
        v = ((p / W) | 0) / H;
      const fog = local
        ? Math.min(1, Math.max(0, (d - 3000) / 7000))
        : sub
          ? 1 - Math.exp(-Math.max(0, d - 1800) / 12200)
          : Math.min(1, Math.max(0, (d - 52000) / 86000));
      const sky = sub
        ? [4, 45 + 82 * (1 - v) ** 3, 69 + 79 * (1 - v) ** 3]
        : local
          ? [107 + 80 * v, 171 + 40 * v, 210 + 20 * v]
          : [105, 167, 196];
      if (!Number.isFinite(d)) {
        out[4 * p] = sky[0];
        out[4 * p + 1] = sky[1];
        out[4 * p + 2] = sky[2];
      } else {
        const u = ((uv[p * 2] + 0.5) * tw) / w - 0.5,
          y = ((uv[p * 2 + 1] + 0.5) * th) / h - 0.5;
        const a = Math.floor(u),
          b = Math.floor(y),
          fx = u - a,
          fy = y - b;
        const q = (b * tw + a) * 4,
          r = q + tw * 4;
        const ix = (uv[p * 2] - 280) * 20,
          iy = (uv[p * 2 + 1] - 160) * 20;
        const blend =
          local && inset
            ? Math.min(
                1,
                Math.max(
                  0,
                  22 *
                    Math.min(
                      ix / 3200,
                      1 - ix / 3200,
                      iy / 4000,
                      1 - iy / 4000,
                    ),
                ),
              )
            : 0;
        const ip = ((iy | 0) * 3200 + (ix | 0)) * 4;
        for (let c = 0; c < 3; c++) {
          let rgb =
            (colors[q + c] * (1 - fx) + colors[q + 4 + c] * fx) * (1 - fy) +
            (colors[r + c] * (1 - fx) + colors[r + 4 + c] * fx) * fy;
          if (blend) rgb = rgb * (1 - blend) + blend * inset[ip + c];
          out[4 * p + c] = rgb * (1 - fog) + sky[c] * fog;
        }
      }
      out[p * 4 + 3] = 255;
    }
    objects =
      local && params[9]
        ? paintCity(params[9], project, depth, out, W, H, quick)
        : null;
    ctx.putImageData(pixels, 0, 0);
  }
  function move(...args) {
    params = args;
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        draw(true);
      });
    }
    clearTimeout(paintId);
    paintId = setTimeout(() => draw(), 135);
  }
  window.addEventListener("resize", () => move(...params));
  return {
    canvas,
    position: move,
    project(x, y, z = 0) {
      const q = [];
      view(...params.slice(0, 6), canvas.clientWidth, canvas.clientHeight)(
        x,
        y,
        z,
        q,
        0,
      );
      if (q[2] > 0) return { x: q[0], y: q[1] };
    },
    paint(img) {
      if (img.inset && !inset) {
        const c = document.createElement("canvas");
        c.width = 3200;
        c.height = 4000;
        const ic = c.getContext("2d");
        ic.drawImage(img.inset, 0, 0);
        inset = ic.getImageData(0, 0, 3200, 4000).data;
        c.width = 1;
      }
      tw = img.width;
      th = img.height;
      colors = img.getContext("2d").getImageData(0, 0, tw, th).data;
      draw();
    },
    building(x, y) {
      const p = Math.floor(y * ratio) * W + Math.floor(x * ratio);
      return objects?.[p] ? params[9]?.buildings[objects[p] - 1] : null;
    },
    pick(x, y) {
      const p = Math.floor(y * ratio) * W + Math.floor(x * ratio);
      if (params[8] && Number.isFinite(depth[p]))
        return [
          localWest + uv[p * 2] * localStep,
          localNorth - uv[p * 2 + 1] * localStep,
        ];
      return Number.isFinite(depth[p])
        ? [west + uv[p * 2] / 240, north - uv[p * 2 + 1] / 240]
        : [0, 0];
    },
  };
}
