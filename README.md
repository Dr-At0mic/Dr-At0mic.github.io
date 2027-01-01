# Portfolio — Anandhu Suresh

**Nadumuttam** (നടുമുറ്റം) — named for the open courtyard in the middle of a traditional Kerala house, where the sun and the rain come in. The page is that courtyard's red-oxide floor under a thin sheet of water, and **nothing is drawn on it**. The name, the portrait and a picture for every project are sunlight: the water is bent so that each ray lands where the picture needs it. Touch the water and the picture breaks, then finds itself again.

Scrolling is a day. It opens at sunrise with the name in Malayalam, flows into English, leans the camera over to show the quarter of a million rays at work, rains at four in the afternoon and ends by moonlight, where whatever a visitor types is spelled out in light. The nav is the shadow of a tiled eave, and the sun on it can be dragged to move through the day.

It also includes a tool that turns the same content into a résumé or biodata, one that rebuilds the portrait, and one that exports the brand images.

**All website content lives in [`data.json`](data.json).** Edit that file, not the code.

## Run it

```bash
npm install
npm run dev              # local dev server; edits to data.json update the page instantly
npm run build            # production build in /dist (a plain static site)
npm run preview          # preview the production build

npm run resume              # designed résumé (photo, two columns)
npm run resume:ats          # ATS-friendly résumé (plain, single column) + .txt
npm run resume:biodata      # designed Indian-style biodata
npm run resume:biodata-ats  # ATS-friendly biodata + .txt
npm run resume:all          # all four

npm run brand               # favicon, avatar and link-preview images (see "The brand")
npm run portrait:3d         # rebuild the 3D bust from tools/portrait/source.png (see "The 3D portrait")
```

Deploy `/dist` anywhere static: Netlify, Vercel, GitHub Pages or any web host. It works from a sub-folder too.

## Branches & deployment

| Branch | Purpose |
| --- | --- |
| `dev` | Default branch. Day-to-day work happens here. |
| `prod` | What's live. **Every push to `prod` builds the site and deploys it to https://dr-at0mic.github.io/** via GitHub Actions (`.github/workflows/deploy.yml`, which lives on `prod`). |

To release:

```bash
git checkout prod
git merge dev
git push            # Actions builds with Vite and publishes to GitHub Pages (about a minute)
git checkout dev
```

You can also re-run a deploy from the repo's **Actions** tab ("Deploy to GitHub Pages" → *Run workflow*, on `prod`).

## Editing `data.json`

| Key | What it controls |
| --- | --- |
| `site` | Page title and SEO description. `accent` is the résumé's accent colour; the website's colours are the tokens at the top of `src/style.css` and the hours in `src/light/day.js` |
| `profile` | Name, role, headline, location, email, website, availability. `portrait` is the photo the résumé uses |
| `hero` | `light`: the name as the sun writes it, one entry per line. `lightMalayalam`: the same in Malayalam (leave it out to skip that step). `intro` and the `hint` beside it |
| `trick` | The words over the leaning camera. `{rays}` becomes the number of rays being aimed |
| `sections` | Every heading: `title`, `aside`, `nav` label (leave it out to keep a section out of the menu) and `hour`, the time of day there (6.2 to 24). `rain: true` makes it rain in that section |
| `about` | Statement, paragraphs, stats, "currently" list |
| `projects` | Your work, in page order. `featured: true` → a full-screen chapter; the rest → **More work**. Every project has a `light` (see below) and a case study at `#/work/<id>` |
| `services`, `skills`, `domains` | What you're brought in for, and the toolkit. Wrap a skill in `*asterisks*` to mark it as a core strength. Hovering any skill makes the light spell it |
| `experience`, `highlights`, `education` | `light` is what the sun writes while that entry is being read. An achievement's `tag` is used the same way |
| `languages` | `hello` is the greeting the light writes for that language, in its own script |
| `play`, `testimonials` | Games and quotes. Testimonials are empty right now, so the section is hidden |
| `contact`, `socials`, `footer` | The closing block. `contact.light` is what the moon writes before anyone types |
| `resume` | Résumé-only settings: `summary`, `photo`, which `projects` to include (by id, in order) and `maxProjectHighlights` |

**Any section can be removed.** Leave its list empty and it disappears.

### What the light draws

A `light` is one of:

- `"light": "words"` or `{ "text": "words" }` — lettering, in any script
- `{ "figure": "name", "caption": "…" }` — a drawing from [`src/light/figures.js`](src/light/figures.js)
- `{ "image": "images/….png" }` — a picture; it reads the red channel, which is where `portrait-3d.png` keeps its light

The figures: `india` (29 cities at their real coordinates), `phone`, `receipt`, `singularity`, `embedding`, `wheel`, `queue`, `graph`, `doors`, `megaphone`, `trace`, `posture`, `day`, `gauges`, `overlay`, `steps`, `coil`, `barcode` (a valid EAN-13 with a computed check digit), `house`, `funnel`, `car`, `book`, `ends` and `king`.

To add one, write a function in `FIGURES` that paints white on black in a 0–1 square. Bold shapes with some tone in them work best; thin parallel bands fold into each other.

### Text formatting

These work in most text fields:

- `**words**` → **bold**
- `` `code` `` → monospace
- `*words*` and `{word}` are kept from earlier themes and read as plain words here (in `skills`, `*asterisks*` mark a core strength)

### Images

Put images in `public/images/` and reference them without a leading slash, e.g. `"src": "images/work/breathe/home.webp"`.

Projects are drawn by the light, so they need no cover; screenshots go in `gallery` and appear in the case study (PhoneInput and README Templates have them). The résumé and biodata use a tight headshot crop of the photo (`tools/resume/photo.jpg`), made by `python tools/portrait/make_portrait.py photo.jpg --keep-background`. Needs `pip install pillow numpy`; then re-run `npm run resume`.

## The 3D portrait (`tools/portrait/make_portrait3d.py`)

The portrait isn't the photo itself — it's a bust rebuilt and relit from it. `npm run portrait:3d` runs two small open models locally with ONNX Runtime: **MODNet** cuts the person out (hair and all) and **Depth Anything V2 Small** recovers the shape of the face and shoulders. The script turns the depth into surface normals, relights the bust like a sculpture — a key light, a fill and a rim — and closes it with an inflated back so it has volume as it turns.

It writes `public/images/portrait-3d.png`, one image holding the whole bust: red is the lit brightness, green the front depth, blue the back depth. This theme uses the red channel: the light aims for it. Stage-by-stage previews go to `tools/portrait/out/`.

To use a new photo, replace `tools/portrait/source.png` (or pass a path) and run it again. Needs `pip install onnxruntime pillow numpy`; the models (~125 MB, both Apache-2.0) download once into `tools/portrait/models/`, which is git-ignored. A head-and-shoulders photo facing the camera works best.

## The résumé tool (`tools/resume/`)

`npm run resume` reads `data.json` and writes to `tools/resume/out/`:

