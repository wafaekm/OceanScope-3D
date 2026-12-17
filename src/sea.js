import { index } from "./terrain.js";
export function glints(ctx, project, z, inset) {
  const sparks = Array.from({ length: 16500 }, () => [
    -6.23 + 1.4 * Math.random(),
    35.69 + 0.55 * Math.random(),
    Math.random() * 6.28,
    Math.random() * 2 + 1,
  ]).filter(([x, y]) => z[index(x, y)] < -16);
  const sample = document.createElement("canvas");
  sample.width = 800;
  sample.height = 1000;
  const mask = sample.getContext("2d");
  mask.drawImage(inset, 0, 0, 800, 1000);
  const rgb = mask.getImageData(0, 0, 800, 1000).data;
  const port = Array.from({ length: 22000 }, () => [
    -5.37 + 0.014 * Math.random(),
    36.128 + 0.022 * Math.random(),
    Math.random() * 6.28,
    1 + Math.random() * 2,
  ]).filter(([x, y]) => {
    const i =
      4 *
      (Math.floor((x + 5.37) * 20000) + 800 * Math.floor((36.153 - y) * 20000));
    return rgb[i] < 36 && rgb[i + 2] > rgb[i] + 70;
  });
  let pool = [],
    dirty = true;
  return {
    invalidate() {
      dirty = true;
    },
    paint(now, heading, pitch, swell, detail) {
      if (dirty) {
        pool = [];
        const sun = 0.5 + 0.38 * Math.sin(heading - 1.6);
        for (const [x, y, phase, frequency] of detail ? port : sparks) {
          const p = project(x, y, 0);
          if (!p || p.x < 0 || p.y < 0 || p.x > innerWidth || p.y > innerHeight)
            continue;
          const v = p.y / innerHeight;
          if (detail && v < 0.55) continue;
          const strength =
            Math.exp(
              -Math.pow((p.x / innerWidth - sun) / (0.05 + 0.12 * v), 2),
            ) *
            (1 - 0.85 * Math.sin(pitch));
          if (strength > 0.01)
            pool.push([p.x, p.y, phase, frequency, strength, v]);
        }
        dirty = false;
      }
      ctx.save();
      ctx.fillStyle = "#fffbda";
      const s = now * 0.001;
      for (const [x, y, phase, frequency, strength, v] of pool) {
        const f = Math.max(0, Math.sin(s * frequency + phase));
        ctx.globalAlpha =
          (detail ? 0.52 : 1) * strength * (0.045 + 0.65 * f ** 5);
        const length =
          (0.8 + v * 5) * (0.5 + f) * Math.min(1.7, 0.7 + swell * 0.26);
        ctx.fillRect(
          x + Math.cos(phase + s) * 1.3,
          y + Math.sin(phase + s) * 0.6,
          length,
          0.55 + f * 0.7,
        );
      }
      ctx.restore();
    },
  };
}
