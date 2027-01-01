// The courtyard: a stone floor, a sheet of water, and one patch of sunlight that the water bends.
// Everything here is in CSS pixels, so the page's layout and the light can share coordinates: the
// patch sits exactly where a DOM element is, and the floor scrolls with the text written on it.

import { makeGL, program, target, imageTexture, QUAD } from './gl.js';
import * as S from './shaders.js';

const TIERS = [
  { mesh: 512, colours: 3, dpr: 1.75, light: 1.25, rays: 100 },
  { mesh: 384, colours: 3, dpr: 1.25, light: 1, rays: 90 },
  { mesh: 320, colours: 1, dpr: 1, light: 1, rays: 80 },
  { mesh: 224, colours: 1, dpr: 0.8, light: 0.8, rays: 70 },
];
const MARGIN = 1.1; // the light map reaches a little past the screen

export function createCourt(canvas, { still = false, tier = 0, cells = 512 } = {}) {
  const gl = makeGL(canvas);
  if (!gl) return null;

  const pass = {
    aim: program(gl, QUAD, S.AIM),
    water: program(gl, QUAD, S.WATER),
    slope: program(gl, QUAD, S.SLOPE),
    bake: program(gl, QUAD, S.BAKE),
    sheet: program(gl, S.SHEET_VS, S.SHEET_FS),
    court: program(gl, QUAD, S.COURT),
    rays: program(gl, S.RAYS_VS, S.RAYS_FS),
    down: program(gl, QUAD, S.DOWN),
    up: program(gl, QUAD, S.UP),
    finish: program(gl, QUAD, S.FINISH),
    stone: program(gl, QUAD, S.STONE),
  };
  const empty = gl.createVertexArray();
  const quad = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindVertexArray(empty);
  gl.disable(gl.DITHER);

  /* ---------- things that never change ---------- */
  const stoneTarget = target(gl, 1024, 1024, { format: gl.RGBA8 });
  stoneTarget.bind();
  pass.stone.use({ uSize: 1024 });
  quad();
  const stone = (() => {
    // the same pixels again, with mipmaps and wrapping
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, 1024, 1024);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, 1024, 1024);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return tex;
  })();
  stoneTarget.free();

  const white = imageTexture(gl, new ImageData(new Uint8ClampedArray([255, 255, 255, 255]), 1, 1), { mips: false });
  let leaf = white;

  /* ---------- pictures ---------- */
  const workers = Array.from({ length: 2 }, () => new Worker(new URL('./solver.worker.js', import.meta.url), { type: 'module' }));
  const waiting = new Map();
  let jobs = 0;
  const MAP_CELLS = cells;

  const aimRays = ({ field, n }) => {
    const src = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, src);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, n, n, 0, gl.RGBA, gl.HALF_FLOAT, new Uint16Array(field));
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    const map = target(gl, n + 1, n + 1);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(empty);
    map.bind();
    pass.aim.use({ uField: src, uCells: n, uSteps: 72 });
    quad();
    gl.deleteTexture(src);
    return map;
  };
  workers.forEach((w) => {
    w.onmessage = ({ data }) => {
      const done = waiting.get(data.id);
      waiting.delete(data.id);
      done?.(aimRays(data));
    };
  });

  // pixels: an n × n ImageData squashed from the patch's real shape
  const solve = (image, { aspect = 1, contrast = 8, gamma = 1.6, soften = 1 } = {}) =>
    new Promise((resolve) => {
      const id = ++jobs;
      waiting.set(id, resolve);
      const buf = image.data.buffer;
      workers[id % workers.length].postMessage({ id, pixels: buf, n: image.width, aspect, contrast, gamma, soften }, [buf]);
    });

  const flat = target(gl, MAP_CELLS + 1, MAP_CELLS + 1); // still, level water: every ray goes straight down
  const scratch = [target(gl, MAP_CELLS + 1, MAP_CELLS + 1), target(gl, MAP_CELLS + 1, MAP_CELLS + 1)];
  let scratchAt = 0;

  /* ---------- state the page drives ---------- */
  const view = { w: 1, h: 1, dpr: 1, unit: 1 };
  const s = {
    patch: { x: 0, y: 0, w: 10, h: 10 }, // css px, from the top left, like a DOMRect
    scroll: 0,
    sun: [1, 0.9, 0.7],
    sky: [0.1, 0.09, 0.1],
    bounce: [1, 0.5, 0.3],
    strength: 1,
    shear: 0,
    focus: 1,
    lean: 0,
    yaw: 0,
    zoom: 1,
    lift: 0,
    wind: 1,
    rain: 0,
    night: 0,
    dim: 1,
    leaves: 0.55,
    exposure: 1,
    web: 8,
    shimmer: 4.2,
    groove: [120, 0, 0, 120],
  };
  let A = flat;
  let B = flat;
  let mix = 1;
  let duration = 1;
  let from = [0.5, 0.5];
  let storm = 0;
  let time = 0;
  let drops = [];
  let lastScroll = 0;

  const transport = () => ({
    uMapA: A,
    uMapB: B,
    uMapCells: MAP_CELLS,
    uMix: mix,
    uFrom: from,
    uFocus: s.focus,
    uPatch: [s.patch.x + s.patch.w / 2 - view.w / 2, view.h / 2 - s.patch.y - s.patch.h / 2, s.patch.w, s.patch.h],
    uShear: s.shear,
    uView: [view.w, view.h],
    uUnit: view.unit,
  });

  const show = (map, { seconds = 1.7, origin = [0.5, 0.5] } = {}) => {
    if (map === B) return;
    if (mix < 1) {
      // caught mid-change: freeze what the light is doing now and set off from there
      const t = scratch[(scratchAt ^= 1)];
      gl.disable(gl.BLEND);
      gl.bindVertexArray(empty);
      t.bind();
      pass.bake.use(transport());
      quad();
      A = t;
    } else A = B;
    B = map || flat;
    from = origin;
    mix = still || seconds <= 0 ? 1 : 0;
    duration = seconds;
  };

  /* ---------- size ---------- */
  let T = {};
  let meshVao = null;
  let meshBuf = null;
  let meshCount = 0;
  let q = TIERS[tier];

  const buildMesh = () => {
    const n = q.mesh;
    const side = n + 1;
    const idx = new Uint32Array(n * n * 6);
    let k = 0;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const a = y * side + x;
        idx[k++] = a;
        idx[k++] = a + 1;
        idx[k++] = a + side;
        idx[k++] = a + 1;
        idx[k++] = a + side + 1;
        idx[k++] = a + side;
      }
    }
    if (!meshVao) {
      meshVao = gl.createVertexArray();
      meshBuf = gl.createBuffer();
    }
    gl.bindVertexArray(meshVao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, meshBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(empty);
    meshCount = idx.length;
  };

  const resize = () => {
    view.w = Math.max(1, canvas.clientWidth);
    view.h = Math.max(1, canvas.clientHeight);
    view.unit = Math.min(1.25, Math.max(0.5, Math.min(view.h / 900, view.w / 1100)));
    view.dpr = Math.min(window.devicePixelRatio || 1, q.dpr);
    const W = Math.round(view.w * view.dpr);
    const H = Math.round(view.h * view.dpr);
    canvas.width = W;
    canvas.height = H;
    Object.values(T)
      .flat()
      .forEach((t) => t.free());
    const lw = Math.round(view.w * MARGIN * q.light);
    const lh = Math.round(view.h * MARGIN * q.light);
    const cell = 5.2;
    const sw = Math.round(Math.min(420, view.w / cell));
    const sh = Math.round(Math.min(420, view.h / cell));
    const chain = (w, h, levels) =>
      Array.from({ length: levels }, (_, i) => target(gl, Math.max(2, Math.round(w / 2 ** (i + 1))), Math.max(2, Math.round(h / 2 ** (i + 1)))));
    T = {
      water: [target(gl, sw, sh), target(gl, sw, sh)],
      slope: target(gl, sw, sh),
      light: target(gl, lw, lh),
      glow: chain(lw, lh, 6),
      scene: target(gl, W, H),
      down: chain(W, H, 6),
      up: chain(W, H, 5),
    };
  };
  const setTier = (i) => {
    tier = Math.min(TIERS.length - 1, Math.max(0, i));
    q = TIERS[tier];
    buildMesh();
    resize();
  };
  setTier(tier);

  /* ---------- a frame ---------- */
  const fill = (t, prog, values) => {
    t.bind();
    prog.use(values);
    quad();
  };
  let owed = 0;
  let flip = 0;

  const camera = () => {
    const D = view.h * 2.6;
    const tilt = s.lean * 1.16;
    const surface = view.h * 0.62;
    const dir = [Math.sin(tilt) * Math.sin(s.yaw), -Math.sin(tilt) * Math.cos(s.yaw), Math.cos(tilt)];
    const fwd = dir.map((v) => -v);
    const right = [Math.cos(s.yaw), Math.sin(s.yaw), 0];
    const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
    const k = Math.min(1, s.lean * 1.6);
    const px = s.patch.x + s.patch.w / 2 - view.w / 2;
    const py = view.h / 2 - s.patch.y - s.patch.h / 2;
    const at = [px * k, py * k, surface * 0.4 * k].map((v, i) => v - up[i] * s.lift * view.h);
    const dist = D * s.zoom;
    return {
      eye: at.map((v, i) => v + dir[i] * dist),
      basis: [...right, ...up, ...fwd],
      tan: [view.w / 2 / D, view.h / 2 / D],
      surface,
    };
  };

  const frame = (dt) => {
    dt = Math.min(dt, 0.05);
    if (!still) time += dt;
    if (mix < 1) {
      mix = Math.min(1, mix + dt / duration);
      storm = Math.sin(Math.PI * mix) ** 1.5;
    } else storm = Math.max(0, storm - dt);

    gl.disable(gl.BLEND);
    gl.bindVertexArray(empty);

    // ripples run at a fixed 120 steps a second, however fast the screen is
    owed = Math.min(owed + dt * 120, 7);
    let shift = -(s.scroll - lastScroll) / view.h;
    lastScroll = s.scroll;
    if (still) drops = [];
    while (owed >= 1 || shift) {
      owed = Math.max(0, owed - 1);
      const now = drops.splice(0, 16);
      const list = new Float32Array(64);
      now.forEach((d, i) => list.set(d, i * 4));
      fill(T.water[flip ^ 1], pass.water, {
        uState: T.water[flip],
        uCell: [1 / T.slope.w, 1 / T.slope.h],
        uShift: Math.max(-1, Math.min(1, shift)),
        uDamp: 0.9925,
        uAspect: [view.w / view.h, 1],
        uDrops: list,
        uCount: now.length,
      });
      flip ^= 1;
      shift = 0;
    }
    fill(T.slope, pass.slope, {
      uState: T.water[flip],
      uCell: [1 / T.slope.w, 1 / T.slope.h],
      uView: [view.w, view.h],
      uUnit: view.unit,
      uTime: time,
      uScroll: s.scroll,
      uWind: s.wind * (1 + storm * 0.55),
    });

    const span = [(view.w / 2) * MARGIN, (view.h / 2) * MARGIN];
    const lit = {
      ...transport(),
      uSlope: T.slope,
      uWeb: s.web,
      uShimmer: s.shimmer + storm * 14 + s.rain,
      uDepth: 290,
    };
    // the sheet: where it folds over itself, light adds up — that is a caustic
    T.light.bind();
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (s.strength > 0.002) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(meshVao);
      const k = T.light.w / (view.w * MARGIN);
      pass.sheet.use({
        ...lit,
        uMesh: q.mesh,
        uSpan: span,
        uColours: q.colours,
        uArea: s.patch.w * s.patch.h * k * k * s.strength,
      });
      gl.drawElementsInstanced(gl.TRIANGLES, meshCount, gl.UNSIGNED_INT, 0, q.colours);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(empty);
    }
    T.glow.forEach((t, i) => {
      const src = i ? T.glow[i - 1] : T.light;
      fill(t, pass.down, { uTex: src, uTexel: [1 / src.w, 1 / src.h], uKnee: 0 });
    });

    const cam = camera();
    fill(T.scene, pass.court, {
      uSlope: T.slope,
      uLight: T.light,
      uGlow: T.glow[5],
      uStone: stone,
      uRes: [T.scene.w, T.scene.h],
      uView: [view.w, view.h],
      uSpan: span,
      uUnit: view.unit,
      uScroll: s.scroll,
      uEye: cam.eye,
      uBasis: cam.basis,
      uTan: cam.tan,
      uSun: s.sun,
      uSky: s.sky,
      uBounce: s.bounce,
      uSurface: cam.surface,
      uLean: s.lean,
      uTime: time,
      uGroove: s.groove,
      uLeaf: leaf,
      uLeafiness: s.leaves,
      uNight: s.night,
      uPatch: lit.uPatch,
      uShear: s.shear,
    });

    if (s.lean > 0.01) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const aspect = s.patch.w / s.patch.h;
      const grid = [Math.round(q.rays * Math.sqrt(aspect)), Math.round(q.rays / Math.sqrt(aspect))];
      const k = Math.min(1, s.lean * 1.5) * 0.05 * s.strength * (100 / q.rays) ** 2 * Math.min(1, (s.patch.w * view.dpr) / 900);
      pass.rays.use({
        ...lit,
        uGrid: grid,
        uEye: cam.eye,
        uBasis: cam.basis,
        uTan: cam.tan,
        uSurface: cam.surface,
        uSunLean: [s.shear * 1.5, 0.12],
        uColour: s.sun.map((v) => v ** 1.7 * k),
      });
      gl.drawArrays(gl.LINES, 0, grid[0] * grid[1] * 2);
      gl.disable(gl.BLEND);
    }

    T.down.forEach((t, i) => {
      const src = i ? T.down[i - 1] : T.scene;
      fill(t, pass.down, { uTex: src, uTexel: [1 / src.w, 1 / src.h], uKnee: i ? 0 : 1.1 });
    });
    // back up the chain, adding as it goes
    for (let i = T.up.length - 1; i >= 0; i--) {
      const src = i === T.up.length - 1 ? T.down[i + 1] : T.up[i + 1];
      const t = T.up[i];
      fill(t, pass.up, { uTex: src, uTexel: [1 / src.w, 1 / src.h], uOut: [1 / t.w, 1 / t.h], uGain: 0.7 });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      pass.up.set({ uTex: T.down[i], uTexel: [1 / T.down[i].w, 1 / T.down[i].h], uGain: 0.14 });
      quad();
      gl.disable(gl.BLEND);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    pass.finish.use({
      uScene: T.scene,
      uBloom: T.up[0],
      uRes: [canvas.width, canvas.height],
      uTime: time,
      uExposure: s.exposure,
      uDim: s.dim,
    });
    quad();
  };

  return {
    gl,
    s,
    view,
    flat,
    cells: MAP_CELLS,
    solve,
    show,
    frame,
    resize,
    setTier,
    get tier() {
      return tier;
    },
    tiers: TIERS.length,
    get rays() {
      return (q.mesh + 1) ** 2;
    },
    inUse: (map) => map === A || map === B,
    get settled() {
      return mix >= 1;
    },
    setLeaf(source) {
      leaf = imageTexture(gl, source);
    },
    // touch the water: css px from the top left, radius in px, push −1..1
    touch(x, y, radius, push) {
      if (drops.length < 64) drops.push([x / view.h, 1 - y / view.h, radius / view.h, push]);
    },
  };
}
