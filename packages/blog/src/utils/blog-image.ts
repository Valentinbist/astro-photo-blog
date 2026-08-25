import type { CollectionEntry } from 'astro:content';

type BlogEntry = CollectionEntry<'blog'>;

function buildImageMap(entry: BlogEntry) {
  return new Map(entry.data.images.map((image) => [image.id, image]));
}

function buildGalleryMap(entry: BlogEntry) {
  return new Map(entry.data.galleries.map((gallery) => [gallery.id, gallery]));
}

export function getGallery(entry: BlogEntry, galleryId: string) {
  return buildGalleryMap(entry).get(galleryId);
}

export function getGalleryImages(entry: BlogEntry, galleryId: string) {
  const imageMap = buildImageMap(entry);
  const gallery = getGallery(entry, galleryId);
  if (gallery) {
    return gallery.imageIds
      .map((id) => imageMap.get(id))
      .filter(Boolean)
      .map((image) => ({ ...image!, gallery: galleryId }));
  }

  return entry.data.images
    .filter((image) => image.gallery === galleryId)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function getImage(entry: BlogEntry, imageId: string) {
  const imageMap = buildImageMap(entry);
  return imageMap.get(imageId);
}

export function getAllImages(entry: BlogEntry) {
  return [...entry.data.images];
}

export function getAllImagesFromCollection(entries: BlogEntry[]) {
  return entries.flatMap((entry) =>
    entry.data.images.map((image) => ({
      ...image,
      slug: entry.id,
      title: entry.data.title,
      publishDate: entry.data.publishDate,
    }))
  );
}
