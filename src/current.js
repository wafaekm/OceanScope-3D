export function field(data, t) {
  return new Float32Array(
    data.flatMap((d) => {
      const h = d.hourly,
        speed = h.ocean_current_velocity[t],
        angle = h.ocean_current_direction[t];
      if (!Number.isFinite(speed) || !Number.isFinite(angle)) return [];
      const a = (angle * Math.PI) / 180;
      return [
        d.longitude,
        d.latitude,
        speed * Math.sin(a),
        speed * Math.cos(a),
      ];
    }),
  );
}
const trailDuration = 0.45;
const seaMask = `
uniform sampler2D sea;
bool wet(vec2 p){
vec2 uv=vec2((p.x+7.)*240.,(37.-p.y)*240.+1.)/vec2(721.,481.);
return all(greaterThan(uv,vec2(0)))&&all(lessThan(uv,vec2(1)))&&texture(sea,uv).r>.5;
}`;
const motion = `#version 300 es
precision highp float;
layout(location=0) in vec3 state;
layout(location=1) in vec2 tail;
${seaMask}
uniform vec4 samples[13];
uniform int count;
uniform float delta,clockTime;
uniform bool newField;
out vec3 nextState;
out vec2 nextTail;
float hash(float n){return fract(sin(n)*43758.5453);}
vec2 rate(vec2 p,out float dist){
vec2 velocity=vec2(0);
float sum=0.;
dist=99.;
for(int i=0;i<count;i++){
vec2 r=(samples[i].xy-p)*vec2(.81,1.);
float d=dot(r,r);
dist=min(dist,d);
float w=1./(.0005+d);
sum+=w;
velocity+=samples[i].zw*w;
}
return velocity/max(sum,.00001)*.27/vec2(111.32*cos(radians(p.y)),110.95);
}
void main(){
float dist,midDist;
vec2 p=state.xy;
vec2 mid=p+rate(p,dist)*(.5*delta);
p+=rate(mid,midDist)*delta;

float life=state.z-delta;
nextTail=newField?state.xy:mix(state.xy,tail,exp(-delta/${trailDuration}));
if(life<=0.||dist>.046||midDist>.046||!wet(mid)||!wet(p)){
float seed=float(gl_VertexID)*3.11+clockTime;
p=vec2(-6.48+2.1*hash(seed),35.45+1.*hash(seed+51.));
life=wet(p)?3.+3.*hash(seed+17.):-1.;
nextTail=p;
}
nextState=vec3(p,life);
gl_Position=vec4(0.);
}`;
const lines = `#version 300 es
precision highp float;
layout(location=0) in vec3 current;
layout(location=1) in vec2 tail;
uniform mat4 vp;
layout(location=2) in float tip;
out float alpha;
out vec2 locationLL;
vec4 project(vec2 ll){
vec2 a=radians(ll);
float s=sin(a.y);
float n=6378137./sqrt(1.-.00669438*s*s);
return vp*vec4(n*cos(a.y)*cos(a.x),n*cos(a.y)*sin(a.x),n*.99330562*s,1.);
}
void main(){
locationLL=mix(current.xy,tail,tip);
alpha=current.z>0.?mix(.86,.06,tip):0.;
gl_Position=project(locationLL);
}`;
const fragment = `#version 300 es
precision highp float;
in float alpha;
in vec2 locationLL;
${seaMask}
out vec4 color;
void main(){if(!wet(locationLL))discard;color=vec4(.78,.97,1.,alpha);}`;
export function createCurrent(canvas, z, C, camera) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) throw Error("WebGL 2");
  function program(source, feedback) {
    const p = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, source],
      [
        gl.FRAGMENT_SHADER,
        feedback
          ? "#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(0.);}"
          : fragment,
      ],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    if (feedback)
      gl.transformFeedbackVaryings(
        p,
        ["nextState", "nextTail"],
        gl.INTERLEAVED_ATTRIBS,
      );
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(p));
    return p;
  }
  const update = program(motion, true),
    draw = program(lines, false);
  const uniforms = Object.fromEntries(
    ["samples[0]", "count", "delta", "clockTime", "newField"].map((key) => [
      key,
      gl.getUniformLocation(update, key),
    ]),
  );
  const viewProjection = gl.getUniformLocation(draw, "vp"),
    matrix = new C.Matrix4(),
    packed = new Float32Array(16);
  const N = innerWidth < 800 ? 4800 : 14500;
  const stride = 5 * Float32Array.BYTES_PER_ELEMENT;
  const buffers = Array.from({ length: 2 }, () => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, N * stride, gl.DYNAMIC_COPY);
    return b;
  });
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8,
    721,
    481,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    Uint8Array.from(z, (v) => (v < 0 ? 255 : 0)),
  );
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(
    gl.SRC_ALPHA,
    gl.ONE_MINUS_SRC_ALPHA,
    gl.ONE,
    gl.ONE_MINUS_SRC_ALPHA,
  );
  const tips = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, tips);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 1]), gl.STATIC_DRAW);
  function layout(buffer, drawLines) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [i, size, offset] of [
      [0, 3, 0],
      [1, 2, 12],
    ]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(i, drawLines ? 1 : 0);
    }
    if (drawLines) {
      gl.bindBuffer(gl.ARRAY_BUFFER, tips);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
    }
    return vao;
  }
  const readers = buffers.map((b) => layout(b, false)),
    trails = buffers.map((b) => layout(b, true));
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  let k = 0,
    newField = true,
    clock = 0,
    count = 0;
  return {
    set(data, t) {
      const a = field(data, t);
      count = a.length / 4;
      gl.useProgram(update);
      if (count) gl.uniform4fv(uniforms["samples[0]"], a);
      gl.uniform1i(uniforms.count, count);
      newField = true;
    },
    render(dt) {
      if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
        canvas.width = innerWidth;
        canvas.height = innerHeight;
        gl.viewport(0, 0, innerWidth, innerHeight);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!count) return;
      clock += dt;
      gl.useProgram(update);
      gl.uniform1f(uniforms.delta, dt);
      gl.uniform1f(uniforms.clockTime, clock);
      gl.uniform1i(uniforms.newField, newField ? 1 : 0);
      newField = false;
      gl.bindVertexArray(readers[k]);
      k = 1 - k;
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buffers[k]);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, N);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.useProgram(draw);
      C.Matrix4.multiply(
        camera.frustum.projectionMatrix,
        camera.viewMatrix,
        matrix,
      );
      gl.uniformMatrix4fv(
        viewProjection,
        false,
        C.Matrix4.toArray(matrix, packed),
      );
      gl.bindVertexArray(trails[k]);
      gl.drawArraysInstanced(gl.LINES, 0, 2, N);
    },
  };
}
export function currentRate(samples, x, y) {
  let u = 0,
    v = 0,
    sum = 0,
    min = Infinity;
  for (let j = 0; j < samples.length; j += 4) {
    const d = ((samples[j] - x) * 0.81) ** 2 + (samples[j + 1] - y) ** 2,
      w = 1 / (d + 0.0005);
    u += w * samples[j + 2];
    v += w * samples[j + 3];
    sum += w;
    min = Math.min(d, min);
  }
  return min > 0.046
    ? null
    : [
        ((u / sum) * 0.27) / (111.32 * Math.cos((y * Math.PI) / 180)),
        ((v / sum) * 0.27) / 110.95,
      ];
}
export function surfaceTracks(ctx, project, depthAt) {
  let samples = [],
    newField = true;
  const dots = Array.from({ length: 1350 }, () => ({ life: 0 }));
  return {
    set(data, t) {
      samples = field(data, t);
      newField = true;
    },
    render(dt) {
      const keep = newField ? 0 : Math.exp(-dt / trailDuration);
      newField = false;
      ctx.save();
      ctx.lineWidth = 1.45;
      ctx.strokeStyle = "rgba(200,254,255,.72)";
      ctx.beginPath();
      for (const p of dots) {
        if ((p.life -= dt) <= 0 || !(depthAt(p.x, p.y) < 0)) {
          p.x = -6.22 + Math.random() * 1.39;
          p.y = 35.7 + Math.random() * 0.55;
          p.tx = p.x;
          p.ty = p.y;
          p.life = 2 + Math.random() * 5;
          continue;
        }
        const r = currentRate(samples, p.x, p.y);
        if (!r) {
          p.life = 0;
          continue;
        }
        const mid = [p.x + r[0] * dt * 0.5, p.y + r[1] * dt * 0.5],
          speed = currentRate(samples, ...mid);
        if (!speed || !(depthAt(...mid) < 0)) {
          p.life = 0;
          continue;
        }
        const [u, v] = speed;
        p.tx = p.x + (p.tx - p.x) * keep;
        p.ty = p.y + (p.ty - p.y) * keep;
        p.x += u * dt;
        p.y += v * dt;
        if (!(depthAt(p.x, p.y) < 0)) {
          p.life = 0;
          continue;
        }
        const a = project(p.x, p.y),
          b = project(p.tx, p.ty);
        if (!a || !b || !(depthAt(p.tx, p.ty) < 0)) continue;
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      ctx.restore();
    },
  };
}
