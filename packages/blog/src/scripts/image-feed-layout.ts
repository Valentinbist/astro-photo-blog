import { buildRowColumns } from '../utils/gallery-layout';

const ULTRA_WIDE_THRESHOLD = 2.5; // aspect ratio at/above which an image gets a row to itself
const MAX_IMAGES_PER_ROW = 4;
const TARGET_ROW_ASPECT_SUM = 4;
const PORTRAIT_THRESHOLD = 1.2; // below this, a lone image stretched across a full row looks broken

type FeedItem = {
  element: HTMLElement;
  aspect: number;
};

// Aspect ratios come from the width/height attributes rendered at build time,
// so layout never has to wait for image bytes. naturalWidth is only a fallback.
function getAspectRatio(img: HTMLImageElement): number {
  const width = Number.parseFloat(img.getAttribute('width') ?? '');
  const height = Number.parseFloat(img.getAttribute('height') ?? '');
  if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
    return width / height;
  }

  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
    return img.naturalWidth / img.naturalHeight;
  }

  return 1;
}

function collectItems(container: HTMLElement): FeedItem[] {
  return Array.from(container.querySelectorAll<HTMLElement>('.blog-feed__item'))
    .map((element) => {
      const img = element.querySelector<HTMLImageElement>('img');
      if (!img) return null;
      return { element, aspect: getAspectRatio(img) };
    })
    .filter((item): item is FeedItem => item !== null);
}

function groupImagesIntoRows(items: FeedItem[]): FeedItem[][] {
  const rows: FeedItem[][] = [];
  let currentRow: FeedItem[] = [];

  const closeRow = () => {
    if (currentRow.length) {
      rows.push(currentRow);
      currentRow = [];
    }
  };

  for (const item of items) {
    if (item.aspect >= ULTRA_WIDE_THRESHOLD) {
      // Panoramas get a row to themselves — but never strand a single image in
      // the row before them; let it share the panorama's row instead.
      if (currentRow.length === 1) {
        currentRow.push(item);
        closeRow();
      } else {
        closeRow();
        rows.push([item]);
      }
      continue;
    }

    const rowAspectSum = currentRow.reduce((sum, rowItem) => sum + rowItem.aspect, 0);
    const wouldExceed = rowAspectSum + item.aspect > TARGET_ROW_ASPECT_SUM;
    if (currentRow.length >= 2 && (wouldExceed || currentRow.length >= MAX_IMAGES_PER_ROW)) {
      closeRow();
    }
    currentRow.push(item);
  }
  closeRow();

  // A trailing lone portrait would stretch across the full row width; tuck it
  // into the previous row instead.
  const last = rows[rows.length - 1];
  const previous = rows[rows.length - 2];
  if (
    last &&
    previous &&
    last.length === 1 &&
    last[0].aspect < PORTRAIT_THRESHOLD &&
    previous.length < MAX_IMAGES_PER_ROW
  ) {
    previous.push(last[0]);
    rows.pop();
  }

  return rows;
}

// Groups feed items into aspect-balanced rows. Synchronous and idempotent:
// call it again after reordering items and it rebuilds the rows from the
// current DOM order. Mobile single-column layout is pure CSS (rows use
// display: contents below the breakpoint), so no viewport handling here.
export default function initImageFeedLayout() {
  const container = document.querySelector<HTMLElement>('.blog-feed__grid');
  if (!container) return;

  container.querySelectorAll<HTMLElement>('.blog-feed__row').forEach((row) => {
    while (row.firstChild) {
      container.insertBefore(row.firstChild, row);
    }
    row.remove();
  });

  const items = collectItems(container);
  if (!items.length) return;

  groupImagesIntoRows(items).forEach((rowItems) => {
    const row = document.createElement('div');
    row.className = 'blog-feed__row';
    row.style.setProperty('--row-cols', buildRowColumns(rowItems.map((rowItem) => rowItem.aspect)));
    rowItems.forEach(({ element }) => row.appendChild(element));
    container.appendChild(row);
  });
}
