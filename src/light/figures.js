// What the light is asked to draw. Each figure paints light on black, in a square that runs from
// 0 to 1; brighter paint pulls in more of the patch's sunlight. Bold shapes with some tone in them
// work best: hairlines are thinner than water can focus.
//
// On a project, `"light": { "figure": "…", "caption": "…" }` in data.json picks one.

const TAU = Math.PI * 2;
const grey = (v) => `rgb(${Math.round(v * 255)},${Math.round(v * 255)},${Math.round(v * 255)})`;
const mix = (a, b, t) => a + (b - a) * t;
export const DISPLAY = '"Anek Malayalam", "Nirmala UI", "Noto Sans", system-ui, sans-serif';

/* ---------- a small pen ---------- */
function pen(c) {
  const p = {
    c,
    fill(v = 1) {
      c.fillStyle = typeof v === 'number' ? grey(v) : v;
      c.fill();
      return p;
    },
    stroke(w = 0.02, v = 1) {
      c.lineWidth = w;
      c.strokeStyle = typeof v === 'number' ? grey(v) : v;
      c.stroke();
      return p;
    },
    path(points, close = false) {
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      if (close) c.closePath();
      return p;
    },
    smooth(points, close = false) {
      // through the midpoints, so corners round off
      c.beginPath();
      const n = points.length;
      const mid = (i, j) => [(points[i % n][0] + points[j % n][0]) / 2, (points[i % n][1] + points[j % n][1]) / 2];
      if (close) {
        c.moveTo(...mid(n - 1, 0));
        for (let i = 0; i < n; i++) c.quadraticCurveTo(...points[i], ...mid(i, i + 1));
        c.closePath();
      } else {
        c.moveTo(...points[0]);
        for (let i = 1; i < n - 1; i++) c.quadraticCurveTo(...points[i], ...mid(i, i + 1));
        c.lineTo(...points[n - 1]);
      }
      return p;
    },
    dot(x, y, r, v = 1) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      return p.fill(v);
    },
    ring(x, y, r, w, v = 1, a = 0, b = TAU) {
      c.beginPath();
      c.arc(x, y, r, a, b);
      return p.stroke(w, v);
    },
    line(x1, y1, x2, y2, w = 0.014, v = 1) {
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      return p.stroke(w, v);
    },
    box(x, y, w, h, r = 0.02) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      return p;
    },
    text(t, x, y, size, v = 1, { weight = 800, align = 'center' } = {}) {
      c.font = `${weight} ${size}px ${DISPLAY}`;
      c.textAlign = align;
      c.textBaseline = 'alphabetic';
      c.fillStyle = grey(v);
      c.fillText(t, x, y);
      return p;
    },
    glow(x, y, r, v = 1, edge = 0) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, grey(v));
      g.addColorStop(1, grey(edge));
      c.globalCompositeOperation = 'lighter';
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      p.fill(g);
      c.globalCompositeOperation = 'source-over';
      return p;
    },
    slope(x1, y1, x2, y2, a, b) {
      const g = c.createLinearGradient(x1, y1, x2, y2);
      g.addColorStop(0, grey(a));
      g.addColorStop(1, grey(b));
      return g;
    },
  };
  c.lineCap = 'round';
  c.lineJoin = 'round';
  return p;
}

/* ---------- data some of the drawings really use ---------- */
// [lat, lon] of the 29 cities in Breathe's graph
const CITIES = [
  [28.61, 77.21], [19.08, 72.88], [22.57, 88.36], [13.08, 80.27], [12.97, 77.59], [17.39, 78.49], [23.02, 72.57], [18.52, 73.86],
  [26.91, 75.79], [26.85, 80.95], [26.45, 80.33], [21.15, 79.09], [22.72, 75.86], [23.26, 77.41], [25.59, 85.14], [26.14, 91.74],
  [8.52, 76.94], [9.93, 76.27], [17.69, 83.22], [20.3, 85.82], [30.73, 76.78], [31.63, 74.87], [25.32, 82.97], [11.02, 76.96],
  [9.93, 78.12], [21.25, 81.63], [23.34, 85.31], [30.32, 78.03], [26.24, 73.02],
];
// a coarse outline of the mainland, [lon, lat]
const INDIA = [
  [68.2, 23.7], [69.1, 22.4], [70.1, 21.0], [71.2, 20.7], [72.6, 21.3], [72.8, 19.0], [73.4, 16.4], [74.1, 14.8], [74.8, 12.9],
  [75.7, 11.3], [76.3, 9.9], [77.0, 8.4], [77.5, 8.1], [78.2, 8.9], [79.3, 10.3], [79.9, 11.6], [80.3, 13.2], [80.1, 15.4],
  [81.3, 16.4], [82.3, 17.0], [83.4, 17.8], [84.9, 19.3], [86.5, 20.0], [87.0, 21.5], [88.3, 21.6], [88.9, 22.2], [88.8, 23.6],
  [88.2, 24.4], [88.6, 25.5], [88.4, 26.4], [89.8, 26.3], [92.0, 25.2], [92.4, 24.0], [93.3, 23.0], [93.5, 24.4], [94.5, 25.6],
  [95.2, 26.6], [97.0, 27.6], [96.3, 29.2], [94.4, 29.3], [92.1, 27.8], [89.8, 26.9], [88.8, 27.3], [88.1, 27.9], [88.0, 26.6],
  [86.0, 26.6], [84.1, 27.4], [83.2, 27.4], [81.0, 28.5], [80.1, 28.9], [81.0, 30.2], [79.1, 31.0], [78.7, 32.3], [79.4, 33.2],
  [79.5, 34.6], [78.0, 35.4], [76.6, 34.9], [75.2, 34.6], [74.0, 34.0], [74.3, 32.8], [74.9, 32.0], [74.5, 30.9], [73.9, 30.0],
  [73.2, 29.0], [72.0, 28.0], [70.7, 27.8], [69.6, 26.8], [70.2, 25.8], [70.9, 25.1], [70.6, 24.3], [69.3, 24.3],
];

