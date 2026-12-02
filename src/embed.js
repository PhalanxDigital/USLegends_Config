/**
 * The car builder as an embed for another website (`npm run build` writes it to dist/embed/).
 *
 * On the host page:
 *
 *   <div data-us-legends-car-builder data-car="sedan" data-height="800px"></div>
 *   <script type="module" src="https://YOUR-NETLIFY-SITE/embed/car-builder.js"></script>
 *
 * Every element with `data-us-legends-car-builder` becomes a builder when the script loads.
 * Options (data attributes, or the second argument to mount()):
 *   car           which car opens first: "sedan", "coupe" or "bandolero" (default: coupe)
 *   height        the builder's height on desktop, any CSS length (default: min(800px, 90vh)).
 *                 On phones it grows to fit its content.
 *   leadEndpoint  where the request form posts (default: /api/submit on the Netlify site this
 *                 script came from)
 *
 * For pages that add the element later (single-page apps), mount it yourself:
 *
 *   const builder = window.USLegendsCarBuilder.mount(element, { car: 'bandolero' });
 *   builder.destroy(); // when removing it
 *
 * The builder renders inside a shadow root, so the host site's CSS and the builder's CSS can't
 * affect each other. Its 3D models, images and fonts load from the Netlify site.
 */
import { mount as mountSvelte, unmount } from 'svelte';
import App from './App.svelte';
import { setLeadEndpoint } from './lib/lead.js';
import baseCss from './embed.css?inline';
import allianceWoff2 from './assets/fonts/AllianceNo2-Regular.woff2?url';
import allianceWoff from './assets/fonts/AllianceNo2-Regular.woff?url';

const ATTR = 'data-us-legends-car-builder';
const mounted = new WeakMap();

/** Fonts have to be declared on the host page: browsers ignore @font-face inside a shadow root. */
function addFonts() {
  if (document.getElementById('usl-car-builder-fonts')) return;
  const head = document.head;
  const style = document.createElement('style');
  style.id = 'usl-car-builder-fonts';
  style.textContent = `@font-face {
  font-family: 'Alliance';
  src: local('Alliance No 2 Regular'), url('${new URL(allianceWoff2, import.meta.url).href}') format('woff2'),
    url('${new URL(allianceWoff, import.meta.url).href}') format('woff');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}`;
  head.appendChild(style);
  if (!document.querySelector('link[href*="fonts.googleapis.com"][href*="Exo+2"]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Exo+2:wght@400;700&display=swap';
    head.appendChild(link);
  }
}

/**
 * Turns `target` into a car builder.
 * @param {HTMLElement} target
 * @param {{ car?: string, height?: string, leadEndpoint?: string }} [options]
 * @returns {{ destroy(): void }}
 */
export function mount(target, options = {}) {
  if (!(target instanceof HTMLElement)) throw new Error('USLegendsCarBuilder.mount needs an element');
  if (mounted.has(target)) return mounted.get(target);
  const opts = {
    car: options.car ?? target.dataset.car,
    height: options.height ?? target.dataset.height,
    leadEndpoint: options.leadEndpoint ?? target.dataset.leadEndpoint,
  };
  addFonts();
  if (opts.leadEndpoint) setLeadEndpoint(opts.leadEndpoint);

  const shadow = target.shadowRoot ?? target.attachShadow({ mode: 'open' });
  shadow.innerHTML = '';
  const style = document.createElement('style');
  style.textContent = baseCss;
  const root = document.createElement('div');
  root.className = 'usl-root';
  shadow.append(style, root);
  if (opts.height) target.style.setProperty('--usl-height', opts.height);

  const app = mountSvelte(App, { target: root, props: { initialCarId: opts.car, embedded: true } });
  const handle = {
    destroy() {
      unmount(app);
      shadow.innerHTML = '';
      mounted.delete(target);
    },
  };
  mounted.set(target, handle);
  return handle;
}

/** Mounts every `[data-us-legends-car-builder]` element on the page. */
export function mountAll() {
  return [...document.querySelectorAll(`[${ATTR}]`)].map((el) => mount(el));
}

window.USLegendsCarBuilder = { mount, mountAll };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll, { once: true });
else mountAll();
