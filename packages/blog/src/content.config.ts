import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const galleryImageSchema = z.object({
  id: z.string().min(1, 'Image id is required'),
  src: z.string().min(1, 'Image source is required'),
  alt: z.string().min(1, 'Image alt text is required'),
  tags: z.array(z.string()).default([]),
  gallery: z.string().min(1, 'Gallery key is required'),
  order: z.number().optional(),
  featured: z.boolean().optional(),
  caption: z.string().optional(),
  credit: z.string().optional(),
  hidden: z.boolean().optional().default(false),
});

const gallerySchema = z.object({
  id: z.string().min(1),
  title: z.string().optional(),
  type: z.enum(['strip', 'masonry', 'full']),
  caption: z.string().optional(),
  imageIds: z.array(z.string().min(1)),
});

const blogCollection = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    /** Byline override; falls back to `site.author` in src/site.config.ts. */
    author: z.string().optional(),
    publishDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    readingTime: z.string().optional(),
    hero: z
      .object({
        eyebrow: z.string().optional(),
        summary: z.string().optional(),
      })
      .optional(),
    tags: z.array(z.string()).default([]),
    images: z.array(galleryImageSchema),
    galleries: z.array(gallerySchema).default([]),
    status: z.enum(['published', 'draft']).default('published'),
    coverImage: z.string().optional(),
    darkText: z.boolean().optional().default(false),
  }),
});

export const collections = {
  blog: blogCollection,
};