// EAN-13: 890 is India's prefix, and the last digit is computed
function ean13(twelve) {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const sum = [...twelve].reduce((s, d, i) => s + d * (i % 2 ? 3 : 1), 0);
  const code = twelve + ((10 - (sum % 10)) % 10);
  const inv = (b) => [...b].map((x) => (x === '1' ? '0' : '1')).join('');
  const G = (d) => [...inv(L[d])].reverse().join('');
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += parity[code[0]][i - 1] === 'L' ? L[code[i]] : G(code[i]);
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += inv(L[code[i]]);
  return { bits: bits + '101', code };
}

// the same "random" numbers every time
const dice = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const cylinder = (p, x, y, w, h, v, rows = 3) => {
  const { c } = p;
  const ry = w * 0.16;
  c.beginPath();
  c.ellipse(x, y + h, w / 2, ry, 0, 0, Math.PI);
  c.lineTo(x - w / 2, y);
  c.ellipse(x, y, w / 2, ry, 0, Math.PI, 0, true);
  c.closePath();
  p.fill(p.slope(x - w / 2, 0, x + w / 2, 0, v * 0.3, v * 0.95));
  for (let i = 1; i < rows; i++) {
    c.beginPath();
    c.ellipse(x, y + (h * i) / rows, w / 2, ry, 0, 0, Math.PI);
    p.stroke(w * 0.055, 0);
  }
  c.beginPath();
  c.ellipse(x, y, w / 2, ry, 0, 0, TAU);
  p.fill(v);
};

