// The shadow of two coconut palms leaning over the courtyard: white lets the sun through.
export function palmShadow(size = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, size, size);
  x.scale(size, size);

  const frond = (ox, oy, angle, length, droop, blur, alpha) => {
    x.save();
    x.filter = `blur(${blur}px)`;
    x.fillStyle = `rgba(0,0,0,${alpha})`;
    x.strokeStyle = `rgba(0,0,0,${alpha})`;
    const at = (t) => {
      const a = angle + droop * t * t;
      return [ox + Math.cos(angle) * length * t + Math.cos(a) * length * 0.12 * t, oy + Math.sin(angle) * length * t + droop * length * 0.42 * t * t, a + droop * 0.5 * t];
    };
    x.lineWidth = 0.006;
    x.beginPath();
    for (let i = 0; i <= 30; i++) {
      const [px, py] = at(i / 30);
      i ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.stroke();
    const n = 34;
    for (let i = 3; i < n; i++) {
      const t = i / n;
      const [px, py, a] = at(t);
      const reach = length * 0.36 * Math.sin(Math.PI * (0.16 + t * 0.8)) ** 0.8;
      for (const side of [-1, 1]) {
        const la = a + side * (1.05 - t * 0.55) + Math.sin(i * 7.3 + side) * 0.07;
        const ex = px + Math.cos(la) * reach;
        const ey = py + Math.sin(la) * reach + reach * 0.18;
        const w = 0.0062 * (1 - t * 0.35);
        x.beginPath();
        x.moveTo(px - Math.sin(la) * w, py + Math.cos(la) * w);
        x.quadraticCurveTo((px + ex) / 2 - Math.sin(la) * w * 1.3, (py + ey) / 2 + Math.cos(la) * w - reach * 0.03, ex, ey);
        x.quadraticCurveTo((px + ex) / 2 + Math.sin(la) * w * 1.3, (py + ey) / 2 - Math.cos(la) * w - reach * 0.03, px + Math.sin(la) * w, py - Math.cos(la) * w);
        x.fill();
      }
    }
    x.restore();
  };
  const k = size / 1024;
  frond(1.08, -0.1, 2.5, 0.62, -0.5, 7 * k, 0.75);
  frond(1.12, 0.1, 2.86, 0.5, -0.35, 4 * k, 0.85);
  frond(0.86, -0.16, 1.95, 0.44, 0.3, 9 * k, 0.6);
  frond(-0.1, 1.06, -0.62, 0.46, 0.3, 8 * k, 0.6);
  return c;
}
