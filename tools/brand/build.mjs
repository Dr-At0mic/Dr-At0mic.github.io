// Builds the brand files from the site itself: every one of them is a photograph of the real light.
//
//   npm run brand
//
// Writes:
//   public/favicon.svg        അ, the first letter of the name, in sunlight (a small PNG in an SVG wrapper)
//   public/brand/avatar.png   1024² the same, for profile pictures
//   public/brand/face.png     1024² the portrait in sunlight
//   public/og.png             1200×630 link preview (index.html points at it)
//
// The tool starts Vite, opens the site in Chrome or Edge (found automatically, or set CHROME_PATH)
// with WebGL on, and waits for the water to settle. It needs a network connection for the font.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const data = JSON.parse(readFileSync(join(root, 'data.json'), 'utf8'));
const out = join(root, 'public/brand');
mkdirSync(out, { recursive: true });
const initial = (data.hero.lightMalayalam?.[0] || data.hero.light[0]).slice(0, 1);

const local = process.env.LOCALAPPDATA || '';
const executablePath = [
  process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  local && join(local, 'Google/Chrome/Application/chrome.exe'),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/microsoft-edge',
]
  .filter(Boolean)
  .find((p) => existsSync(p));
if (!executablePath) {
  console.error('No Chrome or Edge found. Set CHROME_PATH and run this again.');
  process.exit(1);
}

// the patch fills the frame, with a little shade round it; no text, no eave
const bare = (inset) => `
  .eave, .hero__foot { visibility: hidden !important; }
  .hero { padding: 0 !important; }
  .hero__sun { position: absolute !important; inset: ${inset} !important; margin: 0 !important; height: auto !important; max-height: none !important; }`;
const card = `
  .eave, .hero__side { visibility: hidden !important; }
  .hero { padding-top: 0 !important; }
  .hero__sun { margin: 34px 70px 0 !important; }
  .hero__foot { display: block !important; padding-block: 18px 30px !important; }
  .hero__intro { font-size: 27px !important; max-width: none !important; padding-left: 74px !important; max-width: 1060px !important; }`;

const shots = [
  { name: 'icon', w: 256, h: 256, css: bare('9%'), light: { text: initial }, scale: 2, shrink: [128, 128] },
  { name: 'avatar', file: join(out, 'avatar.png'), w: 1024, h: 1024, css: bare('12%'), light: { text: initial } },
  { name: 'face', file: join(out, 'face.png'), w: 1024, h: 1024, css: bare('7%'), light: data.sections.about.light },
  { name: 'card', file: join(root, 'public/og.png'), w: 1200, h: 630, css: card, light: { text: data.hero.light }, scale: 2, shrink: [1200, 630] },
];

const { createServer } = await import('vite');
const server = await createServer({ root, logLevel: 'error', server: { port: 0 } });
await server.listen();
const url = server.resolvedUrls.local[0];
const { default: puppeteer } = await import('puppeteer-core');
const args = ['--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-swiftshader', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])];
const browser = await puppeteer.launch({ executablePath, headless: true, args });
try {
  for (const s of shots) {
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => sessionStorage.setItem('seen', '1'));
    await page.setViewport({ width: s.w, height: s.h, deviceScaleFactor: s.scale || 1 });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.ready, { timeout: 20000 });
    await page.addStyleTag({ content: s.css });
    await page.evaluate((light) => {
      window.court.resize();
      window.director.measure();
      const sun = window.director.find(document.getElementById('name'));
      sun.light = light;
      window.director.relight();
    }, s.light);
    await new Promise((r) => setTimeout(r, 4500));
    let png = await page.screenshot();
    await page.close();
    if (s.shrink) {
      const [w, h] = s.shrink;
      const small = await browser.newPage();
      await small.setViewport({ width: w, height: h });
      await small.setContent(`<body style="margin:0"><img width="${w}" height="${h}" src="data:image/png;base64,${Buffer.from(png).toString('base64')}">`);
      png = await small.screenshot();
      await small.close();
    }
    if (s.file) writeFileSync(s.file, png);
    else {
      // the privacy pages link to favicon.svg, so the icon keeps that name
      const b64 = Buffer.from(png).toString('base64');
      writeFileSync(
        join(root, 'public/favicon.svg'),
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128"><title>${data.profile.name}</title><clipPath id="c"><rect width="128" height="128" rx="26"/></clipPath><image clip-path="url(#c)" width="128" height="128" href="data:image/png;base64,${b64}"/></svg>\n`,
      );
    }
    console.log(`✓ ${s.name}`);
  }
} finally {
  await browser.close();
  await server.close();
}
