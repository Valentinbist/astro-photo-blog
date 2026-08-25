---
title: "Hello World"
description: "A demo post showing every gallery layout, the image markers, and the frontmatter schema."
publishDate: 2026-01-01
readingTime: "3 minutes"
tags:
  - photography
  - demo
hero:
  eyebrow: "Demo · Getting started"
  summary: "Everything below is driven by the frontmatter at the top of this file. Delete this post once you have your own."
images:
  - id: demo-wide
    src: /images/hello-world/wide.webp
    alt: "Placeholder image in a 3:2 landscape ratio"
    tags: ["Landscape"]
    gallery: overview
    order: 1
  - id: demo-tall
    src: /images/hello-world/tall.webp
    alt: "Placeholder image in a 2:3 portrait ratio"
    tags: ["Portrait"]
    gallery: overview
    order: 2
  - id: demo-panorama
    src: /images/hello-world/panorama.webp
    alt: "Placeholder image in an 18:7 panoramic ratio"
    tags: ["Landscape"]
    gallery: overview
    order: 3
galleries:
  - id: overview
    title: "All three ratios"
    type: masonry
    caption: "A masonry grid. Images keep their aspect ratio and pack into rows."
    imageIds: ["demo-wide", "demo-tall", "demo-panorama"]
  - id: full-row
    title: "Full-width rows"
    type: full
    caption: "Full-width rows size themselves so each row shares a common height."
    imageIds: ["demo-panorama", "demo-wide"]
  - id: side-scroll
    title: "Horizontal strip"
    type: strip
    caption: "A strip scrolls sideways — good for a sequence."
    imageIds: ["demo-wide", "demo-tall", "demo-panorama"]
status: published
coverImage: /images/hello-world/wide.webp
---

## Welcome

This post exists so a fresh clone renders something. Everything you see is
declared in the frontmatter above and placed by the markers below.

Images are listed once under `images:` with a stable `id`, then grouped into
`galleries:`. A gallery names the images it shows via `imageIds`, so the same
image can appear in more than one gallery without being duplicated.

<!-- gallery:overview -->

### Placing galleries and images

Drop a gallery anywhere in the body with a marker naming its id:

```markdown
<!-- gallery:overview -->
```

<!-- gallery:full-row -->

A single image works the same way, using the image's `id` instead:

```markdown
<!-- image:demo-panorama -->
```

<!-- image:demo-panorama -->

### Removing the gap

Add the `:no-gap` modifier to butt an image or gallery against the one before
it, with no vertical spacing in between:

<!-- image:demo-wide:no-gap -->

### Gallery types

Three layouts are available via a gallery's `type`:

1. **`masonry`** — a packed grid that respects each image's aspect ratio
2. **`full`** — full-width rows, each row balanced to a shared height
3. **`strip`** — a horizontally scrolling row

Here is the third one:

<!-- gallery:side-scroll -->

### Next steps

1. Edit `packages/blog/src/site.config.ts` with your name, URL, and tagline.
2. Delete this file and the images in `packages/blog/public/images/hello-world/`.
3. Run `pnpm dev` and open `/admin` to write your first post in the editor.

Every image on the page opens in a lightbox, and all of them are aggregated
into the tag-filterable feed at `/image-feed`.
