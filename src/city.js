import { localWest, localNorth, localStep, w } from "./terrain.js";
export function ground(grid, x, y) {
  const u = (x - localWest) / localStep,
    v = (localNorth - y) / localStep;
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j,
    k = j * w + i;
  return (
    ((1 - a) * (grid[k] * (1 - b) + grid[k + w] * b) +
      a * (grid[k + 1] * (1 - b) + grid[k + w + 1] * b)) *
      1.65 || 0
  );
}
export function cityGeometry(source, grid) {
  const pos = [],
    rgb = [],
    tex = [],
    idx = [],
    ids = [];
  const shades = [
    [229, 219, 196],
    [215, 204, 182],
    [247, 232, 206],
    [207, 180, 152],
    [190, 193, 186],
    [251, 240, 217],
    [216, 201, 170],
  ];
  const roofs = [
    [178, 101, 72],
    [210, 140, 96],
    [210, 210, 198],
    [222, 210, 188],
    [174, 177, 170],
    [187, 132, 100],
    [204, 195, 180],
  ];
  function vertex(p, h, color, light, u, v, id) {
    pos.push(...p, h);
    rgb.push(...color.map((a) => Math.min(255, Math.round(a * light))));
    tex.push(u, v);
    ids.push(id);
  }
  source.buildings.forEach((b, id) => {
    const levels = b.ring.map(([x, y]) => ground(grid, x, y));
    const base = levels.reduce((a, x) => x + a, 0) / levels.length;
    const top = base + b.height;
    const start = pos.length / 3,
      roof = b.height > 18 ? [215, 213, 201] : roofs[b.id % roofs.length];
    for (const p of b.ring) vertex(p, top, roof, 1, -1, -1, id);
    for (let t = 0; t < b.tri.length; t += 3)
      idx.push(start + b.tri[t + 2], start + b.tri[t + 1], start + b.tri[t]);
    for (let i = 0; i < b.ring.length; i++) {
      const j = (i + 1) % b.ring.length,
        p = b.ring[i],
        q = b.ring[j];
      const dx = (q[0] - p[0]) * 90000,
        dy = (q[1] - p[1]) * 111000;
      const l = Math.max(0.1, Math.hypot(dx, dy)),
        shade = 0.68 + (0.29 * (-dy * 0.84 + dx * 0.53)) / l;
      const col =
        b.height >= 30 ? [196, 213, 218] : shades[b.id % shades.length];
      const floor = Math.min(levels[i], levels[j], base) - 3;
      const v = (top - floor) / 3.12,
        u = Math.max(1, Math.round(l / 3.5));
      const offset = pos.length / 3;
      vertex(p, floor, col, shade * 0.62, 0, v, id);
      vertex(q, floor, col, shade * 0.62, u, v, id);
      vertex(q, top, col, shade, u, 0, id);
      vertex(p, top, col, shade, 0, 0, id);
      idx.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
    }
  });
  return {
    pos: new Float64Array(pos),
    rgb: new Uint8Array(rgb),
    tex: new Float32Array(tex),
    idx: new Uint32Array(idx),
    ids: new Uint16Array(ids),
    buildings: source.buildings,
  };
}
export function cesiumCity(C, city) {
  const pos = new Float64Array(city.pos.length);
  for (let i = 0; i < pos.length; i += 3)
    C.Cartesian3.pack(
      C.Cartesian3.fromDegrees(city.pos[i], city.pos[i + 1], city.pos[i + 2]),
      pos,
      i,
    );
  function attr(
    values,
    componentsPerAttribute,
    componentDatatype,
    normalize = false,
  ) {
    return new C.GeometryAttribute({
      values,
      componentsPerAttribute,
      componentDatatype,
      normalize,
    });
  }
  const geometry = new C.Geometry({
    attributes: {
      position: attr(pos, 3, C.ComponentDatatype.DOUBLE),
      tint: attr(city.rgb, 3, C.ComponentDatatype.UNSIGNED_BYTE, true),
      facade: attr(city.tex, 2, C.ComponentDatatype.FLOAT),
    },
    indices: city.idx,
    primitiveType: C.PrimitiveType.TRIANGLES,
    boundingSphere: C.BoundingSphere.fromVertices(pos),
  });
  const appearance = new C.Appearance({
    translucent: false,
    closed: false,
    renderState: { depthTest: { enabled: true }, depthMask: true },
    vertexShaderSource: `
in vec3 position3DHigh;
in vec3 position3DLow;
in float batchId;
in vec3 tint;
in vec2 facade;
out vec3 colour;
out vec2 uv;
void main(){
vec4 p=czm_computePosition();
gl_Position=czm_modelViewProjectionRelativeToEye*p;
colour=tint;
uv=facade;
}`,
    fragmentShaderSource: `
in vec3 colour;
in vec2 uv;
void main(){
vec3 c=colour;
if(uv.y>=0.0){
vec2 v=fract(uv);
float glass=step(.24,v.x)*step(v.x,.76)*step(.3,v.y)*step(v.y,.84);
float fade=clamp(1.0-max(fwidth(uv.x),fwidth(uv.y))*1.5,0.,1.);
c=mix(c,vec3(.11,.22,.28),mix(.12,.75*glass,fade));
}
out_FragColor=vec4(czm_gammaCorrect(c),1.0);
}`,
  });
  return new C.Primitive({
    geometryInstances: new C.GeometryInstance({ geometry }),
    appearance,
    asynchronous: false,
    compressVertices: false,
  });
}
export function buildingAt(city, x, y) {
  return city.buildings.find((b) => {
    let inside = false;
    for (let i = 0, j = b.ring.length - 1; i < b.ring.length; j = i++) {
      const [u, v] = b.ring[i],
        [a, d] = b.ring[j];
      if (v > y !== d > y && x < ((a - u) * (y - v)) / (d - v) + u)
        inside = !inside;
    }
    return inside;
  });
}
export function paintCity(city, project, depth, pixels, W, H, quick) {
  const { pos, rgb, tex, idx, ids } = city;
  const screen = new Float32Array(pos.length),
    objects = new Uint16Array(W * H);
  for (let i = 0; i < pos.length; i += 3)
    project(pos[i], pos[i + 1], pos[i + 2], screen, i);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t],
      b = idx[t + 1],
      c = idx[t + 2],
      i = a * 3,
      j = b * 3,
      k = c * 3;
    const z0 = screen[i + 2],
      z1 = screen[j + 2],
      z2 = screen[k + 2];
    if (Math.min(z0, z1, z2) < 12) continue;
    const ax = screen[i],
      ay = screen[i + 1],
      bx = screen[j],
      by = screen[j + 1],
      cx = screen[k],
      cy = screen[k + 1];
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
      x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx)));
    if (x1 < x0) continue;
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
      y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)));
    if (y1 < y0) continue;
    const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(det) < 0.01) continue;
    const fog = Math.max(0, Math.min(1, (z0 - 1900) / 6800));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const l1 = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / det;
        if (l1 < -0.00001) continue;
        const l2 = ((y - ay) * (bx - ax) - (x - ax) * (by - ay)) / det;
        if (l2 < -0.00001 || l1 + l2 > 1.00001) continue;
        const l0 = 1 - l1 - l2,
          d = 1 / (l0 / z0 + l1 / z1 + l2 / z2),
          p = y * W + x;
        if (d >= depth[p]) continue;
        depth[p] = d;
        objects[p] = ids[a] + 1;
        let glass = 0;
        if (tex[a * 2] >= 0) {
          const u = (tex[a * 2] * l0 + tex[b * 2] * l1 + tex[c * 2] * l2) % 1,
            v =
              (tex[a * 2 + 1] * l0 +
                tex[b * 2 + 1] * l1 +
                tex[c * 2 + 1] * l2) %
              1;
          glass =
            quick || z0 > W * 1.65
              ? 0.15
              : u > 0.24 && u < 0.76 && v > 0.3 && v < 0.84
                ? 0.4
                : 0;
        }
        for (let n = 0; n < 3; n++) {
          const value = rgb[i + n] * l0 + rgb[j + n] * l1 + rgb[k + n] * l2;
          pixels[p * 4 + n] =
            (value * (1 - glass) + (28 + n * 20) * glass) * (1 - fog) +
            (142 + 30 * n) * fog;
        }
      }
  }
  return objects;
}
