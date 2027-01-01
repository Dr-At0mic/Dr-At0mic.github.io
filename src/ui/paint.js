// Without WebGL 2 the same drawings are painted on the floor as flat pictures.
import { raster, figure } from '../light/figures.js';

const put = (el, pixels) => {
  // brightness becomes paint: lime wash, as thick as the light would have been
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i + 3] = d[i];
    d[i] = 255;
    d[i + 1] = 228;
    d[i + 2] = 184;
  }
  const c = document.createElement('canvas');
  c.width = pixels.width;
  c.height = pixels.height;
  c.getContext('2d').putImageData(pixels, 0, 0);
  el.querySelector('canvas')?.remove();
  el.append(c);
};
export const paint = (el, light) => {
  if (light.figure) put(el, raster(640, 1, figure(light.figure, 1)));
  else if (light.image) {
    const img = new Image();
    img.onload = () => {
      const x = new OffscreenCanvas(img.width, img.height).getContext('2d');
      x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, img.width, img.height);
      for (let i = 0; i < d.data.length; i += 4) d.data[i + 1] = d.data[i + 2] = d.data[i];
      put(el, d);
    };
    img.src = light.image;
  }
};
export const paintAll = () => document.querySelectorAll('[data-sun]').forEach((el) => paint(el, JSON.parse(el.dataset.light)));
