import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

// Forbids `/` and `.`, so joining a validated slug onto CONTENT_DIR cannot
// escape it.
export const SLUG_RE = /^[a-z0-9-]+$/;

// Gallery/image ids end up inside `<!-- gallery:id -->` markers, whose regex
// in BlogContent.astro ends the id at `:` or whitespace — so forbid both.
export const ID_RE = /^[a-z0-9][a-z0-9_-]*$/;

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function assertSlug(slug: string | undefined): string {
  if (!slug || !SLUG_RE.test(slug)) {
    throw new HttpError(400, `Invalid slug: ${JSON.stringify(slug ?? null)}`);
  }
  return slug;
}

export function assertId(id: string, label: string): string {
  if (!ID_RE.test(id)) {
    throw new HttpError(400, `Invalid ${label} id ${JSON.stringify(id)}: use lowercase letters, digits, "-" or "_"`);
  }
  return id;
}

// The dev server runs with cwd = packages/blog.
const PKG_ROOT = process.cwd();
export const CONTENT_DIR = join(PKG_ROOT, 'src', 'content', 'blog');
export const PUBLIC_IMAGES_DIR = join(PKG_ROOT, 'public', 'images');

export function findRepoRoot(): string {
  let dir = PKG_ROOT;
  for (;;) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) throw new Error('Could not locate repo root (pnpm-workspace.yaml not found)');
    dir = parent;
  }
}

export function postPath(slug: string): string {
  return join(CONTENT_DIR, `${assertSlug(slug)}.md`);
}

export function imagesDirPath(dir: string): string {
  return resolve(PUBLIC_IMAGES_DIR, assertSlug(dir));
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function errorResponse(err: unknown): Response {
  const status = err instanceof HttpError ? err.status : 500;
  const message = err instanceof Error ? err.message : String(err);
  return jsonResponse({ error: message }, status);
}
