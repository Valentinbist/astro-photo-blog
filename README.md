# Astro Photo Blog

A photo-essay blog that is markdown files and nothing else.

Every CMS I tried was overbuilt for putting photographs on a page. A database to
run. Migrations to apply. A major version that breaks the theme. Plugins that go
unmaintained. Somewhere under all of it, the actual content — locked in a schema
I couldn't read without the admin panel running.

This is the other end of that. **A markdown file defines what an article looks
like** — the prose, which photographs appear, which gallery they sit in, how
that gallery is laid out. Build it and you get a directory of static files.
Drop that on Cloudflare Pages, or any static host. No database, no migrations,
no server, no runtime. Nothing to keep alive between posts.

The tradeoff is honest: it is opinionated about being a photo blog, and you edit
your own config file instead of clicking through settings. In exchange, your
content is a folder of `.md` you can read in any editor, and there is no upgrade
path to be afraid of.

Built with [Astro](https://astro.build). No client framework, no analytics, no
third-party requests at runtime, self-hosted fonts.

---

## See it running

### → **[pixelchaos.blog](https://pixelchaos.blog)**

This exact code with real photography behind it — every layout, gallery type,
and the full image feed. A fresh clone gives you the same thing with
placeholders.

[![The landing page: full-bleed hero over a photograph, with recent posts below](docs/screenshots/landing.webp)](https://pixelchaos.blog)

---

## It still comes with an editor

Plain markdown does not have to mean typing YAML by hand. Run `pnpm dev`, open
`/admin`, and you get a real editing environment for photo essays — still no
database, no account, no service to run. Just the dev server you already had.

![The editor: text and gallery blocks on the left, live preview of the rendered page on the right](docs/screenshots/editor.webp)

It writes plain markdown to `packages/blog/src/content/blog/`. Close it and the
files are ordinary, hand-editable, and diff clean in git. Nothing is locked in a
proprietary format, because there is no format — it's the same frontmatter you'd
have typed yourself.

What it handles that YAML-by-hand makes tedious:

- **Import a shoot** — drop raw files in `assets/raw-images/<slug>/`, hit
  **Run images:sync**, and they're converted to WebP and added to the post with
  ids already assigned
- **Compose the page** — the body is a sequence of text blocks and galleries you
  reorder directly; the `<!-- gallery:id -->` markers are a serialization detail
  the UI never shows you
- **Build galleries** — pick images through a modal, drag to reorder, and switch
  layout between masonry, full-width, and strip
- **Edit metadata** — title, description, author, tags, hero text, cover image,
  and per-image alt text and tags
- **See it as you go** — a live preview of the actual rendered page sits beside
  the editor and keeps its scroll position across edits

The routes are injected only when Astro runs in dev mode, so `astro build` never
sees them and none of it can ship to production.

## Features

- **Built-in visual editor** at `/admin` in dev (above) — writes plain markdown
- **Three gallery layouts** — masonry, full-width rows, horizontal strip
- **Row balancing** — real image dimensions are read at build time, so rows share
  a common height instead of guessing at aspect ratios
- **Lightbox** on every image, surviving client-side navigation
- **Image feed** at `/image-feed` aggregating every photo across every post,
  filterable by tag, sortable by date or shuffled
- **Image pipeline** — `pnpm images:sync` converts a folder of raw shots to
  resized WebP
- **View transitions**, self-hosted fonts, no client framework, no analytics,
  no external requests at runtime

![The image feed: every photo across every post, filterable by tag](docs/screenshots/image-feed.webp)

## Quick start

```bash
pnpm install
pnpm dev          # http://localhost:4321
```

Then make it yours:

1. Edit `packages/blog/src/site.config.ts` — name, author, URL, tagline. Every
   title, byline, and Open Graph tag reads from it; nothing else hardcodes them.
2. Delete `packages/blog/src/content/blog/hello-world.md` and the placeholder
   images in `packages/blog/public/images/hello-world/`.
3. Write your first post in the `/admin` editor.

```bash
pnpm build        # static site → packages/blog/dist
pnpm check        # astro sync && tsc --noEmit
```

## How a post works

A post is one markdown file in `packages/blog/src/content/blog/`. Frontmatter
declares the images and groups them into galleries; the body places them.

```yaml
---
title: "A Walk in the Fog"
description: "Shown in the post header and used for Open Graph."
publishDate: 2026-01-01
tags: [photography, landscape]
images:
  - id: fog-01                        # stable id, referenced below
    src: /images/fog/morning.webp     # path under packages/blog/public/
    alt: "Mist over a field at dawn"  # required
    tags: ["Landscape"]               # per-image, drives /image-feed filtering
    gallery: morning                  # fallback grouping if no gallery lists it
    order: 1
galleries:
  - id: morning
    type: masonry                     # masonry | full | strip
    title: "Morning"
    caption: "Shown beneath the gallery."
    imageIds: ["fog-01"]              # explicit order wins over `order:`
status: published                     # draft posts are visible in dev only
coverImage: /images/fog/morning.webp
---
```

Place them in the body with markers:

```markdown
<!-- gallery:morning -->        <!-- a whole gallery -->
<!-- image:fog-01 -->           <!-- one image by id -->
<!-- image:fog-01:no-gap -->    <!-- butt against the previous block -->
```

An image can appear in several galleries — `imageIds` references it, so nothing
is duplicated. `author` is optional per post and falls back to `site.author`.

See `hello-world.md` for a worked example of all three layouts.

## Images

Put full-size originals in `assets/raw-images/<post-slug>/` and run:

```bash
pnpm images:sync
```

They are converted to WebP, capped at 2048px wide, and written to
`packages/blog/public/images/<post-slug>/`, mirroring the folder structure.
Files deleted from the source are removed from the destination.

Dimensions are read from disk at build time by
`packages/blog/src/utils/image-dimensions.ts` — so images must exist before
building, or galleries fall back to equal-width columns.

## The `/admin` editor

`pnpm dev` then open `/admin`. It edits the markdown files on disk directly:
frontmatter fields, image metadata, gallery membership and ordering, and where
each gallery sits in the body — with a live preview beside it.

The routes are injected only when Astro runs in dev mode (see
`packages/blog/src/admin/integration.mjs`), so `astro build` never sees them and
they cannot ship to production.

## Deploying

`pnpm build` emits a self-contained static site to `packages/blog/dist` — any
static host will serve it.

### Continuous integration

`.github/workflows/ci.yml` type-checks and builds on every push and pull
request. It needs no configuration and works on a fresh fork.

### Cloudflare Pages (optional, off by default)

`.github/workflows/deploy-blog.yml` deploys to Cloudflare Pages. **It is dormant
until you configure it** — the job is gated on the `CF_PAGES_PROJECT` variable,
so on a fresh clone it reports as *skipped* rather than failing a build you
never asked for.

To enable it, go to Settings → Secrets and variables → Actions and add:

| Kind | Name | Value |
| --- | --- | --- |
| Variable | `CF_PAGES_PROJECT` | your Cloudflare Pages project name |
| Secret | `CLOUDFLARE_API_TOKEN` | token scoped to Pages:Edit, DNS:Edit, Zone:Read |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | your Cloudflare account id |

Setting the variable is the on switch; there is nothing to uncomment. If it's
set but a secret is missing, the run fails early with a message naming the gap
instead of an opaque wrangler error.

### Anywhere else

`pnpm build` writes a self-contained static site to `packages/blog/dist` — no
server, no runtime environment variables. Point Netlify, Vercel, GitHub Pages,
S3, or a plain nginx box at that directory, and delete `deploy-blog.yml`.

## Project layout

```
packages/blog/
├── astro.config.mjs
├── public/
│   ├── fonts/              # self-hosted, OFL (see fonts/OFL.txt)
│   └── images/<slug>/      # built by `pnpm images:sync`
└── src/
    ├── site.config.ts      # ← your name, URL, branding
    ├── content.config.ts   # frontmatter schema (zod)
    ├── content/blog/       # the posts
    ├── admin/              # dev-only visual editor
    ├── components/         # galleries, lightbox, landing
    ├── layouts/  pages/  scripts/  styles/  utils/
scripts/images-sync.mjs     # raw images → WebP
```

## License

Source code is MIT — see [LICENSE](LICENSE).

Two exceptions, both noted there: the bundled fonts (Space Grotesk, Space Mono)
are under the SIL Open Font License 1.1, reproduced in
`packages/blog/public/fonts/OFL.txt`; the placeholder demo images are CC0.

The `/image-license` page describes the license for *your* photographs and is
configured in `site.config.ts` — it defaults to CC BY-SA 4.0. Set it to whatever
you actually want, or delete the page.
