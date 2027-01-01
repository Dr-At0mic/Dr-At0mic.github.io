// Where should each ray of sunlight land so that, together, they draw this picture?
//
// The patch of light starts out even: density 1 everywhere. The picture is a density ρ with the same
// total. Moser's construction gives a map from one to the other that never tears or folds: solve one
// Poisson equation, ∇²φ = ρ − 1, then let every ray drift along −∇φ / ((1 − t) + tρ) from t = 0 to 1.
// This worker does the Poisson solve (a cosine transform, so no light leaks over the patch's edges);
// the drift is integrated on the GPU, in engine.js.

const cache = new Map();

function tables(n) {
  if (cache.has(n)) return cache.get(n);
  const bits = Math.log2(n);
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
    rev[i] = r;
  }
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n);
    sin[i] = Math.sin((2 * Math.PI * i) / n);
  }
  const qc = new Float64Array(n);
  const qs = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    qc[k] = Math.cos((Math.PI * k) / (2 * n));
    qs[k] = Math.sin((Math.PI * k) / (2 * n));
  }
  const t = { rev, cos, sin, qc, qs, re: new Float64Array(n), im: new Float64Array(n) };
  cache.set(n, t);
  return t;
}

// in place, forward (sign = -1) or unnormalised inverse (sign = +1)
function fft(n, t, sign) {
  const { re, im, rev, cos, sin } = t;
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) {
      let s = re[i];
      re[i] = re[j];
      re[j] = s;
      s = im[i];
      im[i] = im[j];
      im[j] = s;
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = n / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0, w = 0; k < half; k++, w += step) {
        const a = start + k;
        const b = a + half;
        const wr = cos[w];
        const wi = sign * sin[w];
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
    }
  }
}

// DCT-II and its inverse along one line, through a same-length FFT (Makhoul)
function dct(src, off, stride, n, t) {
  const { re, im, qc, qs } = t;
  const half = n >> 1;
  for (let i = 0; i < half; i++) {
    re[i] = src[off + 2 * i * stride];
    re[n - 1 - i] = src[off + (2 * i + 1) * stride];
  }
  im.fill(0);
  fft(n, t, -1);
  for (let k = 0; k < n; k++) src[off + k * stride] = re[k] * qc[k] + im[k] * qs[k];
}
function idct(src, off, stride, n, t) {
  const { re, im, qc, qs } = t;
  const half = n >> 1;
  re[0] = src[off];
  im[0] = 0;
  for (let k = 1; k < n; k++) {
    const a = src[off + k * stride];
    const b = src[off + (n - k) * stride];
    re[k] = a * qc[k] + b * qs[k];
    im[k] = a * qs[k] - b * qc[k];
  }
  fft(n, t, 1);
  for (let i = 0; i < half; i++) {
    src[off + 2 * i * stride] = re[i] / n;
    src[off + (2 * i + 1) * stride] = re[n - 1 - i] / n;
  }
}

/* float → half, so the upload is a straight copy */
const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);
function half(v) {
  f32[0] = v;
  const x = u32[0];
  const s = (x >>> 16) & 0x8000;
  const e = ((x >>> 23) & 0xff) - 112;
  if (e <= 0) return s;
  if (e >= 31) return s | 0x7bff;
  return s | (e << 10) | ((x >>> 13) & 0x3ff);
}

function blur(a, n, passes) {
  const line = new Float64Array(n);
  for (let p = 0; p < passes; p++) {
    for (let axis = 0; axis < 2; axis++) {
      const st = axis ? n : 1;
      const ln = axis ? 1 : n;
      for (let j = 0; j < n; j++) {
        const o = j * ln;
        for (let i = 0; i < n; i++) line[i] = a[o + i * st];
        for (let i = 0; i < n; i++) a[o + i * st] = 0.25 * line[i ? i - 1 : 0] + 0.5 * line[i] + 0.25 * line[i < n - 1 ? i + 1 : n - 1];
      }
    }
  }
}

self.onmessage = ({ data }) => {
  const { id, pixels, n, aspect, contrast, gamma, soften } = data;
  const t = tables(n);
  const lum = new Uint8ClampedArray(pixels);
  const rho = new Float64Array(n * n);
  const lut = new Float64Array(256);
  for (let i = 0; i < 256; i++) lut[i] = 1 + contrast * Math.pow(i / 255, gamma);
  for (let i = 0; i < n * n; i++) rho[i] = lut[lum[i * 4]];
  blur(rho, n, soften);

  let sum = 0;
  for (let i = 0; i < rho.length; i++) sum += rho[i];
  const k = rho.length / sum;
  const phi = new Float64Array(n * n);
  for (let i = 0; i < rho.length; i++) {
    rho[i] *= k;
    phi[i] = rho[i] - 1;
  }

  for (let y = 0; y < n; y++) dct(phi, y * n, 1, n, t);
  for (let x = 0; x < n; x++) dct(phi, x, n, n, t);
  const ax = (n / aspect) ** 2;
  const ay = n * n;
  const lam = new Float64Array(n);
  for (let i = 0; i < n; i++) lam[i] = 2 - 2 * Math.cos((Math.PI * i) / n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) phi[y * n + x] = x || y ? -phi[y * n + x] / (lam[x] * ax + lam[y] * ay) : 0;
  for (let x = 0; x < n; x++) idct(phi, x, n, n, t);
  for (let y = 0; y < n; y++) idct(phi, y * n, 1, n, t);

  // the gradient on each cell's right and lower face, in patch units (so 0..1 whatever the aspect)
  const out = new Uint16Array(n * n * 4);
  const gx = n / (aspect * aspect);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      out[i * 4] = half(x < n - 1 ? (phi[i + 1] - phi[i]) * gx : 0);
      out[i * 4 + 1] = half(y < n - 1 ? (phi[i + n] - phi[i]) * n : 0);
      out[i * 4 + 2] = half(rho[i]);
      out[i * 4 + 3] = 0x3c00;
    }
  }
  self.postMessage({ id, n, field: out.buffer }, [out.buffer]);
};
