import type { APIRoute } from 'astro';
import { readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { HttpError, assertId, errorResponse, jsonResponse, postPath } from '../lib/paths';
import { assemblePost, splitPost } from '../lib/frontmatter';
import type { PostFrontmatter, PostPayload } from '../types';

export const prerender = false;

export const GET: APIRoute = ({ params }) => {
  try {
    const path = postPath(params.slug ?? '');
    if (!existsSync(path)) throw new HttpError(404, `Post "${params.slug}" not found`);
    const { frontmatter, body } = splitPost(readFileSync(path, 'utf8'));
    const payload: PostPayload = { frontmatter, body, mtimeMs: statSync(path).mtimeMs };
    return jsonResponse(payload);
  } catch (err) {
    return errorResponse(err);
  }
};

// The per-image `gallery`/`order` fields are legacy fallbacks for rendering;
// galleries[].imageIds is authoritative. Keep them consistent on every save:
// gallery = first gallery (in galleries[] order) containing the image,
// order = 1-based position there.
function applyPrimaryGalleryRule(fm: PostFrontmatter): void {
  for (const image of fm.images) {
    let assigned = false;
    for (const gallery of fm.galleries) {
      const index = gallery.imageIds.indexOf(image.id);
      if (index !== -1) {
        image.gallery = gallery.id;
        image.order = index + 1;
        assigned = true;
        break;
      }
    }
    if (!assigned && !image.gallery) {
      image.gallery = 'unassigned';
    }
  }
}

export const PUT: APIRoute = async ({ params, request }) => {
  try {
    const path = postPath(params.slug ?? '');
    if (!existsSync(path)) throw new HttpError(404, `Post "${params.slug}" not found`);

    const { frontmatter, body, expectedMtimeMs } = (await request.json()) as {
      frontmatter: PostFrontmatter;
      body: string;
      expectedMtimeMs?: number;
    };

    if (expectedMtimeMs !== undefined && statSync(path).mtimeMs > expectedMtimeMs) {
      throw new HttpError(409, 'File changed on disk since it was loaded');
    }

    for (const image of frontmatter.images) {
      assertId(image.id, 'image');
      if (!image.alt?.trim()) throw new HttpError(400, `Image "${image.id}" is missing alt text`);
    }
    for (const gallery of frontmatter.galleries) assertId(gallery.id, 'gallery');

    applyPrimaryGalleryRule(frontmatter);
    writeFileSync(path, assemblePost(frontmatter, body));
    return jsonResponse({ mtimeMs: statSync(path).mtimeMs, frontmatter });
  } catch (err) {
    return errorResponse(err);
  }
};
