// data.json → markup. The page is complete, readable HTML before any light reaches it.

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// **bold**, *emphasis* and `code`; {word} is just the word
const md = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\{(.+?)\}/g, '$1');
const plain = (s) => String(s ?? '').replace(/[*`{}]/g, '');
const attr = (o) => esc(JSON.stringify(o));
const ext = (url) => (/^https?:/.test(url) ? ' target="_blank" rel="noopener"' : '');
const list = (a) => a.filter(Boolean).join(', ');

/* ---------- a place for the light to fall ---------- */
const describe = (l) => l.alt || (l.text ? `“${[].concat(l.text).join(' ')}”, written in light` : l.caption || 'A drawing made of light');
const sun = (light, cls = '', attrs = '') =>
  `<div class="sun ${cls}" data-sun data-light="${attr(light)}" ${attrs} role="img" aria-label="${esc(describe(light))}"><span class="sun__plain" aria-hidden="true">${esc([].concat(light.text || '').join(' '))}</span></div>`;
const lightOf = (l, alt) => (!l ? null : typeof l === 'string' ? { text: l } : { ...l, alt });

/* ---------- sections ---------- */
const hero = (d) => `
<section class="hero" id="top" data-section="Top" data-hour="6.3">
  <h1 class="sr">${esc(d.profile.name)}, ${esc(d.profile.role)}</h1>
  ${sun({ text: d.hero.light, alt: `${d.profile.name}, written on the floor in sunlight` }, 'hero__sun', 'id="name"')}
  <div class="hero__foot">
    <p class="hero__intro">${md(d.hero.intro)}</p>
    <div class="hero__side">
      <p class="hero__hint">${esc(d.hero.hint)}</p>
      ${d.hero.lightMalayalam ? `<button class="link" type="button" data-script aria-pressed="false"><span lang="ml">മലയാളത്തിൽ</span></button>` : ''}
    </div>
  </div>
</section>`;

const trick = (d) => `
<section class="trick" data-trick data-hour="7.2" aria-labelledby="trick-title">
  <div class="trick__stage">
    ${sun({ text: d.hero.light, alt: 'The same light seen from the side: thousands of rays falling through water and folding into letters' }, 'trick__sun', `data-then="${attr({ ...d.sections.about.light, alt: '' })}"`)}
    <div class="trick__words">
      <h2 id="trick-title" class="title">${esc(d.trick.title)}</h2>
      <div class="trick__steps">
        ${d.trick.steps.map((s) => `<p>${md(s)}</p>`).join('')}
        <p>${esc(d.trick.rays).replace('{rays}', '<span data-rays>263,169</span>')}</p>
      </div>
    </div>
  </div>
</section>`;

const about = (d) => {
  const s = d.sections.about;
  return `
<section class="about split" id="about" data-section="${esc(s.nav)}" data-hour="${s.hour}" aria-label="About">
  <div class="split__light">
    ${sun({ ...s.light, alt: `A portrait of ${d.profile.name}, drawn in sunlight` }, 'about__sun')}
    <p class="caption">${esc(s.light.caption)}</p>
  </div>
  <div class="split__text">
    <p class="about__statement">${md(d.about.statement)}</p>
    ${d.about.body.map((p) => `<p>${md(p)}</p>`).join('')}
    <dl class="figures">
      ${d.about.stats.map((x) => `<div><dt>${esc(x.label)}</dt><dd>${Number(x.value).toLocaleString('en')}${esc(x.suffix)}</dd></div>`).join('')}
    </dl>
    <dl class="now">
      ${d.about.currently.map((x) => `<div><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join('')}
    </dl>
  </div>
</section>`;
};

const head = (s, id) => `
  <header class="head">
    <h2 class="title" ${id ? `id="${id}"` : ''}>${esc(plain(s.title))}</h2>
    ${s.aside ? `<p class="head__aside">${esc(s.aside)}</p>` : ''}
  </header>`;

const chapter = (p, i, n, from, to) => `
<article class="chapter split ${i % 2 ? 'split--flip' : ''}" id="p-${esc(p.id)}" data-hour="${(from + ((to - from) * i) / Math.max(1, n - 1)).toFixed(2)}">
  <div class="split__light">
    ${sun(lightOf(p.light))}
    <p class="caption">${esc(p.light.caption)}</p>
  </div>
  <div class="split__text">
    <h3 class="chapter__title"><a href="#/work/${esc(p.id)}">${esc(p.title)}</a></h3>
    <p class="chapter__summary">${md(p.summary)}</p>
    ${p.metrics?.length ? `<dl class="figures">${p.metrics.map((m) => `<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}</dd></div>`).join('')}</dl>` : ''}
    <p class="chapter__links">
      <a class="button" href="#/work/${esc(p.id)}">Read how it works</a>
      ${(p.links || []).map((l) => `<a class="link" href="${esc(l.url)}"${ext(l.url)}>${esc(l.label)}</a>`).join('')}
    </p>
  </div>
</article>`;

const work = (d) => {
  const list = d.projects.filter((p) => p.featured);
  if (!list.length) return '';
  const s = d.sections.work;
  return `
<section class="work" id="work" data-section="${esc(s.nav)}" data-hour="${s.hour}" aria-labelledby="work-title">
  ${head(s, 'work-title')}
  ${list.map((p, i) => chapter(p, i, list.length, s.hour + 0.2, (d.sections.archive?.hour || 15.5) - 0.5)).join('')}
</section>`;
};

const archive = (d) => {
  const list = d.projects.filter((p) => !p.featured);
  if (!list.length) return '';
  const s = d.sections.archive;
  return `
<section class="archive" id="more" data-hour="${s.hour}" aria-labelledby="more-title" data-lightlist>
  ${head(s, 'more-title')}
  <div class="split split--flip split--list">
    <div class="split__light">
      ${sun(lightOf(list[0].light))}
      <p class="caption" data-caption aria-live="off">${esc(list[0].light.caption)}</p>
    </div>
    <ul class="split__text rows">
      ${list
        .map(
          (p) => `
      <li><a class="row" href="#/work/${esc(p.id)}" data-pick="${attr(lightOf(p.light))}">
        <span class="row__title">${esc(p.title)}</span>
        <span class="row__summary">${md(p.summary)}</span>
      </a></li>`,
        )
        .join('')}
    </ul>
  </div>
</section>`;
};

const services = (d) => {
  const s = d.sections.services;
  if (!d.services?.length) return '';
  return `
<section class="services" id="services" data-hour="${s.hour}" ${s.rain ? 'data-rain' : ''} aria-labelledby="services-title">
  ${head(s, 'services-title')}
  <div class="split">
    <div class="split__light">
      ${sun(lightOf(s.light))}
      <p class="caption">${esc(s.light.caption)}</p>
    </div>
    <div class="split__text">
      ${d.services
        .map(
          (x) => `
      <div class="service">
        <h3>${esc(x.title)}</h3>
        <p>${md(x.description)}</p>
        <p class="quiet">${esc(list(x.deliverables))}</p>
      </div>`,
        )
        .join('')}
    </div>
  </div>
</section>`;
};

const tool = (t) => {
  const core = /^\*(.+?)\*/.test(t);
  const name = plain(t);
  const short = name.replace(/\s*\(.*\)/, '');
  return `<button type="button" class="tool ${core ? 'tool--core' : ''}" data-pick="${attr({ text: short })}" title="${esc(name)}">${esc(short)}</button>`;
};
const skills = (d) => {
  const s = d.sections.skills;
  if (!d.skills?.length) return '';
  const first = plain(d.skills[0].items.find((t) => t.startsWith('*')) || d.skills[0].items[0]);
  return `
<section class="toolkit" id="toolkit" data-section="${esc(s.nav)}" data-hour="${s.hour}" aria-labelledby="toolkit-title" data-lightlist>
  ${head(s, 'toolkit-title')}
  <div class="split split--list">
    <div class="split__light">${sun({ text: first }, 'sun--wide')}</div>
    <div class="split__text">
      ${d.skills.map((g) => `<div class="tools"><h3>${esc(g.area)}</h3><p>${g.items.map(tool).join(' ')}</p></div>`).join('')}
      ${d.domains?.length ? `<div class="tools"><h3>Industries</h3><p class="quiet">${esc(list(d.domains))}</p></div>` : ''}
    </div>
  </div>
</section>`;
};

const experience = (d) => {
  const s = d.sections.experience;
  if (!d.experience?.length) return '';
  return `
<section class="experience" id="experience" data-section="${esc(s.nav)}" data-hour="${s.hour}" aria-labelledby="experience-title" data-lightlist>
  ${head(s, 'experience-title')}
  <div class="split split--flip split--list">
    <div class="split__light">
      ${sun(lightOf(d.experience[0].light), 'sun--wide')}
      <p class="caption" data-caption>${esc(d.experience[0].light?.caption)}</p>
    </div>
    <div class="split__text">
      ${d.experience
        .map(
          (j) => `
      <article class="job" ${j.light ? `data-pick="${attr(lightOf(j.light))}"` : ''}>
        <h3>${esc(j.role)}, ${j.url ? `<a href="${esc(j.url)}"${ext(j.url)}>${esc(j.company)}</a>` : esc(j.company)}</h3>
        <p class="quiet">${esc(j.period.replace(' — ', ' to '))}, ${esc(j.location)}</p>
        <p>${md(j.description)}</p>
        ${j.highlights?.length ? `<details><summary>What I did</summary><ul>${j.highlights.map((h) => `<li>${md(h)}</li>`).join('')}</ul></details>` : ''}
      </article>`,
        )
        .join('')}
      ${
        d.highlights?.length
          ? `<h3 class="sub">${esc(s.highlightsTitle)}</h3>
      <ul class="wins">${d.highlights.map((h) => `<li tabindex="0" data-pick="${attr({ text: h.tag, caption: h.title + '.' })}"><strong>${esc(h.title)}</strong> <span>${esc(h.detail)}</span></li>`).join('')}</ul>`
          : ''
      }
    </div>
  </div>
</section>`;
};

const education = (d) => {
  const s = d.sections.education;
  if (!d.education?.length) return '';
  const hello = d.languages?.[0]?.hello;
  return `
<section class="education" id="education" data-hour="${s.hour}" aria-labelledby="education-title" data-lightlist>
  ${head(s, 'education-title')}
  <div class="split split--list">
    <div class="split__light">${sun({ text: d.education[0].light || hello || d.education[0].degree }, 'sun--wide')}</div>
    <div class="split__text">
      ${d.education
        .map(
          (e) => `
      <article class="job" ${e.light ? `data-pick="${attr({ text: e.light })}"` : ''}>
        <h3>${esc(e.degree)}</h3>
        <p class="quiet">${esc(e.institution)}, ${esc(e.board)}, ${esc(e.period.replace(' — ', ' to '))}</p>
        <p>${esc(e.score)}${e.scoreUnit === '%' ? '%' : ` ${esc(e.scoreUnit)}`}, ${esc(e.result.replace(' · ', ', '))}. ${md(e.detail.replace(/ · /g, ', '))}</p>
      </article>`,
        )
        .join('')}
      ${
        d.languages?.length
          ? `<h3 class="sub">${esc(s.languagesTitle)}</h3>
      <ul class="wins">${d.languages.map((l) => `<li tabindex="0" ${l.hello ? `data-pick="${attr({ text: l.hello })}"` : ''}><strong>${esc(l.name)}</strong> <span>${esc(l.note)}</span></li>`).join('')}</ul>`
          : ''
      }
    </div>
  </div>
</section>`;
};

const words = (d) => {
  if (!d.testimonials?.length) return '';
  return `
<section class="words" aria-labelledby="words-title">
  ${head(d.sections.testimonials, 'words-title')}
  ${d.testimonials.map((t) => `<figure><blockquote>${md(t.quote)}</blockquote><figcaption>${esc(list([t.name, t.role]))}</figcaption></figure>`).join('')}
</section>`;
};

const play = (d) => {
  const s = d.sections.play;
  if (!d.play?.games?.length) return '';
  return `
<section class="play" id="play" data-hour="${s.hour}" aria-labelledby="play-title">
  ${head(s, 'play-title')}
  <div class="split split--flip">
    <div class="split__light">
      ${sun(lightOf(s.light))}
      <p class="caption">${esc(s.light.caption)}</p>
    </div>
    <div class="split__text">
      <ul class="games">
        ${d.play.games.map((g) => `<li><strong>${g.url ? `<a href="${esc(g.url)}"${ext(g.url)}>${esc(g.title)}</a>` : esc(g.title)}</strong> <span>${esc(g.status)}${g.note ? `. ${esc(g.note)}` : ''}</span></li>`).join('')}
      </ul>
      <h3 class="sub">${esc(s.handlesTitle)}</h3>
      <dl class="now">
        ${d.play.handles.map((h) => `<div><dt>${esc(h.platform)}</dt><dd>${h.url ? `<a href="${esc(h.url)}"${ext(h.url)}>${esc(h.handle)}</a>` : esc(h.handle)}</dd></div>`).join('')}
      </dl>
    </div>
  </div>
</section>`;
};

const contact = (d) => {
  const s = d.sections.contact;
  const c = d.contact;
  return `
<section class="contact" id="contact" data-section="${esc(s.nav)}" data-hour="${s.hour}" aria-labelledby="contact-title">
  <div class="contact__head">
    <h2 class="title" id="contact-title">${esc(c.headline)}</h2>
    <div>
      <p>${esc(c.text)}</p>
      <p class="contact__links">
        <a class="link" href="mailto:${esc(d.profile.email)}">${esc(d.profile.email)}</a>
        ${d.socials.filter((x) => !x.url.startsWith('mailto:')).map((x) => `<a class="link" href="${esc(x.url)}"${ext(x.url)}>${esc(x.label)}</a>`).join('')}
      </p>
    </div>
  </div>
  ${sun({ text: c.light }, 'contact__sun', 'id="moon"')}
  <form class="write" data-write data-email="${esc(d.profile.email)}">
    <label for="write">${esc(c.write)}</label>
    <div class="write__row">
      <input id="write" name="write" type="text" maxlength="60" autocomplete="off" spellcheck="false" placeholder="${esc(c.light)}" />
      <button class="button" type="submit">${esc(c.cta)}</button>
    </div>
  </form>
  <p class="contact__colophon quiet">${esc(d.footer.colophon)}</p>
</section>`;
};

/* ---------- a case study ---------- */
export const renderCase = (p, next, companyUrl) => `
  <header class="case__head">
    <button class="link" type="button" data-close>Close</button>
    <h2 class="case__title" id="case-title" tabindex="-1">${esc(p.title)}</h2>
    <p class="case__summary">${md(p.summary)}</p>
    <p class="chapter__links">${(p.links || []).map((l) => `<a class="button" href="${esc(l.url)}"${ext(l.url)}>${esc(l.label)}</a>`).join('')}</p>
  </header>
  ${p.metrics?.length ? `<dl class="figures">${p.metrics.map((m) => `<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}</dd></div>`).join('')}</dl>` : ''}
  <div class="case__body">${[].concat(p.description).map((x) => `<p>${md(x)}</p>`).join('')}</div>
  ${p.highlights?.length ? `<h3 class="sub">How it works</h3><ul class="case__list">${p.highlights.map((h) => `<li>${md(h)}</li>`).join('')}</ul>` : ''}
  ${
    p.gallery?.length
      ? `<div class="case__gallery">${p.gallery
          .map((g) => (typeof g === 'string' ? { src: g } : g))
          .map((g) => `<img src="${esc(g.src)}" alt="${esc(g.alt || p.title)}" loading="lazy" ${g.wide ? 'class="is-wide"' : ''} />`)
          .join('')}</div>`
      : ''
  }
  <dl class="now">
    <div><dt>For</dt><dd>${companyUrl ? `<a href="${esc(companyUrl)}"${ext(companyUrl)}>${esc(p.client)}</a>` : esc(p.client)}</dd></div>
    <div><dt>When</dt><dd>${esc(String(p.period || p.year).replace(' — ', ' to '))}</dd></div>
    <div><dt>My part</dt><dd>${esc(list([].concat(p.role || [])))}</dd></div>
    <div><dt>Built with</dt><dd>${esc(list(p.stack || []))}</dd></div>
  </dl>
  ${next ? `<p class="case__next"><a href="#/work/${esc(next.id)}">Next: ${esc(next.title)}</a></p>` : ''}`;

/* ---------- the page ---------- */
export function render(d) {
  const nav = Object.entries({ about: 'about', work: 'work', skills: 'toolkit', experience: 'experience', contact: 'contact' })
    .filter(([k]) => d.sections[k]?.nav)
    .map(([k, id]) => `<a href="#${id}">${esc(d.sections[k].nav)}</a>`)
    .join('');
  const toggles = `
    <button type="button" class="toggle" data-toggle="rain" aria-pressed="false">Rain</button>
    <button type="button" class="toggle" data-toggle="sound" aria-pressed="false">Sound</button>`;
  return `
<a class="skip" href="#main">Skip to the content</a>
<canvas id="court" aria-hidden="true"></canvas>
<header class="eave">
  <a class="eave__name" href="#top">${esc(d.profile.name)}</a>
  <nav class="eave__nav" aria-label="Sections">${nav}</nav>
  <div class="eave__tools">${toggles}</div>
  <div class="dial" data-dial role="slider" tabindex="0" aria-label="Time of day. Move the sun to move through the page." aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
    <svg viewBox="0 0 132 46" aria-hidden="true"><path class="dial__ground" d="M4 42H128"/><path class="dial__arc" d="M8 42A58 36 0 0 1 124 42"/><circle class="dial__sun" r="5.5" cx="8" cy="42"/></svg>
    <span class="dial__time" data-time>6:20 am</span>
  </div>
  <button type="button" class="eave__menu" data-menu aria-expanded="false" aria-controls="menu">Menu</button>
</header>
<div class="menu" id="menu" hidden><nav aria-label="Menu">${nav}</nav><div class="eave__tools">${toggles}</div></div>
<main id="main">
  ${hero(d)}${trick(d)}${about(d)}${work(d)}${archive(d)}${services(d)}${skills(d)}${experience(d)}${education(d)}${words(d)}${play(d)}${contact(d)}
</main>
<div class="case" id="case" role="dialog" aria-modal="true" aria-labelledby="case-title" hidden>
  <div class="case__light">${sun({ figure: 'day' }, 'case__sun').replace('data-sun ', 'data-case-sun ')}<p class="caption" data-case-caption></p></div>
  <div class="case__sheet" data-lenis-prevent></div>
</div>`;
}
