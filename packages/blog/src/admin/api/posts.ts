import type { APIRoute } from 'astro';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONTENT_DIR, HttpError, assertSlug, errorResponse, jsonResponse, postPath } from '../lib/paths';
import { assemblePost, splitPost } from '../lib/frontmatter';
import type { PostFrontmatter, PostListItem } from '../types';

export const prerender = false;

export const GET: APIRoute = () => {
  try {
    const items: PostListItem[] = readdirSync(CONTENT_DIR)
      .filter((file) => file.endsWith('.md'))
      .map((file) => {
        const slug = file.replace(/\.md$/, '');
        try {
          const { frontmatter } = splitPost(readFileSync(join(CONTENT_DIR, file), 'utf8'));
          return {
            slug,
            title: frontmatter.title ?? slug,
            status: frontmatter.status ?? 'published',
            publishDate: String(frontmatter.publishDate ?? ''),
          };
        } catch {
          return { slug, title: `${slug} (unparseable)`, status: 'draft', publishDate: '' };
        }
      })
      .sort((a, b) => b.publishDate.localeCompare(a.publishDate));
    return jsonResponse(items);
  } catch (err) {
    return errorResponse(err);
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const { slug: rawSlug, title } = (await request.json()) as { slug?: string; title?: string };
    const slug = assertSlug(rawSlug);
    const path = postPath(slug);
    if (existsSync(path)) throw new HttpError(409, `Post "${slug}" already exists`);

    const fallbackTitle = slug
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
    const frontmatter: PostFrontmatter = {
      title: title?.trim() || fallbackTitle,
      description: '',
      publishDate: new Date().toISOString().slice(0, 10),
      tags: [],
      images: [],
      galleries: [],
      status: 'draft',
    };
    const body = 'Write your post here.\n';
    writeFileSync(path, assemblePost(frontmatter, body));
    return jsonResponse({ slug }, 201);
  } catch (err) {
    return errorResponse(err);
  }
};
