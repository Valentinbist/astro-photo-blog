import { Document, Scalar, YAMLSeq, parse, visit } from 'yaml';
import type { PostFrontmatter } from '../types';

const FM_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function splitPost(raw: string): { frontmatter: PostFrontmatter; body: string } {
  const match = raw.match(FM_RE);
  if (!match) throw new Error('No frontmatter block found');
  // The yaml core schema has no timestamp type, so publishDate stays a string.
  const data = parse(match[1]) as Record<string, unknown>;
  const frontmatter: PostFrontmatter = {
    status: 'published',
    ...data,
    tags: (data.tags as string[]) ?? [],
    images: (data.images as PostFrontmatter['images']) ?? [],
    galleries: (data.galleries as PostFrontmatter['galleries']) ?? [],
  } as PostFrontmatter;
  return { frontmatter, body: raw.slice(match[0].length) };
}

const TOP_ORDER = [
  'title',
  'description',
  'author',
  'publishDate',
  'updatedDate',
  'readingTime',
  'tags',
  'hero',
  'images',
  'galleries',
  'status',
  'coverImage',
  'darkText',
];
const IMAGE_ORDER = ['id', 'src', 'alt', 'tags', 'gallery', 'order', 'featured', 'caption', 'credit', 'hidden'];
const GALLERY_ORDER = ['id', 'title', 'type', 'caption', 'imageIds'];

// Keys whose string values the hand-written posts double-quote.
const DQ_KEYS = new Set([
  'title',
  'description',
  'author',
  'readingTime',
  'eyebrow',
  'summary',
  'alt',
  'caption',
  'credit',
]);

// Order known keys first (matching the hand-written style), keep any unknown
// extras at the end rather than dropping them.
function pick(obj: Record<string, unknown>, order: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of order) {
    if (obj[key] !== undefined) out[key] = obj[key];
  }
  for (const key of Object.keys(obj)) {
    if (!(key in out) && obj[key] !== undefined) out[key] = obj[key];
  }
  return out;
}

export function serializeFrontmatter(fm: PostFrontmatter): string {
  const hero =
    fm.hero && (fm.hero.eyebrow || fm.hero.summary)
      ? pick(fm.hero as Record<string, unknown>, ['eyebrow', 'summary'])
      : undefined;

  const clean = pick(
    {
      ...fm,
      hero,
      images: fm.images.map((img) =>
        pick(
          {
            ...img,
            featured: img.featured || undefined,
            hidden: img.hidden || undefined,
          },
          IMAGE_ORDER,
        ),
      ),
      galleries: fm.galleries.map((g) => pick({ ...g }, GALLERY_ORDER)),
      darkText: fm.darkText || undefined,
    },
    TOP_ORDER,
  );

  const doc = new Document(clean);
  visit(doc, {
    Pair(_key, pair, path) {
      const key = pair.key instanceof Scalar ? String(pair.key.value) : null;
      if (!key) return;
      // Inline flow arrays: imageIds anywhere, tags only when nested inside an
      // image entry (path: doc → top map at length 2; deeper means nested).
      if (pair.value instanceof YAMLSeq && (key === 'imageIds' || (key === 'tags' && path.length > 2))) {
        pair.value.flow = true;
        for (const item of pair.value.items) {
          if (item instanceof Scalar) item.type = Scalar.QUOTE_DOUBLE;
        }
      }
      if (DQ_KEYS.has(key) && pair.value instanceof Scalar && typeof pair.value.value === 'string') {
        pair.value.type = Scalar.QUOTE_DOUBLE;
      }
    },
  });

  // lineWidth: 0 keeps long alt/description strings on one line (diff-friendly).
  const out = doc.toString({ lineWidth: 0, indent: 2 });
  // yaml emits `[ "a", "b" ]`; the hand-written posts use tight brackets.
  // Only touch lines that are exactly a flow-seq value of tags/imageIds.
  return out
    .split('\n')
    .map((line) =>
      /^\s*(tags|imageIds): \[/.test(line) ? line.replace(': [ ', ': [').replace(/ \]$/, ']') : line,
    )
    .join('\n');
}

export function assemblePost(fm: PostFrontmatter, body: string): string {
  return `---\n${serializeFrontmatter(fm)}---\n\n${body.trim()}\n`;
}
