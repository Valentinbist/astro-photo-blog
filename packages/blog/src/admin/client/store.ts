import type { Block } from '../lib/markers';
import type { DiskImage, PostFrontmatter, PostListItem } from '../types';

export interface AdminState {
  posts: PostListItem[];
  slug: string | null;
  frontmatter: PostFrontmatter | null;
  blocks: Block[];
  mtimeMs: number;
  diskImages: DiskImage[];
  savedSnapshot: string;
  dirty: boolean;
  statusMessage: string;
  previewMissing: boolean;
  live: boolean;
}

export const state: AdminState = {
  posts: [],
  slug: null,
  frontmatter: null,
  blocks: [],
  mtimeMs: 0,
  diskImages: [],
  savedSnapshot: '',
  dirty: false,
  statusMessage: 'Pick a post to start.',
  previewMissing: false,
  live: true,
};

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribe(listener: Listener): void {
  listeners.add(listener);
}

export function snapshot(): string {
  return JSON.stringify({ frontmatter: state.frontmatter, blocks: state.blocks });
}

export function update(mutate?: (s: AdminState) => void): void {
  if (mutate) mutate(state);
  state.dirty = state.frontmatter !== null && snapshot() !== state.savedSnapshot;
  for (const listener of listeners) listener();
}

export function markSaved(): void {
  state.savedSnapshot = snapshot();
}

export function setStatus(message: string): void {
  update((s) => {
    s.statusMessage = message;
  });
}

// Image dir on disk doesn't always match the post slug (e.g. autumn →
// herbst_fog), so derive it from an existing image src when possible.
export function imageDir(): string | null {
  const fromSrc = state.frontmatter?.images[0]?.src.match(/^\/images\/([^/]+)\//)?.[1];
  return fromSrc ?? state.slug;
}
