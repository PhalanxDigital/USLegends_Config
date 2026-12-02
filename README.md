# US Legends 3D Car Builder (Three.js)

A rebuild of the [Sketchfab-based configurator](https://github.com/tattooprojects/US-Legends-Configurator) with the same interface and interactions, running on [Three.js](https://threejs.org) instead of Sketchfab. There is no Sketchfab account, iframe or watermark dependency. Everything is served from this site.

> **Status:** all three cars use the artist's real models. The Legends Sedan and Legends Coupe are built from the Cinema 4D scene, and the Bandolero from the artist's own glTF export. See [Rebuilding the models](#rebuilding-the-models-from-cinema-4d).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Local development server, including the lead form (dry run) |
| `npm run build` | Production build into `dist/` (what Netlify serves): the site, plus the embeddable version in `dist/embed/` ([details](#embedding-on-another-website)) |
| `npm run build:embed` | Only the embeddable version, into `dist/embed/` |
| `npm run preview` | Serve the production build locally |
| `npm run build:demo` | Site and embed in `dist-demo/` for a Netlify drag-and-drop deploy. Drag-and-drop deploys can't run the lead function, so the form confirms without sending |
| `npm run build:preview` | Static copy in `dist-preview/` for sharing a preview without a server, shaped for strict hosts such as a claude.ai preview page (lead form does not send) |
| `npm run models:c4d -- export.gltf tex/` | Build `sedan.glb` and `coupe.glb` from the Cinema 4D export ([details](#rebuilding-the-models-from-cinema-4d)) |
| `npm run models:bandolero -- Bandolero.gltf` | Build `bandolero.glb` from the artist's Bandolero export ([details](#the-bandolero)) |
| `npm run models:inspect -- file.glb` | List a model's part and material names |
| `npm run models:optimize -- in.glb out.glb` | Compress any other raw model export for the web |

## How it's organized

```
src/lib/config/cars.js        ← the one file to edit: cars, options, labels, colors, camera
src/lib/viewer/CarViewer.js   ← the 3D viewer (replaces Sketchfab)
src/lib/components/           ← interface: option panel, hotspots, carousel, color picker, form
src/lib/lead.js               ← builds and sends the lead
src/main.js, src/app.css      ← the standalone site's entry and page styles
src/embed.js, src/embed.css   ← the embeddable version's entry and styles
embed/demo.html               ← example host page, published at /embed/demo.html
netlify/functions/submit.mjs  ← forwards leads to uslegendcars.com
public/_headers               ← Netlify response headers (caching, cross-site access for the embed)
src/assets/models/            ← one .glb per car
src/assets/thumbs/            ← option thumbnails
scripts/                      ← model tools (Cinema 4D build, Bandolero build, inspect, optimize)
scripts/cinema4d/             ← export script to run inside Cinema 4D
scripts/c4d-materials.mjs     ← web materials for all three cars
```

### How the 3D works (same idea as the Sketchfab build)

Each car is **one model file containing every option**, stacked in the same space. Choosing an option hides the other parts in that group and shows the one picked. Color recolors the paint materials. The difference from the Sketchfab build is that parts and materials are found **by name**, not by numeric ID or list position. A re-exported model can't silently break the mapping, and the browser console warns about any name in the config that the model doesn't contain.

## Rebuilding the models from Cinema 4D

The sedan and coupe come from one Cinema 4D scene, **Legend Cars.c4d**. It holds both cars together: shared front ends, wheels, tires and exhausts, plus each car's own bodies and chassis. The artist rendered it with Octane, so its materials don't export. The pipeline keeps their names and swaps in web materials.

1. **Export from Cinema 4D** (2023 or newer; the free trial works). Open *Extensions › Script Manager*, load `scripts/cinema4d/export_legend_cars.py`, run it, and pick `Legend Cars.c4d`. The script never changes the .c4d file. It writes a `web-export` folder next to it containing `legend-cars-named.gltf`, a preview image of every material, and `materials.txt`.
2. **Build the web models:**
   ```bash
   npm run models:c4d -- "path/to/web-export/legend-cars-named.gltf" "path/to/tex"
   ```
   `tex` is the texture folder that ships with the .c4d file; the tire sidewall lettering comes from it. This writes `src/assets/models/sedan.glb` and `coupe.glb`. For each car it:
   - keeps only that car's parts
   - applies the web materials
   - merges small pieces
   - simplifies the geometry from about 4.2 million to about 1.25 million triangles (about 10 MB per car), keeping tires, wheels and paint at nearly full detail
   - recalculates smooth normals on the paint, so reflections stay clean
   - turns the car to face +X on the ground
3. **If the scene changes**, check these:
   - New or renamed materials: map their numbers in `scripts/c4d-materials.mjs`. The previews and `materials.txt` show what each number is.
   - New options: add them to `src/lib/config/cars.js`. Their `node` is the Cinema 4D object name; `npm run models:inspect -- src/assets/models/sedan.glb` lists the names.
   - Too much or too little detail: adjust `simplifyError` in `scripts/build-c4d-models.mjs`.

### The Bandolero

The Bandolero isn't in the Cinema 4D scene. The artist exported it separately as **Bandolero.gltf** (in the `Bandolero` folder of the model files), with ordinary materials instead of Octane, so no Cinema 4D step is needed. (`BandoleroBody.gltf` and `BandoleroWheels.gltf` in the same folder are older partial exports and aren't used.)

```bash
npm run models:bandolero -- "path/to/Bandolero/Bandolero.gltf"
```

This writes `src/assets/models/bandolero.glb` (about 1.7 MB). It:
- groups the car into five named parts: BODY, CHASSIS, WHEELS, WINDSHIELD, BODY FASTENERS
- swaps the file's materials for web materials (`BANDOLERO_TO_WEB` in `scripts/c4d-materials.mjs`); the Hoosier sidewall keeps the file's own textures
- simplifies about 985,000 triangles to about 200,000, keeping tires and paint at nearly full detail
- recalculates smooth normals on the paint
- scales it to the Legends cars' units and turns it to face +X on the ground

The Bandolero has no part options, only body color, so it has no hotspots.

### Any other model

Anything else exported straight to glTF can go through `npm run models:optimize`. If a model loads facing the wrong way, set `modelRotationDeg: [x, y, z]` on that car in the config; the app expects the front toward +X with Y up.

Open the site with `?debug` (for example `http://localhost:5173/?debug`) to print every part and material name in the browser console.

## Leads

The form posts to `/api/submit`, a Netlify Function that forwards to US Legends. The payload keeps the Sketchfab build's shape, plus a new `car` field. The old payload never said which car the build was for.

```json
{
  "car": "Legends Sedan",
  "color": "blue",
  "parts": { "body": "37 Ford", "frontEnd": "37 Ford", "wheel": "Basset", "tire": "Asphalt", "exhaust": "Long Exhaust" },
  "customerData": { "firstName": "…", "lastName": "…", "address": "…", "address2": "", "city": "…", "state": "…", "zip": "…", "phone": "…", "email": "…" }
}
```

It goes to the same place, the same way, as the Sketchfab build: the site's own `/api/submit` posts the lead server-side to `https://www.uslegendcars.com/car-builder.cfc?method=process` with the same `Origin` header (`https://usl-car-builder.netlify.app`). Neither build emails anyone itself; US Legends' system receives the lead and decides who gets it.

Where submissions go depends on the deploy:

- **Production site:** forwarded to US Legends. Nothing needs to be set up.
- **Deploy previews, branch deploys and local dev:** nothing is forwarded (dry run), so testing never sends fake leads to US Legends. The form still shows the thank-you message.
- **Drag-and-drop deploys (`npm run build:demo`):** can't run the function, so nothing is sent. Use these for showing the site only.

Optional environment variables (*Site configuration › Environment variables*):

| Variable | Value |
|---|---|
| `LEAD_ENDPOINT_URL` | Overrides where leads go. Setting it on a preview sends that preview's leads for real, for an end-to-end test. |
| `LEAD_ORIGIN` | The `Origin` header to send. Defaults to `https://usl-car-builder.netlify.app`, which the old build sent. |
| `LEAD_ALLOWED_ORIGINS` | Websites allowed to send leads from an embedded builder, comma-separated, e.g. `https://www.uslegendcars.com,https://uslegendcars.com`. Unset means any website. |

## Embedding on another website

The same build also produces a version of the builder that another website can place on one of its pages with JavaScript: `dist/embed/car-builder.js`, published at `https://YOUR-NETLIFY-SITE/embed/car-builder.js`. It uses the same cars, options, models and lead handling as the standalone site, so there is nothing separate to maintain.

### For the website's developer

Add a placeholder where the builder should appear, and the script once per page:

```html
<div data-us-legends-car-builder data-car="coupe" data-height="800px"></div>
<script type="module" src="https://YOUR-NETLIFY-SITE/embed/car-builder.js"></script>
```

| Attribute | What it does |
|---|---|
| `data-us-legends-car-builder` | Marks the element; it becomes a builder when the script loads. |
| `data-car` | Which car opens first: `coupe` (default), `sedan` or `bandolero`. |
| `data-height` | Height on desktop, any CSS length. Default `min(800px, 90vh)`. On phones it grows to fit its content. |
| `data-lead-endpoint` | Where the request form posts. Default: `/api/submit` on the Netlify site the script came from. Rarely needed. |

Don't set a `height` on the element in the site's own CSS; use `data-height`, so phones still get the automatic height. Width is up to the site: the builder fills the width it's given and switches to its phone layout below 480px wide, even on a desktop screen (for example in a narrow column).

For pages that add the element later (single-page apps), mount it in code instead:

```js
const builder = window.USLegendsCarBuilder.mount(element, { car: 'sedan', height: '700px' });
// later, when removing it from the page:
builder.destroy();
```

`window.USLegendsCarBuilder.mountAll()` mounts any new `[data-us-legends-car-builder]` elements.

A working example page is published with the site at `/embed/demo.html` (source: `embed/demo.html`). Its styles deliberately clash with the builder's, to show that neither affects the other.

### How it stays separate from the host site

- **Styles:** the builder renders inside a shadow root, so the site's CSS can't restyle it and its CSS can't restyle the site. It also resets inherited text settings (font size, line height, alignment) at its edge. The two web fonts (Exo 2 and Alliance) are the only things it adds to the page itself, because browsers don't load fonts declared inside a shadow root.
- **Files:** its script, models, images and fonts load from the Netlify site, found from the script's own address. `public/_headers` gives `/embed/*` the cross-site permission browsers require for that.
- **Leads:** the form posts to the Netlify site's `/api/submit`, which answers the browser's cross-site permission check (CORS) and forwards the lead to US Legends exactly as the standalone site does. Set `LEAD_ALLOWED_ORIGINS` to limit which websites can do this.
- **Layout:** sizes and breakpoints follow the builder's own box (container queries), not the browser window.

### Things to check on the host site

- **Browsers:** current Chrome, Edge, Safari (16 or later) and Firefox. The script is a JavaScript module (`type="module"`).
- **Content Security Policy:** if the site sends one, it must allow the Netlify site in `script-src`, `connect-src` (models and leads), `img-src` (option pictures) and `font-src`; `https://fonts.googleapis.com` in `style-src` and `https://fonts.gstatic.com` in `font-src`; `blob:` and `data:` in `img-src` and `connect-src` (model textures); and `'unsafe-inline'` in `style-src` (the builder's styles are added as style elements). Without `'wasm-unsafe-eval'` in `script-src` the models still load, a little more slowly.
- **The request form and thank-you message** open as overlays covering the browser window. If an element around the builder uses a CSS `transform` or `filter`, or the site's sticky header sits above everything, the overlay can be clipped or covered; test the form on the real page.
- **Caching:** `car-builder.js` keeps the same name so the embed code never changes. Netlify revalidates it on each visit, so updates show up right away; the files it loads are fingerprinted and cached long-term.

The iframe alternative needs no script: `<iframe src="https://YOUR-NETLIFY-SITE/" style="width:100%;height:800px;border:0" title="3D Car Builder"></iframe>`. It's simpler and fully sealed off, but can't size itself to its content on phones.

## Deploy (Netlify)

`netlify.toml` is included: the build command is `npm run build`, the publish folder is `dist`, and functions live in `netlify/functions`. Response headers are in `public/_headers`. To deploy with working leads, connect the repo in Netlify (*Add new site › Import an existing project*); no settings are needed. The embeddable version deploys with it, at `/embed/car-builder.js`.

## Changes from the Sketchfab build

- Sketchfab removed; models are served from this site and parts are found by name.
- Fixed: the first front-end option was labeled "37 Chevy" but showed the 34 Chevy front end.
- Fixed: the selected-option highlight followed button position instead of the actual choice.
- Fixed: the form no longer lets the browser reload the page mid-send. It also shows a sending state and validates on the server.
- Added: a "Request a build" path for the Bandolero.
- Added: body color on phones, as the last carousel step. The old build hid it.
- Added: each car keeps its choices when you switch tabs, and hotspot labels appear on hover.
- Added: an embeddable version for placing the builder on another website ([details](#embedding-on-another-website)).
- Added: the camera can tilt from just above the ground up to a straight-down overhead view (never under the car). It pulls back automatically as it rises so the whole car stays in view. The old build locked the tilt near eye level. Limits: `minElevationDeg` and `maxElevationDeg` in the config.
- All cars, options, labels and colors now live in one config file.

## Open items

- [ ] Review the web materials against the original renders. The Legends materials were matched by eye from the Octane material previews, and the Bandolero's were adjusted from the file's own; a few small parts may need a different finish (`scripts/c4d-materials.mjs`).
- [ ] Look-development against the current Sketchfab rendering (lighting, reflections, paint finish).
- [ ] Confirm with US Legends that their endpoint accepts the new `car` field, the corrected "34 Chevy" label and Bandolero leads (empty `parts`). Send one real test lead after the first production deploy.
- [ ] Around 800 px wide (tablet portrait), the color picker overlaps the "Request a build" button.
- [ ] Optional label check: "Basset" vs the brand name "Bassett" (it's sent with leads).
- [ ] Optional: attach a rendered image of the build to each lead (`viewer.snapshot()` is ready).
