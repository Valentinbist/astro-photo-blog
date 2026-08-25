import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { imageSize } from 'image-size';

export type ImageDimensions = {
  width: number;
  height: number;
  aspect: number;
};

const cache = new Map<string, ImageDimensions | null>();

function resolvePublicFile(src: string): string | null {
  if (!src.startsWith('/') || src.startsWith('//')) return null;

  const relative = src.replace(/^\/+/, '');
  // astro runs with cwd at the package root, but tolerate a repo-root cwd too
  const candidates = [
    path.join(process.cwd(), 'public', relative),
    path.join(process.cwd(), 'packages', 'blog', 'public', relative),
  ];

  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

export function getImageDimensions(src: string): ImageDimensions | null {
  if (cache.has(src)) {
    return cache.get(src) ?? null;
  }

  let dimensions: ImageDimensions | null = null;
  const file = resolvePublicFile(src);

  if (file) {
    try {
      const { width, height } = imageSize(readFileSync(file));
      if (width > 0 && height > 0) {
        dimensions = { width, height, aspect: width / height };
      }
    } catch {
      dimensions = null;
    }
  }

  if (!dimensions) {
    console.warn(`[gallery] Could not read dimensions for ${src}; row will fall back to equal columns.`);
  }

  cache.set(src, dimensions);
  return dimensions;
}
