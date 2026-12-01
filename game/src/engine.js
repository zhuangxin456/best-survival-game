// A hand-written WebGL renderer for flat-shaded low-poly worlds: one shader, per-face normals,
// a directional sun, up to six point lights (the fires), distance fog, and nothing else —
// because nothing else is needed. Geometry is built by models.js into interleaved buffers.

import { mat4Multiply } from './math3d.js';

const VERT = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec3 aColor;
uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat3 uNormalMat;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz;
  vNormal = uNormalMat * aNormal;
  vColor = aColor;
  gl_Position = uViewProj * world;
}`;

const FRAG = `
precision mediump float;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vWorld;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFillDir;
uniform vec3 uFillColor;
uniform vec3 uAmbient;
uniform vec3 uLightPos[6];
uniform vec3 uLightColor[6];
uniform float uLightRange[6];
uniform int uLightCount;
uniform vec3 uEmissive;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform vec3 uCamPos;
uniform mat4 uSunViewProj;
uniform sampler2D uShadowMap;
uniform float uShadowStrength;
uniform float uDebugViz;
uniform float uBoost;
float unpackDepth(vec4 v) {
  return dot(v, vec4(1.0, 0.0039215686, 0.0000153846, 0.0000000603));
}
float shadowAt(vec3 world, vec3 n) {
  vec4 lp = uSunViewProj * vec4(world, 1.0);
  vec3 pc = lp.xyz / lp.w * 0.5 + 0.5;
  if (pc.x < 0.0 || pc.x > 1.0 || pc.y < 0.0 || pc.y > 1.0 || pc.z > 1.0) return 0.0;
  float bias = 0.0035 + (1.0 - max(dot(n, uSunDir), 0.0)) * 0.009; // island-wide texels are coarse; a touch more slope bias against acne
  float texel = 1.0 / 2048.0;
  float sum = 0.0;
  for (int dx = -1; dx <= 1; dx += 1) {
    for (int dy = -1; dy <= 1; dy += 1) {
      float d = unpackDepth(texture2D(uShadowMap, pc.xy + vec2(float(dx), float(dy)) * texel));
      sum += pc.z - bias > d ? 1.0 : 0.0;
    }
  }
  return sum / 9.0;
}
void main() {
  vec3 n = normalize(vNormal);
  vec3 col = vColor * uAmbient;
  float sunAmt = max(dot(n, uSunDir), 0.0);
  float shadow = uShadowStrength > 0.001 ? shadowAt(vWorld, n) * uShadowStrength : 0.0;
  if (uDebugViz > 0.5) { gl_FragColor = vec4(vec3(1.0 - shadow), 1.0); return; }
  col += vColor * uSunColor * sunAmt * (1.0 - shadow);
  // A shadow also steals some sky bounce: without this the ambient term washes the shape
  // out and a cast shadow reads as just another patch of grass.
  col *= 1.0 - shadow * 0.42;
  float fillAmt = max(dot(n, uFillDir), 0.0);
  col += vColor * uFillColor * fillAmt;
  for (int i = 0; i < 6; i++) {
    if (i >= uLightCount) break;
    vec3 toL = uLightPos[i] - vWorld;
    float d = length(toL);
    float att = clamp(1.0 - d / uLightRange[i], 0.0, 1.0);
    att *= att;
    float amt = max(dot(n, toL / max(d, 0.001)), 0.0);
    col += vColor * uLightColor[i] * amt * att * 1.6;
    col += vColor * uLightColor[i] * att * 0.22;
  }
  col *= uBoost;
  col += uEmissive;
  float fogD = distance(uCamPos, vWorld);
  float f = clamp((fogD - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  col = mix(col, uFogColor, f);
  gl_FragColor = vec4(col, 1.0);
}`;

/** A geometry builder: positions, face normals and colours, flat-shaded by construction. */
export class Geo {
  constructor() {
    this.data = []; // 9 floats per vertex: pos, normal, color
    this.count = 0;
  }

  /** One triangle; the normal is the face's, so all three corners share it. */
  tri(a, b, c, color) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (const p of [a, b, c]) this.data.push(p[0], p[1], p[2], nx, ny, nz, color[0], color[1], color[2]);
    this.count += 3;
  }

  quad(a, b, c, d, color) {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
  }

  /** Append another geometry transformed by a 4x4 matrix (normals rotated, not scaled-checked). */
  merge(other, m) {
    const d = other.data;
    for (let i = 0; i < d.length; i += 9) {
      const x = d[i], y = d[i + 1], z = d[i + 2];
      const wx = m[0] * x + m[4] * y + m[8] * z + m[12];
      const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
      const wz = m[2] * x + m[6] * y + m[10] * z + m[14];
      let nx = d[i + 3], ny = d[i + 4], nz = d[i + 5];
      const rx = m[0] * nx + m[4] * ny + m[8] * nz;
      const ry = m[1] * nx + m[5] * ny + m[9] * nz;
      const rz = m[2] * nx + m[6] * ny + m[10] * nz;
      const l = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
      this.data.push(wx, wy, wz, rx / l, ry / l, rz / l, d[i + 6], d[i + 7], d[i + 8]);
      this.count += 1;
    }
    return this;
  }
}

/** A box from corner (-w/2, 0, -d/2) up h: the workhorse of low-poly building. */
export function boxGeo(w, h, d, color) {
  const g = new Geo();
  const x = w / 2, z = d / 2;
  const A = [-x, 0, -z], B = [x, 0, -z], C = [x, 0, z], D = [-x, 0, z];
  const A2 = [-x, h, -z], B2 = [x, h, -z], C2 = [x, h, z], D2 = [-x, h, z];
  g.quad(D, C, B, A, color); // bottom (rarely seen)
  g.quad(A2, B2, C2, D2, color); // top
  g.quad(A, B, B2, A2, color);
  g.quad(B, C, C2, B2, color);
  g.quad(C, D, D2, C2, color);
  g.quad(D, A, A2, D2, color);
  return g;
}

/** A cone (or pyramid with `sides` segments), base at y=0, apex at y=h. */
export function coneGeo(r, h, sides, color) {
  const g = new Geo();
  const apex = [0, h, 0];
  for (let i = 0; i < sides; i += 1) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const p0 = [Math.cos(a0) * r, 0, Math.sin(a0) * r];
    const p1 = [Math.cos(a1) * r, 0, Math.sin(a1) * r];
    g.tri(p0, p1, apex, color);
    g.tri([0, 0, 0], p1, p0, color);
  }
  return g;
}

/** A low-poly sphere: an octahedron-ish ball with `rings` latitude bands. */
export function ballGeo(r, color, squash = 1) {
  return ballGeoEx(r, color, squash, 3, 7);
}

/**
 * The same ball with a chosen mesh density. The hero assets (tree crowns, rocks, heads)
 * use 5 rings × 11 segments — roughly four times the facets, so silhouettes curve and the
 * flat shading picks up a gradient instead of seven hard slabs.
 */
export function ballGeoHD(r, color, squash = 1) {
  return ballGeoEx(r, color, squash, 5, 11);
}

function ballGeoEx(r, color, squash, rings, segs) {
  const g = new Geo();
  const pt = (ring, seg) => {
    const phi = (ring / rings) * Math.PI;
    const theta = (seg / segs) * Math.PI * 2;
    return [Math.sin(phi) * Math.cos(theta) * r, Math.cos(phi) * r * squash, Math.sin(phi) * Math.sin(theta) * r];
  };
  for (let ring = 0; ring < rings; ring += 1) {
    for (let seg = 0; seg < segs; seg += 1) {
      const a = pt(ring, seg), b = pt(ring, seg + 1), c = pt(ring + 1, seg + 1), d = pt(ring + 1, seg);
      g.quad(a, b, c, d, color);
    }
  }
  return g;
}

/** A triangular prism (tent / roof shape): length along z, ridge along the top centre. */
export function prismGeo(w, h, len, color) {
  const g = new Geo();
  const x = w / 2, z = len / 2;
  const A = [-x, 0, -z], B = [x, 0, -z], C = [x, 0, z], D = [-x, 0, z];
  const E = [0, h, -z], F = [0, h, z];
  g.quad(A, B, E, E, color); // degenerate back slope guard (tri)
  g.tri(A, B, E, color);
  g.tri(B, C, F, color);
  g.tri(B, F, E, color);
  g.tri(C, D, F, color);
  g.tri(D, A, E, color);
  g.tri(D, E, F, color);
  g.quad(A, D, C, B, color); // floor
  return g;
}

const DEPTH_VERT = `
attribute vec3 aPos;
uniform mat4 uModel;
uniform mat4 uViewProj;
varying float vDepth;
void main() {
  vec4 clip = uViewProj * uModel * vec4(aPos, 1.0);
  vDepth = clip.z / clip.w * 0.5 + 0.5;
  gl_Position = clip;
}`;

const DEPTH_FRAG = `
precision highp float;
varying float vDepth;
void main() {
  vec4 res = fract(vDepth * vec4(1.0, 255.0, 65025.0, 16581375.0));
  res -= res.yzww * vec4(0.0, 0.0039215686, 0.0039215686, 0.0039215686);
  gl_FragColor = res;
}`;

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl', { antialias: true });
    if (!gl) throw new Error('WebGL is not available in this browser.');
    this.gl = gl;
    this.canvas = canvas;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader error');
      return sh;
    };
    const build = (vert, frag) => {
      const pr = gl.createProgram();
      gl.attachShader(pr, compile(gl.VERTEX_SHADER, vert));
      gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, frag));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('program link failed');
      return pr;
    };
    const prog = build(VERT, FRAG);
    gl.useProgram(prog);
    this.prog = prog;
    // The shadow pipeline: a depth-only program and the framebuffer it renders into.
    this.depthProg = build(DEPTH_VERT, DEPTH_FRAG);
    this.depthLoc = {
      aPos: gl.getAttribLocation(this.depthProg, 'aPos'),
      uModel: gl.getUniformLocation(this.depthProg, 'uModel'),
      uViewProj: gl.getUniformLocation(this.depthProg, 'uViewProj'),
    };
    this.shadowSize = 2048;
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.shadowSize, this.shadowSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shadowTex, 0);
    const depthRb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, this.shadowSize, this.shadowSize);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.inShadow = false;
    this.shadowViewProj = null;
    this.loc = {};
    for (const name of ['aPos', 'aNormal', 'aColor']) this.loc[name] = gl.getAttribLocation(prog, name);
    for (const name of ['uModel', 'uViewProj', 'uNormalMat', 'uSunDir', 'uSunColor', 'uFillDir', 'uFillColor', 'uAmbient', 'uLightCount', 'uEmissive', 'uFogColor', 'uFogNear', 'uFogFar', 'uCamPos', 'uSunViewProj', 'uShadowStrength', 'uShadowMap', 'uDebugViz', 'uBoost']) {
      this.loc[name] = gl.getUniformLocation(prog, name);
    }
    this.loc.uLightPos = gl.getUniformLocation(prog, 'uLightPos');
    this.loc.uLightColor = gl.getUniformLocation(prog, 'uLightColor');
    this.loc.uLightRange = gl.getUniformLocation(prog, 'uLightRange');
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    this.buffers = new Map();
    this.lights = { pos: new Float32Array(18), color: new Float32Array(18), range: new Float32Array(6), count: 0 };
  }

  /** Upload a Geo once; returns a handle to draw with. */
  upload(geo) {
    const gl = this.gl;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.data), gl.STATIC_DRAW);
    const handle = { buf, count: geo.count };
    this.buffers.set(handle, true);
    return handle;
  }

  begin(viewProj, camPos, sky) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.prog);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(sky[0], sky[1], sky[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(this.loc.uViewProj, false, viewProj);
    gl.uniform3fv(this.loc.uCamPos, camPos);
    // The shadow map from the pass just rendered (or a disabled strength when there was none).
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(this.loc.uShadowMap, 0);
    if (this.shadowViewProj) gl.uniformMatrix4fv(this.loc.uSunViewProj, false, this.shadowViewProj);
    gl.uniform1f(this.loc.uShadowStrength, this.shadowStrength || 0);
    gl.uniform1f(this.loc.uDebugViz, this.debugViz ? 1 : 0);
    this.viewProj = viewProj;
  }

  /** Render the scene's depth from the sun's seat. Draw calls between begin/end land in the map. */
  beginShadow(sunViewProj, strength) {
    const gl = this.gl;
    this.shadowViewProj = sunViewProj;
    this.shadowStrength = strength;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depthProg);
    gl.uniformMatrix4fv(this.depthLoc.uViewProj, false, sunViewProj);
    this.inShadow = true;
  }

  endShadow() {
    this.inShadow = false;
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
  }

  setSun(dir, color, ambient) {
    const gl = this.gl;
    gl.uniform3fv(this.loc.uSunDir, dir);
    gl.uniform3fv(this.loc.uSunColor, color);
    gl.uniform3fv(this.loc.uAmbient, ambient);
    // A cool sky-bounce fill from the opposite side, so shadow faces keep their form
    // instead of going flat — the cheapest large jump in perceived modelling quality.
    gl.uniform3fv(this.loc.uFillDir, [-dir[0] * 0.6, 0.35, -dir[2] * 0.6]);
    const f = 0.22 + ambient[0] * 0.4;
    gl.uniform3fv(this.loc.uFillColor, [f * 0.75, f * 0.85, f * 1.1]);
  }

  setFog(color, near, far) {
    const gl = this.gl;
    gl.uniform3fv(this.loc.uFogColor, color);
    gl.uniform1f(this.loc.uFogNear, near);
    gl.uniform1f(this.loc.uFogFar, far);
  }

  /** lights: up to 6 {pos:[x,y,z], color:[r,g,b], range}. */
  setLights(lights) {
    const gl = this.gl;
    const L = this.lights;
    L.count = Math.min(6, lights.length);
    for (let i = 0; i < L.count; i += 1) {
      L.pos.set(lights[i].pos, i * 3);
      L.color.set(lights[i].color, i * 3);
      L.range[i] = lights[i].range;
    }
    gl.uniform3fv(this.loc.uLightPos, L.pos);
    gl.uniform3fv(this.loc.uLightColor, L.color);
    gl.uniform1fv(this.loc.uLightRange, L.range);
    gl.uniform1i(this.loc.uLightCount, L.count);
  }

  draw(handle, model, emissive = [0, 0, 0], boost = 1) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, handle.buf);
    if (this.inShadow) {
      gl.enableVertexAttribArray(this.depthLoc.aPos);
      gl.vertexAttribPointer(this.depthLoc.aPos, 3, gl.FLOAT, false, 36, 0);
      gl.uniformMatrix4fv(this.depthLoc.uModel, false, model);
      gl.drawArrays(gl.TRIANGLES, 0, handle.count);
      return;
    }
    const stride = 36;
    gl.enableVertexAttribArray(this.loc.aPos);
    gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.loc.aNormal);
    gl.vertexAttribPointer(this.loc.aNormal, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(this.loc.aColor);
    gl.vertexAttribPointer(this.loc.aColor, 3, gl.FLOAT, false, stride, 24);
    gl.uniformMatrix4fv(this.loc.uModel, false, model);
    // Normal matrix: the model's upper 3x3 (models here rotate and uniformly-ish scale; good enough for flat shading).
    const nm = new Float32Array([model[0], model[1], model[2], model[4], model[5], model[6], model[8], model[9], model[10]]);
    gl.uniformMatrix3fv(this.loc.uNormalMat, false, nm);
    gl.uniform3fv(this.loc.uEmissive, emissive);
    gl.uniform1f(this.loc.uBoost, boost);
    gl.drawArrays(gl.TRIANGLES, 0, handle.count);
  }
}

export { mat4Multiply };
