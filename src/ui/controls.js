// Everything a hand can do: touch the water, move the sun, make it rain, write in moonlight.
export function initControls({ data, director, court, scrollTo, lenis, sound, still }) {
  const $ = (q) => document.querySelector(q);
  const $$ = (q) => [...document.querySelectorAll(q)];

  /* ---------- links within the page ---------- */
  const menu = $('#menu');
  const menuButton = $('[data-menu]');
  const setMenu = (on) => {
    menu.hidden = !on;
    menuButton.setAttribute('aria-expanded', String(on));
    menuButton.textContent = on ? 'Close' : 'Menu';
    on ? lenis?.stop() : lenis?.start();
    $('main').inert = on;
  };
  menuButton.addEventListener('click', () => setMenu(menu.hidden));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      setMenu(false);
      menuButton.focus();
    }
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.hash.startsWith('#/')) return;
    const target = document.getElementById(a.hash.slice(1));
    if (!target) return;
    e.preventDefault();
    if (!menu.hidden) setMenu(false);
    scrollTo(a.hash === '#top' ? 0 : target);
    history.replaceState(null, '', a.hash === '#top' ? location.pathname : a.hash);
    if (a.classList.contains('skip')) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  });

  /* ---------- write in moonlight ---------- */
  const form = $('[data-write]');
  if (form) {
    const input = form.elements.write;
    const moon = director?.find($('#moon'));
    let timer;
    input.addEventListener('input', () => {
      if (!moon) {
        $('#moon .sun__plain').textContent = input.value.trim() || data.contact.light;
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        const text = input.value.trim() || data.contact.light;
        director.set(moon, { text }, { seconds: 0.95 });
        moon.el.setAttribute('aria-label', `“${text}”, written in moonlight`);
      }, 170);
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const body = input.value.trim();
      location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent('Hello from your courtyard')}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
    });
  }
  if (!director) {
    $$('[data-toggle="sound"], [data-script]').forEach((b) => b.remove());
    return { script() {} };
  }

  /* ---------- the name, in either script ---------- */
  const name = director.find($('#name'));
  const scriptButton = $('[data-script]');
  let malayalam = false;
  const script = (ml) => {
    malayalam = ml;
    director.set(name, { text: ml ? data.hero.lightMalayalam : data.hero.light }, { seconds: 2.4 });
    if (scriptButton) {
      scriptButton.setAttribute('aria-pressed', String(ml));
      scriptButton.innerHTML = ml ? 'In English' : '<span lang="ml">മലയാളത്തിൽ</span>';
    }
  };
  scriptButton?.addEventListener('click', () => script(!malayalam));

  /* ---------- rain and sound ---------- */
  const sync = (kind, on) => $$(`[data-toggle="${kind}"]`).forEach((b) => b.setAttribute('aria-pressed', String(on)));
  let raining = false;
  $$('[data-toggle="rain"]').forEach((b) => (still ? b.remove() : b.addEventListener('click', () => (director.rain((raining = !raining)), sync('rain', raining)))));
  $$('[data-toggle="sound"]').forEach((b) => (sound ? b.addEventListener('click', () => sync('sound', sound.toggle())) : b.remove()));

  /* ---------- a hand in the water ---------- */
  if (!still) {
    let px = null;
    let py = null;
    addEventListener(
      'pointermove',
      (e) => {
        if (px !== null) {
          const d = Math.hypot(e.clientX - px, e.clientY - py);
          if (d < 7) return;
          // a wake: small pushes along the path, harder the faster it goes
          const n = Math.min(8, Math.ceil(d / 16));
          const push = -Math.min(0.15, 0.03 + d * 0.0018);
          for (let i = 1; i <= n; i++) court.touch(px + ((e.clientX - px) * i) / n, py + ((e.clientY - py) * i) / n, 20, push);
        }
        px = e.clientX;
        py = e.clientY;
      },
      { passive: true },
    );
    document.addEventListener('pointerleave', () => (px = null));
    addEventListener(
      'pointerdown',
      (e) => {
        court.touch(e.clientX, e.clientY, 34, -1);
        sound?.touch(1);
        if (e.pointerType !== 'mouse') px = null;
      },
      { passive: true },
    );
  }

  /* ---------- the sun on the eave: drag it and the day goes with it ---------- */
  const dial = $('[data-dial]');
  if (dial) {
    const svg = dial.querySelector('svg');
    const to = (e) => {
      const r = svg.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 132;
      const a = Math.acos(Math.min(1, Math.max(-1, (x - 66) / 58)));
      const y = (1 - a / Math.PI) * director.max;
      lenis ? lenis.scrollTo(y, { lerp: 0.14, duration: undefined }) : window.scrollTo(0, y);
    };
    let held = false;
    dial.addEventListener('pointerdown', (e) => {
      held = true;
      dial.setPointerCapture(e.pointerId);
      to(e);
    });
    dial.addEventListener('pointermove', (e) => held && to(e));
    for (const t of ['pointerup', 'pointercancel']) dial.addEventListener(t, () => (held = false));
    dial.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3 }[e.key];
      if (by) scrollTo(director.scroll + by * innerHeight * 0.9, { duration: 0.8 });
      else if (e.key === 'Home') scrollTo(0);
      else if (e.key === 'End') scrollTo(director.max);
      else return;
      e.preventDefault();
    });
  }
  return { script };
}
