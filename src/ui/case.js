import { renderCase } from '../render.js';
import { paint } from './paint.js';

// Case studies slide in beside the light and live at #/work/<id>, so they can be linked and the
// back button closes them. While one is open the light draws that project.
export function initCase({ data, director, lenis }) {
  const el = document.getElementById('case');
  const sheet = el.querySelector('.case__sheet');
  const sun = el.querySelector('[data-case-sun]');
  const caption = el.querySelector('[data-case-caption]');
  const { projects } = data;
  const behind = () => document.querySelectorAll('main, .eave, .menu');
  const company = (p) => data.experience.find((e) => e.url && [p.client, p.context].some((t) => String(t || '').startsWith(e.company)))?.url || '';
  let open = false;
  let cameFrom = null;

  const show = (id) => {
    const i = projects.findIndex((p) => String(p.id) === id);
    if (i < 0) return hide();
    const p = projects[i];
    sheet.innerHTML = renderCase(p, projects.length > 1 ? projects[(i + 1) % projects.length] : null, company(p));
    sheet.scrollTop = 0;
    caption.textContent = p.light?.caption || '';
    sun.setAttribute('aria-label', p.light?.caption || '');
    if (!open) {
      open = true;
      cameFrom = document.activeElement;
      el.hidden = false;
      document.documentElement.classList.add('has-case');
      behind().forEach((n) => (n.inert = true));
      lenis?.stop();
    }
    director ? director.borrow(sun, p.light || { text: p.title }) : p.light && paint(sun, p.light);
    sheet.querySelector('.case__title').focus({ preventScroll: true });
  };

  const hide = () => {
    if (!open) return;
    open = false;
    director?.giveBack();
    el.hidden = true;
    document.documentElement.classList.remove('has-case');
    behind().forEach((n) => (n.inert = false));
    lenis?.start();
    cameFrom?.focus?.({ preventScroll: true });
  };

  const route = () => {
    const m = location.hash.match(/^#\/work\/(.+)$/);
    m ? show(decodeURIComponent(m[1])) : hide();
  };
  const dismiss = () => {
    if (history.state?.case) history.back();
    else {
      history.replaceState(null, '', location.pathname + location.search);
      route();
    }
  };

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#/work/"]');
    if (link) {
      e.preventDefault();
      // hopping to the next project replaces the entry, so "back" still closes the sheet
      history[open ? 'replaceState' : 'pushState']({ case: true }, '', link.getAttribute('href'));
      route();
    } else if (open && e.target.closest('[data-close]')) dismiss();
  });
  addEventListener('keydown', (e) => e.key === 'Escape' && open && dismiss());
  addEventListener('popstate', route);
  addEventListener('hashchange', route);
  return route;
}
