import type { DiskImage, PostFrontmatter, PostListItem, PostPayload } from '../types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error((data as { error?: string }).error ?? `${res.status} ${res.statusText}`);
    (error as Error & { status?: number }).status = res.status;
    throw error;
  }
  return data as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const fetchPosts = () => request<PostListItem[]>('/api/admin/posts');

export const createPost = (slug: string, title: string) =>
  request<{ slug: string }>('/api/admin/posts', json('POST', { slug, title }));

export const fetchPost = (slug: string) => request<PostPayload>(`/api/admin/posts/${slug}`);

export const savePost = (slug: string, frontmatter: PostFrontmatter, body: string, expectedMtimeMs: number) =>
  request<{ mtimeMs: number; frontmatter: PostFrontmatter }>(
    `/api/admin/posts/${slug}`,
    json('PUT', { frontmatter, body, expectedMtimeMs }),
  );

export const fetchDiskImages = (dir: string) => request<DiskImage[]>(`/api/admin/images/${dir}`);

export const runImagesSync = () =>
  request<{ ok: boolean; stdout: string; stderr: string }>('/api/admin/images-sync', { method: 'POST' });
