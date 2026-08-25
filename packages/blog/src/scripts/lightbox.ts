type LightboxElements = {
  overlay: HTMLDivElement;
  image: HTMLImageElement;
  caption: HTMLParagraphElement;
  close: HTMLButtonElement;
  prev: HTMLButtonElement;
  next: HTMLButtonElement;
};

let elements: LightboxElements | null = null;
let isBound = false;
let allImages: HTMLImageElement[] = [];
let currentIndex: number = -1;

function ensureElements(): LightboxElements {
  if (elements) {
    // ViewTransitions replaces the body on navigation; re-attach the overlay
    // if the swap removed it (its listeners travel with the element).
    if (!elements.overlay.isConnected) {
      document.body.appendChild(elements.overlay);
    }
    return elements;
  }

  const overlay = document.createElement('div');
  overlay.className = 'lightbox';

  const inner = document.createElement('div');
  inner.className = 'lightbox__inner';

  const image = document.createElement('img');
  image.className = 'lightbox__image';
  image.alt = '';

  const caption = document.createElement('p');
  caption.className = 'lightbox__caption';
  caption.textContent = '';

  const close = document.createElement('button');
  close.className = 'lightbox__close';
  close.type = 'button';
  close.setAttribute('aria-label', 'Close image viewer');
  close.innerHTML = '✕';

  const prev = document.createElement('button');
  prev.className = 'lightbox__prev';
  prev.type = 'button';
  prev.setAttribute('aria-label', 'Previous image');
  prev.innerHTML = '←';

  const next = document.createElement('button');
  next.className = 'lightbox__next';
  next.type = 'button';
  next.setAttribute('aria-label', 'Next image');
  next.innerHTML = '→';

  inner.append(image, caption);
  overlay.append(inner, close, prev, next);
  document.body.appendChild(overlay);

  elements = { overlay, image, caption, close, prev, next };
  return elements;
}

function openLightbox(target: HTMLImageElement) {
  const { overlay, image, caption, prev, next } = ensureElements();
  
  // Find the index of the clicked image
  currentIndex = allImages.indexOf(target);
  if (currentIndex === -1) {
    currentIndex = 0;
  }
  
  updateLightboxImage();
  overlay.classList.add('lightbox--active');
  document.body.classList.add('lightbox-open');
  overlay.focus();
}

function updateLightboxImage() {
  if (!elements || currentIndex < 0 || currentIndex >= allImages.length) {
    return;
  }
  
  const { image, caption, prev, next } = elements;
  const target = allImages[currentIndex];
  const source = target.currentSrc || target.src;
  
  image.src = source;
  image.alt = target.alt;
  caption.textContent = target.getAttribute('data-caption') || '';
  
  // Update button visibility
  prev.style.display = allImages.length > 1 ? 'grid' : 'none';
  next.style.display = allImages.length > 1 ? 'grid' : 'none';
  
  // Disable buttons at boundaries
  prev.disabled = currentIndex === 0;
  next.disabled = currentIndex === allImages.length - 1;
}

function showNextImage() {
  if (currentIndex < allImages.length - 1) {
    currentIndex++;
    updateLightboxImage();
  }
}

function showPrevImage() {
  if (currentIndex > 0) {
    currentIndex--;
    updateLightboxImage();
  }
}

function closeLightbox() {
  if (!elements) return;
  elements.overlay.classList.remove('lightbox--active');
  document.body.classList.remove('lightbox-open');
}

function handleKeyDown(event: KeyboardEvent) {
  if (!elements || !elements.overlay.classList.contains('lightbox--active')) {
    return;
  }
  
  if (event.key === 'Escape') {
    closeLightbox();
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    showPrevImage();
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    showNextImage();
  }
}

export default function initLightbox() {
  if (typeof window === 'undefined') {
    return;
  }

  // Re-collect on every call: ViewTransitions swaps in fresh img elements
  // that still need binding, and stale references must not linger.
  allImages = Array.from(document.querySelectorAll<HTMLImageElement>('[data-lightbox]'));
  if (!allImages.length) {
    return;
  }

  const { overlay, close, prev, next } = ensureElements();
  overlay.setAttribute('tabindex', '-1');

  const onImageActivate = (event: MouseEvent | KeyboardEvent) => {
    const target = event.currentTarget as HTMLImageElement;
    if (event instanceof KeyboardEvent) {
      const keys = ['Enter', ' '];
      if (!keys.includes(event.key)) {
        return;
      }
      event.preventDefault();
    }
    openLightbox(target);
  };

  allImages.forEach((image) => {
    if (image.dataset.lightboxBound === 'true') {
      return;
    }
    image.dataset.lightboxBound = 'true';
    if (!image.hasAttribute('tabindex')) {
      image.setAttribute('tabindex', '0');
    }
    image.setAttribute('role', 'button');
    image.setAttribute('aria-label', image.alt ? `Open enlarged view of ${image.alt}` : 'Open enlarged view');
    image.addEventListener('click', onImageActivate);
    image.addEventListener('keydown', onImageActivate);
  });

  if (isBound) {
    return;
  }

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) {
      closeLightbox();
    }
  });

  close.addEventListener('click', closeLightbox);
  prev.addEventListener('click', (event) => {
    event.stopPropagation();
    showPrevImage();
  });
  next.addEventListener('click', (event) => {
    event.stopPropagation();
    showNextImage();
  });
  document.addEventListener('keydown', handleKeyDown);

  isBound = true;
}
