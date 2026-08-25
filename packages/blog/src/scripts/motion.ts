import { animate, inView } from 'motion';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function initFadeIn() {
  const elements = document.querySelectorAll<HTMLElement>('[data-motion="fade"]');
  if (prefersReducedMotion()) {
    elements.forEach((el) => {
      el.style.opacity = '1';
      el.style.transform = 'none';
      el.style.filter = 'none';
    });
    return;
  }

  elements.forEach((el) => {
    const y = parseFloat(el.dataset.motionY || '16');
    const delay = parseFloat(el.dataset.motionDelay || '0');
    const duration = parseFloat(el.dataset.motionDuration || '0.6');
    const blur = el.dataset.motionBlur === 'true';

    // initial state
    el.style.opacity = '0';
    el.style.transform = `translateY(${y}px)`;
    if (blur) {
      el.style.filter = 'blur(4px)';
    }

    inView(el, () => {
      animate(
        el,
        { opacity: 1, transform: 'translateY(0px)', ...(blur ? { filter: 'blur(0px)' } : {}) },
        { duration, delay, ease: [0.22, 1, 0.36, 1] }
      );
    }, { margin: '-10% 0px' });
  });
}

export default function initMotion() {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFadeIn);
  } else {
    initFadeIn();
  }
}

// Auto-initialize when loaded as a module script
try {
  // Guard for SSR
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    initMotion();
  }
} catch {
  // no-op
}


