import { el } from './dom';
import { state, subscribe } from './store';

// ---------------------------------------------------------------------------
// Scroll persistence

const scrollKey = (slug: string) => `admin:preview-scroll:${slug}`;

// The blog wraps document.body in OverlayScrollbars, so the actual scroller
// can be its viewport element instead of the document.
function previewScroller(iframe: HTMLIFrameElement): HTMLElement | null {
  const doc = iframe.contentDocument;
  if (!doc) return null;
  const viewport = doc.querySelector('[data-overlayscrollbars-viewport]') as HTMLElement | null;
  if (viewport && viewport.scrollHeight > viewport.clientHeight + 1) return viewport;
  return doc.scrollingElement as HTMLElement | null;
}

// Remember scrollTop per slug and put it back on each (re)load. Retried
// because images keep growing the page for a while; aborted once the user
// scrolls on their own.
function trackAndRestoreScroll(iframe: HTMLIFrameElement, slug: string): void {
  const win = iframe.contentWindow;
  if (!win) return;

  let lastSetAt = 0;
  let userScrolled = false;
  win.addEventListener(
    'scroll',
    (event: Event) => {
      const target = event.target as HTMLElement | Document;
      const scroller = 'scrollingElement' in target ? (target.scrollingElement as HTMLElement | null) : target;
      if (!scroller) return;
      if (Date.now() - lastSetAt > 150) userScrolled = true;
      sessionStorage.setItem(scrollKey(slug), String(scroller.scrollTop));
    },
    { capture: true, passive: true },
  );

  const saved = Number(sessionStorage.getItem(scrollKey(slug)) ?? 0);
  if (saved <= 0) return;
  let attempts = 0;
  const tryRestore = () => {
    if (userScrolled) return;
    const scroller = previewScroller(iframe);
    if (scroller) {
      lastSetAt = Date.now();
      scroller.scrollTo({ top: saved, behavior: 'instant' as ScrollBehavior });
      if (Math.abs(scroller.scrollTop - saved) < 2) return;
    }
    if (++attempts < 8) setTimeout(tryRestore, 250);
  };
  tryRestore();
}

// ---------------------------------------------------------------------------
// Double-buffered preview

// Runs inside the iframe (same origin). Stops the iframe's Vite client from
// full-reloading it when content changes — it tells the admin instead, which
// swaps in a freshly loaded buffer without any visible flicker.
const VETO_SNIPPET = `
import('/@vite/client')
  .then(({ createHotContext }) => {
    const hot = createHotContext('/__admin_preview__');
    hot.on('vite:beforeFullReload', () => {
      parent.postMessage({ type: 'admin-preview-stale' }, location.origin);
      throw '(preview) full reload handled by the admin swap';
    });
  })
  .catch(() => {});
`;

let container: HTMLElement | null = null;
let frontFrame: HTMLIFrameElement | null = null;
let loadingBack = false;
let staleQueued = false;

function armFrame(iframe: HTMLIFrameElement, slug: string): void {
  try {
    (iframe.contentWindow as (Window & { eval(code: string): unknown }) | null)?.eval(VETO_SNIPPET);
  } catch {
    // Without the veto the frame falls back to self-reloading — flickery but functional.
  }
  trackAndRestoreScroll(iframe, slug);
}

function makeFrame(slug: string): HTMLIFrameElement {
  return el('iframe', { class: 'preview-frame', src: `/blog/${slug}?dev=true` });
}

// Load the current post in a hidden iframe; once it's ready (scroll already
// restored while invisible), swap it in and drop the old one.
export function swapPreview(): void {
  const slug = state.slug;
  if (!container || !frontFrame || !slug) return;
  if (loadingBack) {
    staleQueued = true;
    return;
  }
  loadingBack = true;
  const back = makeFrame(slug);
  back.classList.add('preview-frame--back');

  let done = false;
  const reveal = () => {
    if (done) return;
    done = true;
    frontFrame?.remove();
    back.classList.remove('preview-frame--back');
    back.id = 'preview-frame';
    frontFrame = back;
    loadingBack = false;
    if (staleQueued) {
      staleQueued = false;
      swapPreview();
    }
  };

  back.addEventListener('load', () => {
    armFrame(back, slug);
    // One frame later the scroll restore has been applied — reveal.
    requestAnimationFrame(() => requestAnimationFrame(reveal));
  });
  // Safety net: never leave the preview stuck on a hung load.
  setTimeout(reveal, 15_000);
  container.append(back);
}

export function mountPreview(root: HTMLElement): void {
  container = root;
  let currentSlug: string | null = null;

  window.addEventListener('message', (event: MessageEvent) => {
    if (event.origin !== location.origin) return;
    if ((event.data as { type?: string })?.type === 'admin-preview-stale') swapPreview();
  });

  const render = () => {
    if (state.slug === currentSlug) return;
    currentSlug = state.slug;
    loadingBack = false;
    staleQueued = false;
    if (!currentSlug) {
      frontFrame = null;
      root.replaceChildren(el('div', { class: 'preview-empty' }, 'Preview appears here once a post is loaded.'));
      return;
    }
    const slug = currentSlug;
    const iframe = makeFrame(slug);
    iframe.id = 'preview-frame';
    iframe.addEventListener('load', () => armFrame(iframe, slug));
    frontFrame = iframe;
    root.replaceChildren(iframe);
  };
  subscribe(render);
  render();
}