/* ---------- the figures ---------- */
export const FIGURES = {
  // 29 cities, each joined to its three nearest
  india(p) {
    const k = 0.0315;
    const at = (lon, lat) => [0.5 + (lon - 82.4) * k * 0.94, 0.5 - (lat - 21.8) * k];
    p.path(INDIA.map(([lon, lat]) => at(lon, lat)), true).fill(0.34).stroke(0.011, 0.75);
    const nodes = CITIES.map(([lat, lon]) => at(lon, lat));
    nodes.forEach((a, i) => {
      nodes
        .map((b, j) => [j, Math.hypot(a[0] - b[0], a[1] - b[1])])
        .filter(([j]) => j !== i)
        .sort((x, y) => x[1] - y[1])
        .slice(0, 3)
        .forEach(([j]) => p.line(...a, ...nodes[j], 0.0075, 0.8));
    });
    nodes.forEach((n, i) => p.dot(...n, i === 16 ? 0.026 : 0.0165, 1));
  },

  // a voice leaving a phone
  phone(p) {
    const { c } = p;
    c.save();
    c.translate(0.27, 0.53);
    c.rotate(-0.16);
    p.box(-0.125, -0.27, 0.25, 0.54, 0.045).fill(0.95);
    p.box(-0.1, -0.225, 0.2, 0.43, 0.018).fill(0.16);
    // the microphone on its screen
    p.box(-0.035, -0.12, 0.07, 0.14, 0.035).fill(1);
    p.ring(0, -0.02, 0.066, 0.014, 1, 0.15, Math.PI - 0.15);
    p.line(0, 0.046, 0, 0.085, 0.014, 1);
    c.restore();
    for (let i = 0; i < 5; i++) p.ring(0.33, 0.48, 0.2 + i * 0.1, mix(0.034, 0.015, i / 4), mix(1, 0.62, i / 4), -0.72, 0.52);
  },

  // an itemised receipt, curling out of the printer
  receipt(p) {
    const { c } = p;
    const edge = (x, s) => Array.from({ length: 21 }, (_, i) => [x + Math.sin(i * 0.34 + 0.4) * 0.022 * s + i * 0.0022, 0.14 + i * 0.037]);
    const l = edge(0.27, 1);
    const r = edge(0.69, 1);
    const tear = Array.from({ length: 13 }, (_, i) => [mix(r[20][0], l[20][0], i / 12), 0.88 + (i % 2 ? 0.026 : 0)]);
    p.path([...l, ...tear.reverse(), ...r.reverse()], true);
    p.fill(p.slope(0.25, 0, 0.78, 0.2, 0.95, 0.5));
    p.box(0.17, 0.085, 0.66, 0.085, 0.03).fill(1);
    p.box(0.22, 0.125, 0.56, 0.018, 0.008).fill(0);
    const row = (y, a, b, h = 0.017) => {
      const dx = Math.sin(((y - 0.14) / 0.037) * 0.34 + 0.4) * 0.022 + ((y - 0.14) / 0.037) * 0.0022;
      p.box(0.32 + dx, y, a, h, 0.006).fill(0.02);
      if (b) p.box(0.655 - b + dx, y, b, h, 0.006).fill(0.02);
    };
    row(0.235, 0.2, 0, 0.034);
    [0.17, 0.12, 0.2, 0.14, 0.17].forEach((w, i) => row(0.315 + i * 0.05, w, 0.07));
    row(0.585, 0.335, 0, 0.008);
    row(0.62, 0.11, 0.13, 0.034);
    const { bits } = ean13('890202600033');
    const dx = 0.035;
    for (let i = 0; i < 95; i++) if (bits[i] === '1') c.fillRect(0.325 + dx + i * 0.0034, 0.72, 0.0037, 0.1);
  },

  // a black hole, lensed: the disc's far side bends up over the shadow
  singularity(p) {
    const { c } = p;
    c.save();
    c.translate(0.5, 0.5);
    c.rotate(-0.22);
    const disc = (front) => {
      for (let i = 0; i < 46; i++) {
        const t = i / 45;
        const r = mix(0.19, 0.47, t);
        c.beginPath();
        c.ellipse(0, 0, r, r * 0.2, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
        const g = c.createLinearGradient(-r, 0, r, 0);
        const v = (1 - t) ** 0.8 * (0.82 + 0.18 * Math.sin(i * 1.9));
        g.addColorStop(0, grey(Math.min(1, v * 1.3)));
        g.addColorStop(0.5, grey(v * 0.9));
        g.addColorStop(1, grey(v * 0.6));
        c.globalCompositeOperation = 'lighten';
        p.stroke(0.0085, g);
      }
      c.globalCompositeOperation = 'source-over';
    };
    for (let i = 0; i < 20; i++) p.ring(0, 0, 0.176 + i * 0.0047, 0.007, 0.95 * (1 - i / 20) ** 1.3);
    disc(false);
    p.dot(0, 0, 0.158, 0);
    p.ring(0, 0, 0.164, 0.011, 1);
    disc(true);
    c.restore();
  },

  // a query on the sphere of meanings, and its five nearest neighbours
  embedding(p) {
    const { c } = p;
    const R = 0.4;
    const g = c.createRadialGradient(0.38, 0.36, 0.02, 0.5, 0.5, R);
    g.addColorStop(0, grey(0.5));
    g.addColorStop(0.75, grey(0.2));
    g.addColorStop(1, grey(0.5));
    c.beginPath();
    c.arc(0.5, 0.5, R, 0, TAU);
    p.fill(g);
    for (const k of [0.34, 0.78]) {
      c.beginPath();
      c.ellipse(0.5, 0.5, R, R * k, 0.3, 0, TAU);
      p.stroke(0.006, 0.55);
      c.beginPath();
      c.ellipse(0.5, 0.5, R * k, R, 0.3, 0, TAU);
      p.stroke(0.006, 0.55);
    }
    const r = dice(77);
    const pts = Array.from({ length: 70 }, () => {
      const a = r() * TAU;
      const d = Math.sqrt(r()) * 0.9 * R;
      return [0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d];
    });
    const q = [0.58, 0.42];
    const order = [...pts].sort((a, b) => Math.hypot(a[0] - q[0], a[1] - q[1]) - Math.hypot(b[0] - q[0], b[1] - q[1]));
    order.slice(5).forEach((n) => p.dot(...n, 0.0095, 0.8));
    order.slice(0, 5).forEach((n) => p.line(...q, ...n, 0.011, 1).dot(...n, 0.021, 1));
    p.dot(...q, 0.036, 1);
  },

  // the radial menu, one wedge chosen, a file on its way in
  wheel(p) {
    const { c } = p;
    const wedge = (r0, r1, a, b, v) => {
      c.beginPath();
      c.arc(0.46, 0.53, r1, a, b);
      c.arc(0.46, 0.53, r0, b, a, true);
      c.closePath();
      p.fill(v);
    };
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU - TAU / 16;
      const on = i === 7;
      wedge(0.14, on ? 0.35 : 0.3, a + 0.035, a + TAU / 8 - 0.035, on ? 1 : mix(0.3, 0.6, (i % 3) / 2));
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU - TAU / 32;
      if (i !== 14 && i !== 13 && i !== 15) wedge(0.325, 0.375, a + 0.025, a + TAU / 16 - 0.025, 0.28);
    }
    p.ring(0.46, 0.53, 0.095, 0.014, 0.9);
    // the file
    c.save();
    c.translate(0.755, 0.23);
    c.rotate(0.2);
    p.path([[-0.075, -0.105], [0.03, -0.105], [0.075, -0.06], [0.075, 0.105], [-0.075, 0.105]], true).fill(1);
    p.path([[0.03, -0.105], [0.03, -0.06], [0.075, -0.06]], true).fill(0.25);
    [0, 0.035, 0.07].forEach((y, i) => p.line(-0.045, y - 0.015, i === 2 ? 0.01 : 0.045, y - 0.015, 0.012, 0.05));
    c.restore();
  },

  // a chat bubble with the waiting room inside it
  queue(p) {
    const { c } = p;
    c.beginPath();
    c.roundRect(0.1, 0.16, 0.8, 0.56, 0.12);
    p.fill(p.slope(0, 0.16, 0, 0.72, 0.62, 0.34));
    p.path([[0.2, 0.66], [0.15, 0.88], [0.4, 0.7]], true).fill(0.36);
    for (let i = 0; i < 4; i++) {
      const x = 0.25 + i * 0.167;
      const first = i === 0;
      const v = first ? 1 : 0.06;
      p.dot(x, 0.345, 0.05, v);
      c.beginPath();
      c.moveTo(x - 0.075, 0.57);
      c.bezierCurveTo(x - 0.075, 0.375, x + 0.075, 0.375, x + 0.075, 0.57);
      c.closePath();
      p.fill(v);
    }
  },

  // a book, and the graph that grew out of it
  graph(p) {
    const { c } = p;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(0.5, 0.75);
      c.bezierCurveTo(0.5 + s * 0.1, 0.68, 0.5 + s * 0.26, 0.68, 0.5 + s * 0.38, 0.72);
      c.lineTo(0.5 + s * 0.38, 0.9);
      c.bezierCurveTo(0.5 + s * 0.26, 0.86, 0.5 + s * 0.1, 0.86, 0.5, 0.93);
      c.closePath();
      p.fill(p.slope(0.5, 0, 0.5 + s * 0.38, 0, 0.35, 0.95));
    }
    const n = [[0.5, 0.48], [0.32, 0.38], [0.69, 0.35], [0.2, 0.22], [0.44, 0.2], [0.63, 0.14], [0.84, 0.22], [0.15, 0.48], [0.85, 0.47]];
    const e = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [1, 7], [2, 8], [4, 5]];
    p.line(0.5, 0.74, 0.5, 0.48, 0.016, 1);
    e.forEach(([a, b]) => p.line(...n[a], ...n[b], 0.013, 0.8));
    n.forEach((q, i) => p.dot(...q, [0.062, 0.045, 0.045][i] || 0.033, 1));
    p.dot(0.5, 0.48, 0.03, 0.1);
  },

  // one house; every tenant behind their own door, and one of them is open
  doors(p) {
    const { c } = p;
    p.path([[0.08, 0.34], [0.5, 0.1], [0.92, 0.34]], true).fill(p.slope(0, 0.1, 0, 0.34, 1, 0.55));
    p.box(0.12, 0.36, 0.76, 0.54, 0.01).fill(0.2);
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 4; i++) {
        const x = 0.165 + i * 0.178;
        const y = 0.41 + r * 0.25;
        const open = r === 1 && i === 2;
        p.box(x, y, 0.135, 0.19, 0.012).fill(open ? 1 : 0.68);
        if (open) {
          p.path([[x, y], [x + 0.055, y + 0.022], [x + 0.055, y + 0.205], [x, y + 0.19]], true).fill(0.06);
        } else {
          p.box(x + 0.018, y + 0.02, 0.099, 0.065, 0.006).fill(0.3);
          p.box(x + 0.018, y + 0.1, 0.099, 0.07, 0.006).fill(0.3);
          p.dot(x + 0.118, y + 0.094, 0.008, 1);
        }
      }
    }
    c.save();
    c.globalCompositeOperation = 'lighter';
    p.path([[0.521, 0.855], [0.656, 0.855], [0.76, 0.985], [0.43, 0.985]], true).fill(p.slope(0, 0.85, 0, 0.985, 0.85, 0.05));
    c.restore();
  },

  // one message, six networks
  megaphone(p) {
    const { c } = p;
    c.save();
    c.translate(0.36, 0.56);
    c.rotate(-0.32);
    p.path([[-0.06, -0.075], [0.2, -0.2], [0.2, 0.2], [-0.06, 0.075]], true).fill(p.slope(-0.06, 0, 0.2, 0, 0.55, 1));
    c.beginPath();
    c.ellipse(0.2, 0, 0.045, 0.2, 0, 0, TAU);
    p.fill(0.25).stroke(0.014, 1);
    p.box(-0.2, -0.075, 0.13, 0.15, 0.04).fill(0.9);
    p.path([[-0.15, 0.09], [-0.07, 0.09], [-0.045, 0.26], [-0.12, 0.26]], true).fill(0.8);
    for (let i = 0; i < 6; i++) {
      const a = -0.78 + i * 0.312;
      const x = 0.17;
      p.line(x + Math.cos(a) * 0.19, Math.sin(a) * 0.25, x + Math.cos(a) * 0.3, Math.sin(a) * 0.39, 0.015, 0.8);
      p.dot(x + Math.cos(a) * 0.36, Math.sin(a) * 0.47, 0.03, 1);
    }
    c.restore();
  },

  // one request, span by span, under the probe's pulse
  trace(p) {
    const spans = [[0, 1], [0.05, 0.3], [0.1, 0.2], [0.36, 0.5], [0.4, 0.38], [0.44, 0.1], [0.55, 0.2], [0.88, 0.1]];
    spans.forEach(([a, w], i) => p.box(0.09 + a * 0.82, 0.42 + i * 0.066, Math.max(0.05, w * 0.82), 0.042, 0.021).fill(i === 4 ? 1 : mix(0.75, 0.4, (i % 4) / 3)));
    p.path([[0.09, 0.25], [0.34, 0.25], [0.39, 0.2], [0.43, 0.25], [0.47, 0.25], [0.505, 0.08], [0.55, 0.36], [0.585, 0.25], [0.64, 0.25], [0.69, 0.19], [0.74, 0.25], [0.91, 0.25]]).stroke(0.021, 1);
  },

  // the landmarks a pose model sees
  posture(p) {
    const { c } = p;
    c.beginPath();
    c.ellipse(0.5, 0.3, 0.125, 0.165, 0, 0, TAU);
    p.fill(p.slope(0.37, 0, 0.63, 0, 0.3, 0.6));
    p.smooth([[0.1, 0.95], [0.12, 0.7], [0.28, 0.58], [0.44, 0.53], [0.45, 0.43], [0.55, 0.43], [0.56, 0.53], [0.72, 0.58], [0.88, 0.7], [0.9, 0.95]]).fill(0.34);
    const j = { ls: [0.24, 0.64], rs: [0.76, 0.64], le: [0.16, 0.9], re: [0.84, 0.9], n: [0.5, 0.33], a: [0.44, 0.27], b: [0.56, 0.27], m: [0.5, 0.41], c: [0.5, 0.64], h: [0.5, 0.93] };
    [['ls', 'rs'], ['ls', 'le'], ['rs', 're'], ['c', 'h'], ['n', 'c'], ['a', 'b'], ['a', 'n'], ['b', 'n']].forEach(([a, b]) => p.line(...j[a], ...j[b], 0.013, 0.95));
    Object.values(j).forEach((q) => p.dot(...q, 0.022, 1));
    p.ring(0.5, 0.3, 0.23, 0.012, 0.85, Math.PI * 1.12, Math.PI * 1.88);
  },

  // twenty-four hours, with the day's events on their own orbits
  day(p) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU - Math.PI / 2;
      const big = i % 6 === 0;
      p.line(0.5 + Math.cos(a) * 0.43, 0.5 + Math.sin(a) * 0.43, 0.5 + Math.cos(a) * (big ? 0.36 : 0.39), 0.5 + Math.sin(a) * (big ? 0.36 : 0.39), big ? 0.02 : 0.011, big ? 1 : 0.7);
    }
    [[0.31, -1.4, 0.2, 1], [0.31, 0.7, 1.5, 0.6], [0.24, -0.5, 1.1, 0.8], [0.24, 2, 3.6, 1], [0.17, 2.6, 4.6, 0.7]].forEach(([r, a, b, v]) => p.ring(0.5, 0.5, r, 0.038, v, a, b));
    p.line(0.5, 0.5, 0.5 + 0.35 * Math.cos(-0.25), 0.5 + 0.35 * Math.sin(-0.25), 0.014, 1);
    p.glow(0.5, 0.5, 0.11, 1, 0).dot(0.5, 0.5, 0.05, 1);
  },

  // every machine in the house, as a ring that fills
  gauges(p) {
    const g = [[0.31, 0.33, 0.2, 0.72], [0.72, 0.28, 0.135, 0.45], [0.73, 0.64, 0.185, 0.88], [0.32, 0.73, 0.13, 0.3]];
    g.forEach(([x, y, r, f]) => {
      p.ring(x, y, r, r * 0.3, 0.2, Math.PI * 0.75, Math.PI * 2.25);
      p.ring(x, y, r, r * 0.3, 1, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * f));
      p.dot(x, y, r * 0.24, 0.85);
    });
  },

  // two windows; the screen share only ever sees one
  overlay(p) {
    const { c } = p;
    p.box(0.08, 0.13, 0.66, 0.5, 0.035).fill(0.42);
    p.box(0.08, 0.13, 0.66, 0.075, 0.035).fill(0.95);
    [0.14, 0.18, 0.22].forEach((x) => p.dot(x, 0.168, 0.012, 0.05));
    [0.3, 0.37, 0.44].forEach((y, i) => p.line(0.15, y, 0.15 + [0.24, 0.18, 0.2][i], y, 0.022, 0.85));
    p.box(0.4, 0.36, 0.52, 0.45, 0.04).fill(0);
    c.setLineDash([0.045, 0.036]);
    p.box(0.41, 0.37, 0.5, 0.43, 0.035).stroke(0.019, 1);
    c.setLineDash([]);
    p.smooth([[0.5, 0.585], [0.56, 0.51], [0.66, 0.475], [0.76, 0.51], [0.82, 0.585]]).stroke(0.02, 1);
    p.smooth([[0.5, 0.585], [0.56, 0.66], [0.66, 0.695], [0.76, 0.66], [0.82, 0.585]]).stroke(0.02, 1);
    p.dot(0.66, 0.585, 0.052, 1);
    p.line(0.53, 0.73, 0.79, 0.44, 0.05, 0).line(0.53, 0.73, 0.79, 0.44, 0.02, 1);
  },

  // five tiers of people, like the steps down to a temple pond
  steps(p) {
    for (let i = 0; i < 5; i++) {
      const w = 0.2 + i * 0.165;
      const y = 0.13 + i * 0.155;
      p.path([[0.5 - w / 2, y], [0.5 + w / 2, y], [0.5 + w / 2 + 0.042, y + 0.04], [0.5 - w / 2 - 0.042, y + 0.04]], true).fill(1);
      p.path([[0.5 - w / 2 - 0.042, y + 0.05], [0.5 + w / 2 + 0.042, y + 0.05], [0.5 + w / 2 + 0.042, y + 0.14], [0.5 - w / 2 - 0.042, y + 0.14]], true).fill(mix(0.55, 0.24, i / 4));
      for (let k = 0; k <= i; k++) p.dot(0.5 + (k - i / 2) * 0.155, y + 0.095, 0.026, 1);
    }
  },

  // billing periods, a bead per day; the coil widens where the plan was upgraded
  coil(p) {
    const turns = 4;
    for (let i = 0; i < 30 * turns; i++) {
      const t = i / (30 * turns);
      const a = t * turns * TAU - Math.PI / 2;
      const r = 0.1 + t * 0.25 + (t > 0.62 ? 0.085 : 0);
      p.dot(0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, mix(0.009, 0.0165, t), t > 0.62 ? 1 : 0.72);
    }
    p.glow(0.5, 0.5, 0.07, 1, 0.2);
  },

  barcode(p) {
    const { c } = p;
    const { bits, code } = ean13('890202600033');
    p.box(0.07, 0.17, 0.86, 0.66, 0.03).fill(0.9);
    c.fillStyle = '#000';
    const m = 0.74 / 95;
    for (let i = 0; i < 95; i++) {
      const guard = i < 3 || i > 91 || (i > 44 && i < 50);
      if (bits[i] === '1') c.fillRect(0.13 + i * m, 0.235, m * 1.04, guard ? 0.47 : 0.42);
    }
    p.text(code.slice(1, 7), 0.13 + 24 * m, 0.77, 0.085, 0, { weight: 600 }).text(code.slice(7), 0.13 + 71 * m, 0.77, 0.085, 0, { weight: 600 });
    p.box(0.03, 0.44, 0.94, 0.02, 0.01).fill(1);
  },

  // a house, inside the score it was given
  house(p) {
    const { c } = p;
    const w = [0.22, 0.16, 0.2, 0.14, 0.18, 0.1];
    let a = Math.PI * 0.8;
    w.forEach((k, i) => {
      const b = a + k * Math.PI * 1.4;
      c.lineCap = 'butt';
      p.ring(0.5, 0.52, 0.41, 0.055, [1, 1, 0.3, 1, 1, 0.3][i], a + 0.03, b - 0.03);
      a = b;
    });
    c.lineCap = 'round';
    p.path([[0.22, 0.5], [0.5, 0.25], [0.78, 0.5], [0.7, 0.5], [0.5, 0.325], [0.3, 0.5]], true).fill(1);
    p.path([[0.3, 0.52], [0.5, 0.345], [0.7, 0.52], [0.7, 0.75], [0.3, 0.75]], true).fill(0.5);
    p.box(0.455, 0.585, 0.09, 0.165, 0.006).fill(0.04);
    p.box(0.345, 0.56, 0.07, 0.07, 0.005).fill(1);
    p.box(0.585, 0.56, 0.07, 0.07, 0.005).fill(1);
  },

  // leads, qualified on the way down; the few that convert land in a database of their own
  funnel(p) {
    const { c } = p;
    [[0.42, 0.33, 0.2], [0.31, 0.22, 0.34], [0.2, 0.115, 0.48]].forEach(([a, b, y], i) => {
      p.path([[0.5 - a, y], [0.5 + a, y], [0.5 + b, y + 0.115], [0.5 - b, y + 0.115]], true).fill(p.slope(0.5 - a, 0, 0.5 + a, 0, 0.35, 0.95));
      c.beginPath();
      c.ellipse(0.5, y, a, 0.022, 0, 0, TAU);
      p.fill([0.8, 0.9, 1][i]);
    });
    const r = dice(9);
    for (let i = 0; i < 17; i++) p.dot(0.16 + r() * 0.68, 0.055 + r() * 0.09, 0.014, 0.9);
    p.dot(0.5, 0.635, 0.015, 1).dot(0.5, 0.685, 0.015, 1);
    cylinder(p, 0.5, 0.77, 0.25, 0.14, 1, 2);
  },

  // a hire car, and the road it bills for
  car(p) {
    const { c } = p;
    c.beginPath();
    c.moveTo(0.06, 0.62);
    c.bezierCurveTo(0.05, 0.52, 0.09, 0.47, 0.2, 0.455);
    c.bezierCurveTo(0.27, 0.45, 0.29, 0.44, 0.33, 0.37);
    c.bezierCurveTo(0.37, 0.29, 0.43, 0.275, 0.53, 0.275);
    c.bezierCurveTo(0.65, 0.275, 0.71, 0.31, 0.755, 0.42);
    c.bezierCurveTo(0.85, 0.43, 0.94, 0.46, 0.945, 0.56);
    c.bezierCurveTo(0.95, 0.61, 0.945, 0.64, 0.93, 0.65);
    c.lineTo(0.08, 0.65);
    c.closePath();
    p.fill(p.slope(0, 0.27, 0, 0.66, 1, 0.36));
    p.smooth([[0.365, 0.435], [0.395, 0.345], [0.44, 0.32], [0.515, 0.318], [0.52, 0.435]], true).fill(0.05);
    p.smooth([[0.545, 0.435], [0.545, 0.318], [0.63, 0.325], [0.68, 0.36], [0.71, 0.435]], true).fill(0.05);
    p.line(0.17, 0.53, 0.85, 0.53, 0.01, 1);
    for (const x of [0.235, 0.765]) p.dot(x, 0.65, 0.105, 0).dot(x, 0.66, 0.085, 0.8).dot(x, 0.66, 0.048, 0.1).dot(x, 0.66, 0.026, 1);
    p.dot(0.095, 0.55, 0.026, 1);
    for (let i = 0; i < 7; i++) p.box(0.04 + i * 0.135, 0.79, 0.085, 0.022, 0.01).fill(0.85);
  },

  // a playbook, open, with its lines lifting off towards whoever reads it
  book(p) {
    const { c } = p;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(0.5, 0.5);
      c.bezierCurveTo(0.5 + s * 0.12, 0.42, 0.5 + s * 0.3, 0.42, 0.5 + s * 0.43, 0.47);
      c.lineTo(0.5 + s * 0.43, 0.84);
      c.bezierCurveTo(0.5 + s * 0.3, 0.79, 0.5 + s * 0.12, 0.79, 0.5, 0.88);
      c.closePath();
      p.fill(p.slope(0.5, 0, 0.5 + s * 0.43, 0, 0.35, 0.95));
      for (let i = 0; i < 4; i++) {
        const y = 0.55 + i * 0.065;
        c.beginPath();
        c.moveTo(0.5 + s * 0.07, y - 0.012);
        c.quadraticCurveTo(0.5 + s * 0.2, y - 0.055, 0.5 + s * (i === 3 ? 0.27 : 0.37), y - 0.028);
        p.stroke(0.016, 0.03);
      }
    }
    for (let i = 0; i < 5; i++) {
      const y = 0.37 - i * 0.068;
      const w = 0.25 - i * 0.045;
      p.line(0.5 - w, y, 0.5 - w * 0.15, y, 0.017, 1 - i * 0.1).line(0.5 + w * 0.15, y, 0.5 + w, y, 0.017, 1 - i * 0.1);
    }
  },

  // from the database, through everything in between, to the phone
  ends(p) {
    const { c } = p;
    cylinder(p, 0.26, 0.3, 0.36, 0.42, 1, 3);
    for (let i = 0; i < 4; i++) p.dot(0.5 + i * 0.058, 0.51, 0.015 + i * 0.002, 1);
    c.save();
    c.translate(0.82, 0.51);
    p.box(-0.125, -0.27, 0.25, 0.54, 0.045).fill(0.95);
    p.box(-0.098, -0.215, 0.196, 0.4, 0.016).fill(0.1);
    p.box(-0.07, -0.185, 0.14, 0.11, 0.014).fill(1);
    p.box(-0.07, -0.05, 0.14, 0.03, 0.012).fill(0.8);
    p.box(-0.07, 0.005, 0.1, 0.03, 0.012).fill(0.8);
    p.box(-0.07, 0.1, 0.14, 0.05, 0.02).fill(1);
    p.dot(0, 0.228, 0.016, 0.1);
    c.restore();
  },

  king(p) {
    const { c } = p;
    const shade = p.slope(0.3, 0, 0.7, 0, 1, 0.45);
    c.beginPath();
    c.moveTo(0.5, 0.045);
    p.line(0.5, 0.05, 0.5, 0.19, 0.034, 1).line(0.445, 0.1, 0.555, 0.1, 0.034, 1);
    p.path([[0.39, 0.2], [0.61, 0.2], [0.575, 0.345], [0.425, 0.345]], true).fill(shade);
    p.box(0.375, 0.355, 0.25, 0.034, 0.017).fill(1);
    p.box(0.405, 0.4, 0.19, 0.026, 0.013).fill(0.8);
    c.beginPath();
    c.moveTo(0.44, 0.435);
    c.bezierCurveTo(0.45, 0.6, 0.42, 0.7, 0.35, 0.775);
    c.lineTo(0.65, 0.775);
    c.bezierCurveTo(0.58, 0.7, 0.55, 0.6, 0.56, 0.435);
    c.closePath();
    p.fill(shade);
    p.box(0.325, 0.787, 0.35, 0.04, 0.02).fill(0.9);
    p.box(0.28, 0.84, 0.44, 0.085, 0.03).fill(shade);
  },
};

