// Mirrors the zod schema in src/content.config.ts. Dates are kept as
// plain YYYY-MM-DD strings so they round-trip through YAML unquoted.

export interface ImageEntry {
  id: string;
  src: string;
  alt: string;
  tags: string[];
  gallery: string;
  order?: number;
  featured?: boolean;
  caption?: string;
  credit?: string;
  hidden?: boolean;
}

export type GalleryType = 'strip' | 'masonry' | 'full';

export interface GalleryEntry {
  id: string;
  title?: string;
  type: GalleryType;
  caption?: string;
  imageIds: string[];
}

export interface PostFrontmatter {
  title: string;
  description: string;
  /** Byline override; omitted means `site.author` from src/site.config.ts. */
  author?: string;
  publishDate: string;
  updatedDate?: string;
  readingTime?: string;
  hero?: { eyebrow?: string; summary?: string };
  tags: string[];
  images: ImageEntry[];
  galleries: GalleryEntry[];
  status: 'published' | 'draft';
  coverImage?: string;
  darkText?: boolean;
}

export interface PostPayload {
  frontmatter: PostFrontmatter;
  body: string;
  mtimeMs: number;
}

export interface PostListItem {
  slug: string;
  title: string;
  status: string;
  publishDate: string;
}

export interface DiskImage {
  file: string;
  src: string;
}
