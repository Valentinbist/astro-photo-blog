/**
 * Single source of truth for site identity and branding.
 *
 * Change these values and every <title>, byline, footer, and Open Graph tag
 * follows. Nothing else in the codebase hardcodes your name or domain.
 */
export const site = {
  /** Full site name, used in <title> and Open Graph. */
  name: 'Astro Photo Blog',
  /** Wordmark shown in the landing hero. */
  shortName: 'photoblog',
  author: 'Your Name',
  authorUrl: 'https://example.com',
  /** Canonical origin; also feeds `site` in astro.config.mjs. */
  url: 'https://example.com',
  description: 'A photo journal built with Astro.',
  tagline: 'Photography, Videography & Drone Media',
  /** Background photo behind the landing hero; served from public/. */
  heroImage: '/images/hello-world/wide.webp',
  /** Linked as "Source" in the footer. Point it at your own fork. */
  repoUrl: 'https://github.com/Valentinbist/astro-photo-blog',
  /** License applied to published photography, surfaced on /image-license. */
  imageLicense: {
    name: 'CC BY-SA 4.0',
    fullName: 'Creative Commons Attribution-ShareAlike 4.0 International',
    url: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
} as const;

/** `"<page> | <site>"`, or just the site name for the homepage. */
export function pageTitle(page?: string): string {
  return page ? `${page} | ${site.name}` : site.name;
}