/* ---------- lettering ---------- */
// As large as the patch allows, on as many lines as read biggest.
export function lettering(c, text, aspect, { weight = 800, lines = null, pad = 0.05, stretch = 100 } = {}) {
  const font = (px) => `${weight} ${px}px ${DISPLAY}`;
  c.fontKerning = 'normal';
  if ('fontStretch' in c) c.fontStretch = stretch >= 125 ? 'expanded' : stretch <= 80 ? 'condensed' : 'normal';
  c.font = font(100);
  const measure = (rows) => {
    const m = rows.map((t) => c.measureText(t));
    const w = Math.max(...m.map((r) => r.actualBoundingBoxRight + r.actualBoundingBoxLeft)) / 100;
    const up = Math.max(...m.map((r) => r.actualBoundingBoxAscent)) / 100;
    const down = Math.max(...m.map((r) => r.actualBoundingBoxDescent)) / 100;
    const lead = Math.max(0.78, up + down + 0.06);
    const h = up + down + lead * (rows.length - 1);
    return { rows, w, h, up, lead, size: Math.min((aspect - 2 * pad) / w, (1 - 2 * pad) / h) };
  };
  let best;
  if (lines) best = measure(lines);
  else {
    const words = text.trim().split(/\s+/);
    best = measure([words.join(' ')]);
    for (let n = 2; n <= Math.min(words.length, 6); n++) {
      const rows = Array.from({ length: n }, () => []);
      const total = words.join(' ').length;
      let used = 0;
      words.forEach((w) => {
        rows[Math.min(n - 1, Math.floor(((used + w.length / 2) / total) * n))].push(w);
        used += w.length + 1;
      });
      const option = measure(rows.filter((r) => r.length).map((r) => r.join(' ')));
      if (option.size > best.size * 1.02) best = option;
    }
  }
  c.font = font(best.size);
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff';
  const top = (1 - best.h * best.size) / 2 + best.up * best.size;
  best.rows.forEach((t, i) => c.fillText(t, aspect / 2, top + i * best.lead * best.size));
}

/* ---------- on to the solver's square ---------- */
// The patch can be any shape; the solver wants n × n. `paint` works in a space aspect × 1.
export function raster(n, aspect, paint) {
  const el = document.createElement('canvas');
  el.width = el.height = n;
  const c = el.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#000';
  c.fillRect(0, 0, n, n);
  c.scale(n / aspect, n);
  paint(c, aspect);
  return c.getImageData(0, 0, n, n);
}

// a figure, centred in the patch with a margin round it
export const figure = (name, aspect, margin = 0.05) => (c) => {
  const s = Math.min(1, aspect) * (1 - 2 * margin);
  c.translate((aspect - s) / 2, (1 - s) / 2);
  c.scale(s, s);
  (FIGURES[name] || FIGURES.day)(pen(c));
};
