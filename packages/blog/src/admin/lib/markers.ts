import type { PostFrontmatter } from '../types';

// Must stay in sync with the split regex in BlogContent.astro: ids end at
// `:` or whitespace, the optional modifier is everything after a second `:`.
export const MARKER_RE = /<!--\s*(gallery|image):([^:\s]+)(?::(\S+))?\s*-->/g;

export interface Marker {
  type: 'gallery' | 'image';
  id: string;
  modifier: string | null;
}

export function listMarkers(body: string): Marker[] {
  const markers: Marker[] = [];
  for (const match of body.matchAll(MARKER_RE)) {
    markers.push({
      type: match[1] as Marker['type'],
      id: match[2],
      modifier: match[3] ?? null,
    });
  }
  return markers;
}

export function makeMarker(type: 'gallery' | 'image', id: string, modifier?: string): string {
  return `<!-- ${type}:${id}${modifier ? `:${modifier}` : ''} -->`;
}

// Block model for the visual editor: the body is an ordered sequence of
// prose chunks and gallery/image placements. Markers are a serialization
// detail — the editor UI never shows them.
export type Block =
  | { kind: 'text'; text: string }
  | { kind: 'gallery'; id: string; modifier: string | null }
  | { kind: 'image'; id: string; modifier: string | null };

export function bodyToBlocks(body: string): Block[] {
  const parts = body.split(MARKER_RE);
  const blocks: Block[] = [];
  for (let i = 0; i < parts.length; i += 4) {
    const text = parts[i]?.trim();
    if (text) blocks.push({ kind: 'text', text });
    const type = parts[i + 1];
    if (type === 'gallery' || type === 'image') {
      blocks.push({ kind: type, id: parts[i + 2], modifier: parts[i + 3] ?? null });
    }
  }
  return blocks;
}

export function blocksToBody(blocks: Block[]): string {
  return blocks
    .map((block) => (block.kind === 'text' ? block.text.trim() : makeMarker(block.kind, block.id, block.modifier ?? undefined)))
    .filter(Boolean)
    .join('\n\n');
}

export interface ValidationIssue {
  level: 'error' | 'warning';
  message: string;
}

export function validate(body: string, fm: PostFrontmatter): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const markers = listMarkers(body);
  const galleryIds = new Set(fm.galleries.map((g) => g.id));
  const imageIds = new Set(fm.images.map((img) => img.id));
  const hiddenIds = new Set(fm.images.filter((img) => img.hidden).map((img) => img.id));

  for (const marker of markers) {
    if (marker.type === 'gallery' && !galleryIds.has(marker.id)) {
      issues.push({ level: 'error', message: `Body places gallery "${marker.id}" which is not defined` });
    }
    if (marker.type === 'image') {
      if (!imageIds.has(marker.id)) {
        issues.push({ level: 'error', message: `Body places image "${marker.id}" which is not defined` });
      } else if (hiddenIds.has(marker.id)) {
        issues.push({ level: 'warning', message: `Body places image "${marker.id}" which is marked hidden` });
      }
    }
  }

  const placedGalleries = new Set(markers.filter((m) => m.type === 'gallery').map((m) => m.id));
  for (const gallery of fm.galleries) {
    if (!placedGalleries.has(gallery.id)) {
      issues.push({ level: 'warning', message: `Gallery "${gallery.id}" is never placed in the body` });
    }
    if (gallery.imageIds.length === 0) {
      issues.push({ level: 'warning', message: `Gallery "${gallery.id}" has no images` });
    }
    for (const id of gallery.imageIds) {
      if (!imageIds.has(id)) {
        issues.push({ level: 'error', message: `Gallery "${gallery.id}" references unknown image "${id}"` });
      }
    }
  }

  return issues;
}
