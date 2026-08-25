import { OverlayScrollbars } from 'overlayscrollbars';
import 'overlayscrollbars/overlayscrollbars.css';

function initScrollbar() {
  if (document.body && !document.body.hasAttribute('data-overlayscrollbars')) {
    OverlayScrollbars(document.body, {
      scrollbars: {
        theme: 'os-theme-custom',
        visibility: 'auto',
        autoHide: 'scroll',
        autoHideDelay: 1300,
      },
    });
    console.log('OverlayScrollbars initialized');
  }
}

// Try both events
document.addEventListener('DOMContentLoaded', initScrollbar);
document.addEventListener('astro:page-load', initScrollbar);

// Immediate fallback
if (document.readyState !== 'loading') {
  initScrollbar();
}
