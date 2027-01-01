import './style.css';
import Lenis from 'lenis';
import data from '../data.json';
import { render } from './render.js';
import { createCourt } from './light/engine.js';
import { createLibrary } from './light/library.js';
import { palmShadow } from './light/leaves.js';
import { createDirector } from './director.js';
import { createSound } from './ui/sound.js';
import { paintAll } from './ui/paint.js';
import { initCase } from './ui/case.js';
import { initControls } from './ui/controls.js';

document.title = data.site.title;
document.querySelector('meta[name="description"]').content = data.site.description;
document.getElementById('app').innerHTML = render(data);

const root = document.documentElement;
// private windows can refuse storage; the opening just plays again
const visited = {
  get: () => {
    try {
      return !!sessionStorage.getItem('seen');
    } catch {
      return false;
    }
  },
  set: () => {
    try {
      sessionStorage.setItem('seen', '1');
    } catch {}
  },
};
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
const modest = touch || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

if ('scrollRestoration' in history) history.scrollRestoration = 'auto';

const lenis = still ? null : new Lenis({ lerp: 0.11, autoRaf: false, anchors: false });
const scrollTo = (target, opts = {}) => (lenis ? lenis.scrollTo(target, { duration: 1.6, ...opts }) : typeof target === 'number' ? window.scrollTo(0, target) : target.scrollIntoView());

let court = null;
try {
  court = createCourt(document.getElementById('court'), { still, tier: modest ? 2 : 0, cells: modest ? 256 : 512 });
} catch (e) {
  console.error(e);
}

if (!court) {
  // no WebGL 2: the page still reads, painted rather than lit
  root.classList.add('no-light');
  paintAll();
  const raf = (t) => (lenis?.raf(t), requestAnimationFrame(raf));
  requestAnimationFrame(raf);
  initControls({ data, scrollTo, lenis });
  initCase({ data, lenis });
} else {
  const sound = createSound();
  const library = createLibrary(court);
  const director = createDirector({ court, library, still, sound });
  court.setLeaf(palmShadow());
  const controls = initControls({ data, director, court, scrollTo, lenis, sound, still });
  const openCase = initCase({ data, director, lenis });

  // if the graphics card drops us, carry on as the painted page
  document.getElementById('court').addEventListener('webglcontextlost', () => {
    root.classList.add('no-light');
    root.classList.remove('is-opening');
    paintAll();
  });

  const rays = document.querySelector('[data-rays]');
  const count = () => rays && (rays.textContent = court.rays.toLocaleString('en'));

  let last = 0;
  let slow = 0;
  let seen = 0;
  const loop = (t) => {
    requestAnimationFrame(loop);
    lenis?.raf(t);
    const dt = last ? (t - last) / 1000 : 1 / 60;
    last = t;
    director.frame(Math.min(dt, 0.1), window.scrollY);
    court.frame(dt);
    // if this machine can't keep up, draw less rather than slower
    if (dt < 0.2 && ++seen > 40) {
      slow += dt;
      if (seen === 110) {
        if (slow / 70 > 1 / 42 && court.tier < court.tiers - 1) {
          court.setTier(court.tier + 1);
          count();
        }
        seen = slow = 0;
      }
    }
  };

  const atTop = window.scrollY < 40 && !location.hash;
  // a first visit opens on the name in Malayalam, seen from inside the light
  const film = atTop && !still && !visited.get();
  root.classList.toggle('is-opening', film);

  const start = async () => {
    director.measure();
    const name = director.find(document.getElementById('name'));
    if (film) {
      name.light = { text: data.hero.lightMalayalam || data.hero.light };
      await director.first(name);
      director.open(() => controls.script(false));
      visited.set();
    } else if (atTop) await director.first(name);
    count();
    requestAnimationFrame(loop);
    openCase();
    window.ready = true;
    director.prepare();
  };
  start();

  let timer = 0;
  const resized = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      court.resize();
      director.measure();
      director.relight();
    }, 120);
  };
  // phones resize as their toolbar slides away; only a real change matters
  let w = innerWidth;
  let h = innerHeight;
  addEventListener('resize', () => {
    if (touch && innerWidth === w && Math.abs(innerHeight - h) < 130) return;
    w = innerWidth;
    h = innerHeight;
    resized();
  });
  new ResizeObserver(() => director.measure()).observe(document.getElementById('main'));
  document.fonts.ready.then(() => director.measure());

  if (import.meta.env.DEV) Object.assign(window, { court, director, lenis });
}
