// The colour of the light at each hour of a clear day in Thiruvananthapuram, from first sun to moon.
//            hour   sun (linear)          shade (linear)        bounce              shear
const DAY = [
  [6.2, [1.42, 0.92, 0.6], [0.2, 0.155, 0.2], [1.0, 0.45, 0.28], 0.13],
  [7.4, [1.5, 1.16, 0.74], [0.25, 0.215, 0.235], [1.0, 0.5, 0.3], 0.1],
  [9.5, [1.52, 1.34, 0.98], [0.31, 0.285, 0.285], [1.0, 0.55, 0.36], 0.055],
  [12.3, [1.56, 1.5, 1.26], [0.38, 0.36, 0.35], [1.0, 0.62, 0.45], 0],
  [15.2, [1.56, 1.32, 0.86], [0.32, 0.28, 0.265], [1.0, 0.55, 0.32], -0.05],
  [17.2, [1.62, 1.02, 0.42], [0.26, 0.19, 0.17], [1.0, 0.45, 0.2], -0.095],
  [18.4, [1.5, 0.62, 0.34], [0.17, 0.115, 0.185], [1.0, 0.34, 0.24], -0.13],
  [19.3, [0.72, 0.56, 0.72], [0.085, 0.078, 0.16], [0.8, 0.4, 0.5], -0.05],
  [20, [0.8, 0.98, 1.36], [0.06, 0.066, 0.13], [0.5, 0.5, 0.75], 0.05],
  [24, [0.92, 1.1, 1.48], [0.055, 0.062, 0.125], [0.5, 0.55, 0.85], 0.02],
];
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

export function skyAt(hour, rain = 0) {
  let i = 0;
  while (i < DAY.length - 2 && DAY[i + 1][0] < hour) i++;
  const [h0, s0, a0, b0, k0] = DAY[i];
  const [h1, s1, a1, b1, k1] = DAY[i + 1];
  const t = Math.min(1, Math.max(0, (hour - h0) / (h1 - h0)));
  const sun = lerp3(s0, s1, t);
  const sky = lerp3(a0, a1, t);
  // cloud: a cooler, flatter light, though the sun still finds a gap
  const grey = (sun[0] + sun[1] + sun[2]) / 3;
  return {
    sun: sun.map((v) => lerp(v, grey * 0.8, rain * 0.6)),
    sky: sky.map((v, j) => v * lerp(1, [0.72, 0.82, 0.95][j], rain)),
    bounce: lerp3(b0, b1, t),
    shear: lerp(k0, k1, t),
  };
}

export function clock(hour) {
  const h = Math.floor(hour) % 24;
  const m = Math.floor(((hour % 1) * 60) / 5) * 5;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
