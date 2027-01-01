// Ties the page to the light. Every [data-sun] element is a place the patch of sunlight can fall;
// whichever is nearest the middle of the screen has it. Scroll also sets the time of day, and the
// stretch after the hero leans the camera over to show how it's done.
import { skyAt, clock } from './light/day.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const near = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
const read = (el) => JSON.parse(el.dataset.light);

export function createDirector({ court, library, still, sound }) {
  const s = court.s;
  const suns = [...document.querySelectorAll('[data-sun]')].map((el) => ({ el, light: read(el) }));
  const hours = [...document.querySelectorAll('[data-hour]')];
  const rainy = [...document.querySelectorAll('[data-rain]')];
  const trick = document.querySelector('[data-trick]');
  const trickSun = suns.find((x) => x.el.closest('[data-trick]'));
  const steps = [...document.querySelectorAll('.trick__steps p')];
  const lists = [...document.querySelectorAll('[data-lightlist]')].map((el) => {
    const all = [...el.querySelectorAll('[data-pick]')];
    const core = all.filter((x) => x.classList.contains('tool--core'));
    const sun = suns.find((x) => el.contains(x.el));
    return { el, sun, all, scrolls: core.length ? core : all, caption: el.querySelector('[data-caption]'), text: el.querySelector('.split__text'), hold: el.querySelector('.split__light'), lit: null, pinned: null, pinnedAt: 0 };
  });

  let current = null;
  let previous = null;
  let moved = 1;
  let override = null; // a case study borrows the light
  let opening = null;
  let marks = [];
  let max = 1;
  let scroll = 0;
  let hour = 6.3;
  let rain = 0;
  let wantRain = false;
  let web = 5;
  let asked = '';
  let yaw = 0;
  let nextDrip = 3;
  const names = { time: document.querySelector('[data-time]'), dial: document.querySelector('[data-dial]'), sun: document.querySelector('.dial__sun') };
  const navs = [...document.querySelectorAll('.eave__nav a, .menu nav a')];
  const sections = [...document.querySelectorAll('[data-section]')];

  const measure = () => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    max = Math.max(1, document.documentElement.scrollHeight - vh);
    marks = hours
      .map((el) => {
        const r = el.getBoundingClientRect();
        return [clamp(r.top + y + Math.min(r.height, vh) / 2 - vh / 2, 0, max), +el.dataset.hour];
      })
      .sort((a, b) => a[0] - b[0]);
    const cs = getComputedStyle(document.documentElement);
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--col);height:var(--gut)';
    document.body.append(probe);
    const box = probe.getBoundingClientRect();
    probe.remove();
    void cs;
    // one groove per column, so the text stands on the floor's own lines
    s.groove = [box.width, 0, -window.innerWidth / 2 + box.height, box.width];
  };

  const hourAt = (y) => {
    if (!marks.length) return 12;
    if (y <= marks[0][0]) return marks[0][1];
    for (let i = 1; i < marks.length; i++) {
      if (y < marks[i][0]) {
        const [y0, h0] = marks[i - 1];
        const [y1, h1] = marks[i];
        return h0 + ((h1 - h0) * (y - y0)) / Math.max(1, y1 - y0);
      }
    }
    return marks[marks.length - 1][1];
  };

  const rectOf = (x) => {
    const r = x.el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  };

  // the light a place wants; solved when first needed, shown when ready
  const light = async (target, { seconds, origin } = {}) => {
    const r = rectOf(target);
    if (r.w < 2 || r.h < 2) return;
    const want = target.light;
    const key = JSON.stringify(want) + (r.w / r.h).toFixed(2);
    if (key === asked) return;
    asked = key;
    const map = await library.get(want, r.w / r.h);
    if (asked === key) {
      court.show(map, { seconds: seconds ?? 1.7, origin });
      web = Math.max(web, still ? 0 : 11); // the water is stirred, then settles
      sound?.move();
    }
  };

  const go = (next) => {
    if (next === current) return;
    previous = current;
    current = next;
    moved = previous ? 0 : 1;
    light(next);
  };

  const set = (target, value, opts) => {
    target.light = value;
    if (target === current) light(target, opts);
  };

  const pick = (list, item) => {
    if (!item || list.lit === item) return;
    list.lit?.classList.remove('is-lit');
    item.classList.add('is-lit');
    list.lit = item;
    const value = JSON.parse(item.dataset.pick);
    if (list.caption) list.caption.textContent = value.caption || '';
    list.sun.el.setAttribute('aria-label', value.text ? `“${value.text}”, written in light` : value.caption || '');
    set(list.sun, value, { seconds: 1.25 });
  };
  lists.forEach((list) => {
    const pin = (e) => {
      const item = e.target.closest?.('[data-pick]');
      if (!item) return;
      list.pinned = item;
      list.pinnedAt = window.scrollY;
      pick(list, item);
    };
    list.el.addEventListener('pointerover', (e) => e.pointerType === 'mouse' && pin(e));
    list.el.addEventListener('focusin', pin);
    list.el.addEventListener('click', pin);
  });

  /* ---------- every frame ---------- */
  const frame = (dt, y) => {
    scroll = y;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    s.scroll = y;

    // whose turn is it?
    let best = override;
    if (!best) {
      let score = Infinity;
      for (const x of suns) {
        const r = x.el.getBoundingClientRect();
        if (!r.width) continue;
        const d = Math.abs(r.top + r.height / 2 - vh / 2) - (x === current ? vh * 0.07 : 0);
        if (d < score) {
          score = d;
          best = x;
        }
      }
    }
    if (best) go(best);

    // the patch itself, sliding between two places that may both be scrolling
    moved = still ? 1 : Math.min(1, moved + dt / 1.5);
    if (current) {
      const to = rectOf(current);
      let r = to;
      if (previous && moved < 1) {
        const a = rectOf(previous);
        a.y = clamp(a.y, -a.h * 0.9, vh - a.h * 0.1);
        const e = ease(moved);
        r = {};
        for (const k in to) r[k] = a[k] + (to[k] - a[k]) * e;
      }
      s.patch = r;
      // too far off screen to matter: let it dim rather than streak across the page
      const off = Math.max(0, -(r.y + r.h), r.y - vh);
      s.strength = near(s.strength, off > 4 ? 0 : 1, 6, dt);
    }

    // lists: the line you're reading is the one that's lit
    for (const list of lists) {
      const on = list.sun === current;
      if (on) {
        if (list.pinned && Math.abs(y - list.pinnedAt) > 90) list.pinned = null;
        if (!list.pinned && moved > 0.5) {
          let near = null;
          let d = Infinity;
          for (const item of list.scrolls) {
            const r = item.getBoundingClientRect();
            const k = Math.abs(r.top + r.height / 2 - vh * (vw < 821 ? 0.72 : 0.46));
            if (k < d - 1) {
              d = k;
              near = item;
            }
          }
          pick(list, near);
        }
      }
      if (vw < 821) {
        const cut = list.hold.getBoundingClientRect().bottom + 6 - list.text.getBoundingClientRect().top;
        list.text.style.clipPath = cut > 0 ? `inset(${cut}px -20px -20px)` : '';
      } else if (list.text.style.clipPath) list.text.style.clipPath = '';
    }

    // the lean
    let lean = 0;
    let lift = 0;
    yaw = 0;
    if (trick && trickSun && !override) {
      const r = trick.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      const over = smooth(0.03, 0.22, p) * (1 - smooth(0.8, 0.98, p));
      lean = over * 0.76;
      lift = over * 0.13;
      yaw = (p - 0.5) * 1.15 * over;
      const words = smooth(0.1, 0.2, p) * (1 - smooth(0.84, 0.92, p));
      trick.style.setProperty('--words', words.toFixed(3));
      const step = p < 0.38 ? 0 : p < 0.6 ? 1 : 2;
      steps.forEach((el, i) => el.classList.toggle('is-on', i === step));
      if (current === trickSun) {
        const want = p < 0.42 ? read(trickSun.el) : JSON.parse(trickSun.el.dataset.then);
        if (JSON.stringify(want) !== JSON.stringify(trickSun.light)) set(trickSun, want, { seconds: 2.6 });
      }
    }

    // the opening: from inside the light, up to where it can be read
    let focus = 1;
    let dim = 1;
    if (opening) {
      opening.t += dt * (y > 40 ? 4 : 1);
      const t = opening.t;
      focus = smooth(0.9, 3.5, t);
      lean = Math.max(lean, 1 - smooth(1.1, 4.1, t));
      dim = smooth(0, 1.3, t);
      yaw = -0.5 * (1 - smooth(0.4, 4.2, t));
      if (t > 3.6 && !opening.words) {
        opening.words = true;
        document.documentElement.classList.remove('is-opening');
      }
      if (t > 5.2) {
        const done = opening.done;
        opening = null;
        done?.();
      }
    }
    s.lean = lean;
    s.yaw = yaw;
    s.lift = lift;
    s.zoom = 1 + lean * 0.06;
    s.focus = focus;
    s.dim = dim;

    // the time, and the weather
    hour = hourAt(y);
    let wet = wantRain ? 1 : 0;
    if (!override)
      for (const el of rainy) {
        const r = el.getBoundingClientRect();
        wet = Math.max(wet, smooth(vh * 0.95, vh * 0.35, r.top) * smooth(vh * 0.1, vh * 0.75, r.bottom));
      }
    if (still) wet = 0;
    rain = near(rain, wet, 1.6, dt);
    const sky = skyAt(hour, rain);
    Object.assign(s, sky);
    s.rain = rain;
    s.night = smooth(18.9, 20, hour);
    s.wind = still ? 0.55 : 1 + rain * 0.25;
    s.leaves = 0.8 * (1 - s.lean) * (hour > 19 ? 0.7 : 1);

    const kind = current?.light;
    const calm = kind?.image ? 2 : kind?.text ? 4.4 : 3.6;
    // small pictures need calmer water
    const scale = clamp(s.patch.w / 760, 0.42, 1);
    web = near(web, calm * scale + rain * 0.5, 1.5, dt);
    s.web = web;
    s.shimmer = near(s.shimmer, (kind?.image ? 2 : 3.4) * scale, 2, dt);

    if (!still) {
      // rain, or now and then a drip from the eave
      const n = rain * 26 * dt;
      for (let i = 0; i < Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i++) {
        court.touch(Math.random() * vw, Math.random() * vh, 8 + Math.random() * 7, -(0.04 + Math.random() * 0.08));
      }
      nextDrip -= dt;
      if (nextDrip < 0) {
        nextDrip = 4 + Math.random() * 5;
        if (rain < 0.1 && !opening) {
          const p = s.patch;
          court.touch(p.x + p.w * Math.random(), p.y + p.h * Math.random(), 15, -0.34);
          sound?.drip();
        }
      }
    }
    sound?.weather(rain);
    readout(y);
  };

  let shown = '';
  const readout = (y) => {
    const p = clamp(y / max);
    const t = clock(hour);
    if (names.sun) {
      const a = Math.PI * (1 - p);
      names.sun.setAttribute('cx', (66 + Math.cos(a) * 58).toFixed(1));
      names.sun.setAttribute('cy', (42 - Math.sin(a) * 36).toFixed(1));
    }
    if (t === shown) return;
    shown = t;
    if (names.time) names.time.textContent = t;
    document.documentElement.classList.toggle('is-night', hour > 19);
    let now = null;
    for (const el of sections) if (el.getBoundingClientRect().top < window.innerHeight * 0.5) now = el;
    navs.forEach((a) => (a.getAttribute('href') === `#${now?.id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    names.dial?.setAttribute('aria-valuenow', Math.round(p * 100));
    names.dial?.setAttribute('aria-valuetext', `${t}${now ? `, ${now.dataset.section}` : ''}`);
  };

  // solve the rest while nobody is waiting, in the order they'll be met
  const prepare = async () => {
    const queue = [];
    for (const x of suns) {
      const r = rectOf(x);
      if (r.w > 2) queue.push([x.light, r.w / r.h]);
      if (x.el.dataset.then) queue.push([JSON.parse(x.el.dataset.then), r.w / r.h]);
    }
    const archive = lists[0];
    if (archive) archive.all.forEach((item) => queue.push([JSON.parse(item.dataset.pick), 1]));
    for (const [l, a] of queue) {
      await library.get(l, a);
      await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 30)));
    }
  };

  return {
    measure,
    frame,
    prepare,
    set,
    suns,
    find: (el) => suns.find((x) => x.el === el),
    relight: () => {
      asked = '';
      if (current) light(current, { seconds: 0.5 });
    },
    open: (done) => {
      opening = { t: 0, done };
    },
    first: async (target) => {
      // the first picture, before the first frame
      current = target;
      const r = rectOf(target);
      s.patch = r;
      asked = JSON.stringify(target.light) + (r.w / r.h).toFixed(2);
      court.show(await library.get(target.light, r.w / r.h), { seconds: 0 });
    },
    borrow: (el, value) => {
      override = { el, light: value };
      const was = current;
      if (was && was.el === el) {
        current = override;
        light(override);
      }
    },
    giveBack: () => {
      override = null;
    },
    rain: (on) => {
      wantRain = on;
    },
    get max() {
      return max;
    },
    get scroll() {
      return scroll;
    },
  };
}
