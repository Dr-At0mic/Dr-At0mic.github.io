// Pictures for the light: describes → drawn → solved → kept. Nothing is solved twice, and the ones
// that visitors make up by typing are let go again, oldest first.
import { raster, figure, lettering, DISPLAY } from './figures.js';

const KEEP = 46;

export function createLibrary(court) {
  const maps = new Map(); // key → { promise, map, used }
  const images = new Map();
  let clock = 0;

  const image = (src) => {
    if (!images.has(src))
      images.set(
        src,
        (async () => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const x = c.getContext('2d');
          x.drawImage(img, 0, 0);
          // the 3D bust keeps its light in the red channel
          const d = x.getImageData(0, 0, c.width, c.height);
          for (let i = 0; i < d.data.length; i += 4) d.data[i + 1] = d.data[i + 2] = d.data[i];
          x.putImageData(d, 0, 0);
          return c;
        })(),
      );
    return images.get(src);
  };

  // scripts arrive as separate font files: ask for the one these letters need
  const fonts = (text) => document.fonts.load(`800 100px ${DISPLAY}`, text).catch(() => {});

  const paint = async (light, aspect) => {
    const n = court.cells;
    if (light.image) {
      const pic = await image(light.image);
      const px = raster(n, aspect, (c, a) => {
        const h = 0.99;
        const w = (h * pic.width) / pic.height;
        // centred on the face, which sits a little left of the picture's middle
        c.drawImage(pic, a / 2 - w * 0.515, 1 - h + 0.005, w, h);
      });
      return court.solve(px, { aspect, contrast: 10, gamma: 1.85, soften: 1 });
    }
    if (light.figure) return court.solve(raster(n, aspect, figure(light.figure, aspect)), { aspect, contrast: 17, gamma: 1.45 });
    const text = [].concat(light.text);
    await fonts(text.join(' '));
    const px = raster(n, aspect, (c, a) => lettering(c, text.join(' '), a, { lines: text.length > 1 ? text : null }));
    return court.solve(px, { aspect, contrast: 9, gamma: 1 });
  };

  const get = (light, aspect) => {
    const key = `${light.image || light.figure || `“${[].concat(light.text).join('/')}`}@${(Math.round(aspect * 25) / 25).toFixed(2)}`;
    let it = maps.get(key);
    if (!it) {
      it = { map: null, used: 0 };
      it.promise = paint(light, aspect).then((map) => {
        it.map = map;
        trim();
        return map;
      });
      maps.set(key, it);
    }
    it.used = ++clock;
    return it.promise;
  };

  const trim = () => {
    if (maps.size <= KEEP) return;
    const old = [...maps].filter(([, v]) => v.map && !court.inUse(v.map)).sort((a, b) => a[1].used - b[1].used);
    for (const [key, v] of old.slice(0, maps.size - KEEP)) {
      v.map.free();
      maps.delete(key);
    }
  };

  return { get };
}
