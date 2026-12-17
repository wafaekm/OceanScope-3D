export function earth() {
  const canvas = document.querySelector("#earth"),
    ctx = canvas.getContext("2d");
  let texture,
    params,
    queued = false;
  const map = document.createElement("canvas");
  map.width = 2048;
  map.height = 1024;
  const c = map.getContext("2d");
  Promise.all(
    Array.from({ length: 32 }, async (_, i) => {
      const x = i % 8,
        y = i >> 3,
        img = new Image();
      img.src =
        "./Cesium/Assets/Textures/NaturalEarthII/2/" +
        x +
        "/" +
        (3 - y) +
        ".jpg";
      await img.decode();
      c.drawImage(img, x * 256, y * 256);
    }),
  )
    .then(() => {
      texture = c.getImageData(0, 0, 2048, 1024).data;
      if (params) draw(...params);
    })
    .catch(() => {});
  function draw(lon, lat, r) {
    params = [lon, lat, r];
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const [x0, y0, range] = params;
      const scale = Math.min(1, 1100 / Math.max(innerWidth, innerHeight));
      const w = (canvas.width = Math.round(innerWidth * scale)),
        h = (canvas.height = Math.round(innerHeight * scale));
      const img = ctx.createImageData(w, h),
        data = img.data,
        rad = Math.PI / 180;
      const cs = Math.cos(y0 * rad),
        sn = Math.sin(y0 * rad),
        f = 0.866 * Math.max(w, h),
        a = 1 + range / 6371000;
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const x = (i - w / 2) / f,
            y = (h / 2 - j) / f,
            d = 1 - (a * a - 1) * (x * x + y * y),
            k = 4 * (j * w + i);
          if (d < 0) continue;
          const t = (a - Math.sqrt(d)) / (1 + x * x + y * y),
            z = a - t,
            b = y * t;
          const u = Math.atan2(x * t, z * cs - b * sn) / rad + x0,
            v = Math.asin(Math.max(-1, Math.min(1, b * cs + z * sn))) / rad;
          const o =
            4 *
            (Math.min(1023, Math.floor(((90 - v) * 1024) / 180)) * 2048 +
              Math.floor((((u + 540) % 360) * 2048) / 360));
          const glow = Math.pow(1 - Math.sqrt(d), 3);
          for (let n = 0; n < 3; n++)
            data[k + n] =
              (texture?.[o + n] ?? [37, 94, 152][n]) * (1 - glow * 0.7) +
              glow * [73, 139, 203][n];
          data[k + 3] = 255;
        }
      ctx.putImageData(img, 0, 0);
    });
  }
  return draw;
}
