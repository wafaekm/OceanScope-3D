import { sceneGeometry, sectionEnds } from "./crossing-model.js";

export function crossingScene(C, scene, setCut) {
  let group, geometry;
  function clear() {
    if (group) scene.primitives.remove(group);
    group = geometry = undefined;
    setCut(null);
  }
  function show(profiles, selected, step, notch) {
    clear();
    geometry = sceneGeometry(profiles, selected, step, notch);
    if (geometry.wall) setCut(sectionEnds(profiles[selected]));
    if (!scene) return;
    group = scene.primitives.add(new C.PrimitiveCollection());
    const world = ([x, y, z]) => C.Cartesian3.fromDegrees(x, y, z);
    const format = C.PerInstanceColorAppearance.FLAT_VERTEX_FORMAT;
    const colored = (shape, color) =>
      new C.GeometryInstance({
        geometry: shape,
        attributes: {
          color: C.ColorGeometryInstanceAttribute.fromColor(
            C.Color.fromCssColorString(color),
          ),
        },
      });
    const solids = geometry.faces.map(({ points, color }) =>
      colored(
        C.PolygonGeometry.fromPositions({
          positions: points.map(world),
          perPositionHeight: true,
          vertexFormat: format,
        }),
        color,
      ),
    );
    if (geometry.wall) {
      const { top, sides, base } = geometry.wall;
      const wall = (edge, offset, color) =>
        colored(
          new C.WallGeometry({
            positions: edge.map(([x, y]) => world([x + offset, y, 0])),
            maximumHeights: edge.map((p) => p[2]),
            minimumHeights: edge.map(() => base),
            vertexFormat: format,
          }),
          color,
        );
      solids.push(
        wall(top, 0.0005, "#374957"),
        ...sides.map((s) => wall(s, 0, "#526875")),
      );
    }
    if (solids.length) {
      group.add(
        new C.Primitive({
          geometryInstances: solids,
          appearance: new C.PerInstanceColorAppearance({
            flat: true,
            translucent: false,
            closed: false,
          }),
          asynchronous: false,
          allowPicking: false,
        }),
      );
    }
    const paths = group.add(new C.PolylineCollection());
    for (const { points, color, width } of geometry.lines) {
      paths.add({
        positions: points.map(world),
        width,
        material: C.Material.fromType("Color", {
          color: C.Color.fromCssColorString(color),
        }),
      });
    }
    scene.requestRender();
  }
  function paint(ctx, project) {
    if (!geometry) return;
    ctx.save();
    if (!scene) {
      const trace = (points) => {
        ctx.beginPath();
        let start = true;
        for (const point of points) {
          const p = project(...point);
          if (!p) {
            start = true;
            continue;
          }
          if (start) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
          start = false;
        }
      };
      if (!geometry.wall)
        for (const { points, color } of geometry.faces) {
          trace(points);
          ctx.fillStyle = color;
          ctx.fill();
        }
      if (geometry.wall) {
        const { top, base } = geometry.wall;
        trace([
          ...top,
          ...top
            .slice()
            .reverse()
            .map(([x, y]) => [x, y, base]),
        ]);
        ctx.fillStyle = "#374957";
        ctx.fill();
      }
      for (const { points, color, width } of geometry.lines) {
        trace(points);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      }
    }
    ctx.font = "600 12px system-ui";
    ctx.textAlign = "center";
    const { width, height, offsetLeft, offsetTop } = ctx.canvas;
    const used = ["studyPlate", "studyFrame"].map((id) => {
      const { x, y, width, height } = document
        .getElementById(id)
        .getBoundingClientRect();
      return {
        x: x + width / 2 - offsetLeft,
        y: y + height / 2 - offsetTop,
        half: width / 2,
        tall: height / 2,
      };
    });
    for (const { point, color, text } of geometry.labels) {
      const p = project(...point);
      if (!p || p.x < 0 || p.y < 0 || p.x > width || p.y > height) continue;
      const half = Math.ceil(ctx.measureText(text).width / 2) + 10;
      const x = Math.max(half + 3, Math.min(width - half - 3, p.x));
      const offsets = [-26, 28, -52, 54, 80];
      const y = offsets
        .map((o) => p.y + o)
        .find(
          (v) =>
            v > 14 &&
            v < height - 12 &&
            used.every(
              (b) =>
                Math.abs(v - b.y) > 14 + b.tall ||
                Math.abs(x - b.x) > half + b.half + 4,
            ),
        );
      if (y === undefined) continue;
      used.push({ x, y, half, tall: 11 });
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#102a39f2";
      ctx.beginPath();
      ctx.roundRect(x - half, y - 11, 2 * half, 22, 6);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillText(text, x, y + 4);
    }
    ctx.restore();
  }
  return { clear, show, paint, projected: !scene };
}
