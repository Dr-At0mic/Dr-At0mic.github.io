// A few helpers over raw WebGL 2 — enough for this page, and nothing it has to download.

export const QUAD = /* glsl */ `#version 300 es
void main() {
  gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0);
}`;

export function makeGL(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  // half-float targets are what the whole thing is built on
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  return gl;
}

export function program(gl, vs, fs) {
  const p = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ].map(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src.trim());
    gl.compileShader(s);
    gl.attachShader(p, s);
    return s;
  });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const logs = shaders.map((s) => gl.getShaderInfoLog(s)).filter(Boolean).join('\n');
    throw new Error(`shader: ${gl.getProgramInfoLog(p)}\n${logs}`);
  }
  shaders.forEach((s) => gl.deleteShader(s));

  const uniforms = {};
  let unit = 0;
  const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(p, i);
    const loc = gl.getUniformLocation(p, info.name);
    uniforms[info.name.replace('[0]', '')] = { loc, type: info.type, unit: info.type === gl.SAMPLER_2D ? unit++ : -1 };
  }
  return {
    use(values = {}) {
      gl.useProgram(p);
      return this.set(values);
    },
    set(values) {
      for (const name in values) {
        const u = uniforms[name];
        if (!u) continue;
        const v = values[name];
        switch (u.type) {
          case gl.FLOAT:
            typeof v === 'number' ? gl.uniform1f(u.loc, v) : gl.uniform1fv(u.loc, v);
            break;
          case gl.FLOAT_VEC2:
            gl.uniform2fv(u.loc, v);
            break;
          case gl.FLOAT_VEC3:
            gl.uniform3fv(u.loc, v);
            break;
          case gl.FLOAT_VEC4:
            gl.uniform4fv(u.loc, v);
            break;
          case gl.FLOAT_MAT3:
            gl.uniformMatrix3fv(u.loc, false, v);
            break;
          case gl.INT:
            gl.uniform1i(u.loc, v);
            break;
          case gl.SAMPLER_2D:
            gl.activeTexture(gl.TEXTURE0 + u.unit);
            gl.bindTexture(gl.TEXTURE_2D, v.tex || v);
            gl.uniform1i(u.loc, u.unit);
            break;
          default:
            throw new Error(`uniform ${name}: unhandled type`);
        }
      }
      return this;
    },
  };
}

export function target(gl, w, h, { format = gl.RGBA16F, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE } = {}) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return {
    tex,
    fbo,
    w,
    h,
    bind() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, w, h);
    },
    free() {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fbo);
    },
  };
}

export function imageTexture(gl, source, { wrap = gl.CLAMP_TO_EDGE, mips = true } = {}) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}