| File | Use it for |
| --- | --- |
| `resume.pdf` | The designed résumé: A4, two pages, with your photo. Real selectable text |
| `resume.html` | Opening in a browser to tweak or print |
| `resume.md` | Pasting into job portals, LinkedIn or emails |
| `resume.json` | The [JSON Resume](https://jsonresume.org) standard, importable by many résumé builders and themes |

`npm run resume:biodata` builds `biodata.pdf/.html/.md`, the Indian-style biodata. It adds personal details, all education including Class 10/12, and a declaration with place, date and signature lines. It uses the natural-colour photo at `tools/resume/photo.jpg` (set via `photo` in `private.json`).

**Private details** (date of birth, parents' names, address) live in `tools/resume/private.json`. That file is **git-ignored and never bundled into the website**: anything in `data.json` is public once the site is deployed, so personal details deliberately don't go there. `private.example.json` shows every available field.

The PDF is printed by Chrome or Edge, which the tool finds automatically. If it can't, set `CHROME_PATH`, or open the `.html` file and use *Print → Save as PDF*.

### Designed vs ATS-friendly

| Version | Commands | Looks like | Use it when |
| --- | --- | --- | --- |
| **Designed** | `resume`, `resume:biodata` | Dark header card with your photo, two-column layout, timeline, project cards — in the `site.accent` colour | Emailing someone directly, interviews, printing, portfolio links |
| **ATS-friendly** | `resume:ats`, `resume:biodata-ats` | One column, Arial, standard headings (PROFESSIONAL SUMMARY, EXPERIENCE…), plain bullets — no photo, tables, icons, colour or headers/footers | Uploading to job portals (Naukri, LinkedIn, Workday, Greenhouse…) that parse your résumé automatically |

The ATS versions also write a `.txt` (`resume-ats.txt`, `biodata-ats.txt`) to paste into portal text boxes. Symbols that confuse parsers (→, ×, ², µ, ✺) are swapped for plain equivalents automatically.

Options: `--template resume|resume-ats|biodata|biodata-ats|all`, `--no-pdf`, `--public` (also copy the PDF to `public/resume.pdf`; off by default), `--out <dir>`, `--data <file>`.

## The brand (`tools/brand/`)

The mark is **അ**, the first letter of the name, in sunlight. `npm run brand` opens the real site in Chrome or Edge, waits for the water to settle and photographs it:

| File | What it is |
| --- | --- |
| `public/favicon.svg` | The mark as a small icon (the privacy pages use it too) |
| `public/brand/avatar.png` | 1024² profile picture |
| `public/brand/face.png` | 1024² the portrait in sunlight |
| `public/og.png` | 1200×630 link preview, referenced from `index.html` |

## How the light works

A pool's floor is covered in bright moving lines because the surface bends sunlight and bunches it up. Those are caustics. This runs the idea backwards: start from the picture, and find where each ray has to land.

1. **Draw.** A picture is painted in white on black, and its brightness becomes a density with the same total as the even sunlight falling on the patch. Light is only moved, never added, so the floor round a bright letter really is darker.
2. **Solve.** [`solver.worker.js`](src/light/solver.worker.js) solves one Poisson equation with a cosine transform (512², about 50 ms), and the GPU lets every ray drift along the result (Moser's construction). That gives a smooth map from "even light" to "this picture" that never tears. It's why a visitor's own words can be written as they type.
3. **Light.** [`engine.js`](src/light/engine.js) draws the sheet of light as a 513 × 513 mesh, moved by that map and by the water's slope. Brightness is how much each cell was squeezed; where the sheet folds over itself the light adds up, which is a real caustic. Red, green and blue bend by slightly different amounts.
4. **Water.** Ripples are a 2D wave equation stepped 120 times a second. The cursor, rain and drips push on it. A breeze bends light *before* it is aimed, so bright lines run through a picture without moving its edges; a touch bends it *after*, so a touch breaks the picture.
5. **Look.** One shader draws the floor, the palm shadows and the water for any camera angle, and the rays themselves are drawn as lines when the camera leans over.

One liberty: the map is exact about where light goes, but it isn't the shape of a single physical pane of glass.

[`director.js`](src/director.js) connects the page to all this. Every `[data-sun]` element is a place the patch of light can fall, and the one nearest the middle of the screen has it. Coordinates are CSS pixels throughout, so the floor's grooves sit exactly on the layout's columns and scroll with the text.

## Under the hood

- [Vite](https://vite.dev) + plain JavaScript and raw WebGL 2. The only runtime dependency is [Lenis](https://lenis.darkroom.engineering) for smooth scrolling; about 55 kB of JavaScript, gzipped
- One typeface, [Anek Malayalam](https://fonts.google.com/specimen/Anek+Malayalam), which covers both scripts
- Draws less if the machine can't keep up (four quality tiers), and starts lower on phones
- Without WebGL 2 the same drawings are painted flat on the floor; with `prefers-reduced-motion` the water is still, nothing flies and the opening is skipped
- Optional sound, synthesised with the Web Audio API; off until you turn it on
- Keyboard and screen-reader friendly: real headings and text, every picture described, case studies linkable (`#/work/<id>`) and closed with Esc or the back button

```
data.json                ← your content
public/images/           ← your images, and the portrait (npm run portrait:3d)
src/render.js            ← turns data.json into markup
src/style.css            ← all styling; colour tokens at the top
src/director.js          ← scroll → light, time of day, weather, camera
src/light/engine.js      ← the renderer; shaders.js holds its passes
src/light/solver.worker.js ← picture → where each ray lands
src/light/figures.js     ← every drawing, and the lettering
src/light/day.js         ← the colour of the light at each hour
src/ui/                  ← case studies, controls, sound, the no-WebGL painting
tools/resume/            ← résumé / biodata generator
tools/portrait/          ← the portrait builder
tools/brand/             ← icon and link-preview exporter
```
