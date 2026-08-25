import Sortable from 'sortablejs';
import { blocksToBody, validate, type Block } from '../../lib/markers';
import { el, setChildren, shouldSkipRender } from '../dom';
import { openImagePicker } from '../picker-modal';
import { state, subscribe, update } from '../store';
import type { GalleryEntry, GalleryType } from '../../types';

let sortables: Sortable[] = [];
let focusBlock: number | null = null;

const galleryOf = (id: string): GalleryEntry | undefined => state.frontmatter?.galleries.find((g) => g.id === id);

function nextGalleryId(): string {
  let n = 1;
  while (state.frontmatter!.galleries.some((g) => g.id === `gallery-${n}`)) n++;
  return `gallery-${n}`;
}

function fitTextarea(ta: HTMLTextAreaElement): void {
  ta.style.height = 'auto';
  ta.style.height = `${ta.scrollHeight + 2}px`;
}

function insertBlock(index: number, block: Block): void {
  update((s) => {
    s.blocks.splice(index, 0, block);
  });
}

function addTextAt(index: number): void {
  focusBlock = index;
  insertBlock(index, { kind: 'text', text: '' });
}

function addGalleryAt(index: number): void {
  const id = nextGalleryId();
  update((s) => {
    s.frontmatter!.galleries.push({ id, type: 'masonry', imageIds: [] });
    s.blocks.splice(index, 0, { kind: 'gallery', id, modifier: null });
  });
  openImagePicker({
    title: 'Pick images for the new gallery',
    multi: true,
    onPick: (ids) => {
      update((s) => {
        s.frontmatter!.galleries.find((g) => g.id === id)!.imageIds.push(...ids);
      });
    },
  });
}

function addImageAt(index: number): void {
  openImagePicker({
    title: 'Pick an image to place in the text',
    multi: false,
    onPick: ([id]) => insertBlock(index, { kind: 'image', id, modifier: null }),
  });
}

function inserter(index: number): HTMLElement {
  return el(
    'div',
    { class: 'inserter' },
    el('button', { class: 'inserter__btn', onclick: () => addTextAt(index) }, '+ Text'),
    el('button', { class: 'inserter__btn', onclick: () => addGalleryAt(index) }, '+ Gallery'),
    el('button', { class: 'inserter__btn', onclick: () => addImageAt(index) }, '+ Photo'),
  );
}

function removeBlockAt(index: number): void {
  const block = state.blocks[index];
  if (block.kind === 'text' && block.text.trim() && !confirm('Delete this text block?')) return;
  if (block.kind === 'gallery') {
    const gallery = galleryOf(block.id);
    const count = gallery?.imageIds.length ?? 0;
    if (!confirm(`Delete this gallery${count ? ` (${count} images)` : ''}? The images stay in your library.`)) return;
    update((s) => {
      s.frontmatter!.galleries = s.frontmatter!.galleries.filter((g) => g.id !== block.id);
      s.blocks.splice(index, 1);
    });
    return;
  }
  update((s) => {
    s.blocks.splice(index, 1);
  });
}

function blockBar(index: number, label: string): HTMLElement {
  return el(
    'div',
    { class: 'block__bar' },
    el('span', { class: 'block__handle', title: 'Drag to reorder' }, '⠿'),
    el('span', { class: 'block__label' }, label),
    el('span', { class: 'spacer' }),
    el('button', { class: 'btn btn--danger btn--small', title: 'Delete block', onclick: () => removeBlockAt(index) }, '✕'),
  );
}

function textBlock(block: Extract<Block, { kind: 'text' }>, index: number): HTMLElement {
  const ta = el('textarea', {
    class: 'block__text',
    placeholder: 'Write…',
    oninput: (event: Event) => {
      const target = event.target as HTMLTextAreaElement;
      fitTextarea(target);
      update((s) => {
        (s.blocks[index] as Extract<Block, { kind: 'text' }>).text = target.value;
      });
    },
  });
  ta.value = block.text;
  requestAnimationFrame(() => {
    fitTextarea(ta);
    if (focusBlock === index) {
      focusBlock = null;
      ta.focus();
    }
  });
  return el('div', { class: 'block block--text' }, blockBar(index, 'Text'), ta);
}

function galleryThumb(imageId: string, galleryId: string): HTMLElement {
  const img = state.frontmatter!.images.find((candidate) => candidate.id === imageId);
  return el(
    'div',
    { class: 'gallery-thumb', 'data-image-id': imageId, title: img ? `${imageId} — ${img.alt}` : imageId },
    img ? el('img', { src: img.src, loading: 'lazy' }) : el('span', { class: 'badge badge--warn' }, imageId),
    el(
      'button',
      {
        class: 'gallery-thumb__remove',
        title: 'Remove from gallery',
        onclick: () => {
          update((s) => {
            const gallery = s.frontmatter!.galleries.find((g) => g.id === galleryId)!;
            gallery.imageIds = gallery.imageIds.filter((id) => id !== imageId);
          });
        },
      },
      '✕',
    ),
  );
}

function galleryBlock(block: Extract<Block, { kind: 'gallery' }>, index: number): HTMLElement {
  const gallery = galleryOf(block.id);
  if (!gallery) {
    return el(
      'div',
      { class: 'block block--gallery' },
      blockBar(index, 'Gallery'),
      el('p', { class: 'issue issue--error' }, `Gallery "${block.id}" is not defined — delete this block.`),
    );
  }

  const mutateGallery = (fn: (g: GalleryEntry) => void) => {
    update((s) => {
      fn(s.frontmatter!.galleries.find((g) => g.id === gallery.id)!);
    });
  };

  const thumbs = el('div', { class: 'gallery-block__thumbs' }, ...gallery.imageIds.map((id) => galleryThumb(id, gallery.id)));
  sortables.push(
    Sortable.create(thumbs, {
      animation: 150,
      draggable: '.gallery-thumb',
      group: {
        name: 'imgs',
        pull: true,
        put: (to, _from, dragEl) =>
          !to.el.querySelector(`[data-image-id="${(dragEl as HTMLElement).dataset.imageId}"]`),
      },
      onAdd(evt) {
        const id = (evt.item as HTMLElement).dataset.imageId!;
        evt.item.remove();
        mutateGallery((g) => g.imageIds.splice(evt.newIndex!, 0, id));
      },
      onUpdate(evt) {
        mutateGallery((g) => g.imageIds.splice(evt.newIndex!, 0, g.imageIds.splice(evt.oldIndex!, 1)[0]));
      },
      onRemove(evt) {
        mutateGallery((g) => g.imageIds.splice(evt.oldIndex!, 1));
      },
    }),
  );

  const addBtn = el(
    'button',
    {
      class: 'gallery-block__add',
      title: 'Add images to this gallery',
      onclick: () =>
        openImagePicker({
          title: gallery.title ? `Add images to “${gallery.title}”` : 'Add images to gallery',
          multi: true,
          exclude: new Set(gallery.imageIds),
          onPick: (ids) => mutateGallery((g) => g.imageIds.push(...ids)),
        }),
    },
    '+',
  );
  thumbs.append(addBtn);

  // Layout gaps: rows (masonry/full) support :no-gap, strips support :with-gap.
  const seamless = gallery.type === 'strip' ? block.modifier !== 'with-gap' : block.modifier === 'no-gap';
  const toggleSeamless = (checked: boolean) => {
    update((s) => {
      const b = s.blocks[index] as Extract<Block, { kind: 'gallery' }>;
      const g = s.frontmatter!.galleries.find((candidate) => candidate.id === b.id)!;
      b.modifier = g.type === 'strip' ? (checked ? null : 'with-gap') : checked ? 'no-gap' : null;
    });
  };

  return el(
    'div',
    { class: 'block block--gallery' },
    blockBar(index, `Gallery · ${gallery.imageIds.length} images`),
    el(
      'div',
      { class: 'gallery-block__meta' },
      el('input', {
        type: 'text',
        class: 'gallery-block__title',
        value: gallery.title ?? '',
        placeholder: 'Gallery title (optional)',
        oninput: (event: Event) => mutateGallery((g) => (g.title = (event.target as HTMLInputElement).value || undefined)),
      }),
      el(
        'select',
        {
          title: 'Layout',
          onchange: (event: Event) => {
            const type = (event.target as HTMLSelectElement).value as GalleryType;
            update((s) => {
              const b = s.blocks[index] as Extract<Block, { kind: 'gallery' }>;
              s.frontmatter!.galleries.find((candidate) => candidate.id === b.id)!.type = type;
              b.modifier = null;
            });
          },
        },
        el('option', { value: 'masonry', selected: gallery.type === 'masonry' }, 'Masonry grid'),
        el('option', { value: 'full', selected: gallery.type === 'full' }, 'Full-width rows'),
        el('option', { value: 'strip', selected: gallery.type === 'strip' }, 'Strip'),
      ),
      el(
        'label',
        { class: 'inline-check', title: 'Render images without gaps between them' },
        el('input', {
          type: 'checkbox',
          checked: seamless,
          onchange: (event: Event) => toggleSeamless((event.target as HTMLInputElement).checked),
        }),
        'seamless',
      ),
      el('code', { class: 'muted gallery-block__id', title: 'Internal id (shown in preview dev badges)' }, gallery.id),
    ),
    el('input', {
      type: 'text',
      value: gallery.caption ?? '',
      placeholder: 'Caption shown under the gallery (optional)',
      oninput: (event: Event) => mutateGallery((g) => (g.caption = (event.target as HTMLInputElement).value || undefined)),
    }),
    thumbs,
  );
}

function imageBlock(block: Extract<Block, { kind: 'image' }>, index: number): HTMLElement {
  const img = state.frontmatter!.images.find((candidate) => candidate.id === block.id);
  return el(
    'div',
    { class: 'block block--image' },
    blockBar(index, 'Photo'),
    el(
      'div',
      { class: 'image-block__body' },
      img
        ? el('img', { src: img.src, class: 'image-block__img', loading: 'lazy' })
        : el('span', { class: 'badge badge--warn' }, `unknown image "${block.id}"`),
      img ? el('span', { class: 'muted' }, img.alt) : null,
    ),
  );
}

// Galleries that exist in frontmatter but appear nowhere in the document.
function orphanGalleries(): GalleryEntry[] {
  const placed = new Set(state.blocks.filter((b) => b.kind === 'gallery').map((b) => (b as { id: string }).id));
  return state.frontmatter!.galleries.filter((g) => !placed.has(g.id));
}

export function mountDocument(root: HTMLElement): void {
  const render = () => {
    if (shouldSkipRender(root)) return;
    for (const sortable of sortables) sortable.destroy();
    sortables = [];
    const fm = state.frontmatter;
    if (!fm) {
      root.replaceChildren(el('p', { class: 'muted' }, 'No post loaded.'));
      return;
    }

    const blockList = el(
      'div',
      { class: 'block-list' },
      inserter(0),
      ...state.blocks.map((block, index) => {
        const node =
          block.kind === 'text'
            ? textBlock(block, index)
            : block.kind === 'gallery'
              ? galleryBlock(block, index)
              : imageBlock(block, index);
        // "Insert below" controls live inside the block so there is an
        // insertion point between every pair of blocks.
        node.append(inserter(index + 1));
        return node;
      }),
    );

    sortables.push(
      Sortable.create(blockList, {
        animation: 150,
        handle: '.block__handle',
        draggable: '.block',
        onUpdate(evt) {
          update((s) => {
            s.blocks.splice(evt.newIndex!, 0, s.blocks.splice(evt.oldIndex!, 1)[0]);
          });
        },
      }),
    );

    const orphans = orphanGalleries();
    const issues = validate(blocksToBody(state.blocks), fm).filter(
      // Orphans get their own richer UI below; empty new galleries are obvious.
      (issue) => !issue.message.includes('is never placed'),
    );

    setChildren(
      root,
      blockList,
      orphans.length
        ? el(
            'div',
            { class: 'orphans' },
            el('h4', {}, 'Galleries not in the document'),
            ...orphans.map((gallery) =>
              el(
                'div',
                { class: 'orphans__row' },
                el('code', {}, gallery.id),
                el('span', { class: 'muted' }, `${gallery.title ?? 'untitled'} · ${gallery.imageIds.length} images`),
                el('span', { class: 'spacer' }),
                el(
                  'button',
                  {
                    class: 'btn btn--small',
                    onclick: () => insertBlock(state.blocks.length, { kind: 'gallery', id: gallery.id, modifier: null }),
                  },
                  'Add to end',
                ),
                el(
                  'button',
                  {
                    class: 'btn btn--danger btn--small',
                    onclick: () => {
                      if (!confirm(`Delete gallery "${gallery.id}"?`)) return;
                      update((s) => {
                        s.frontmatter!.galleries = s.frontmatter!.galleries.filter((g) => g.id !== gallery.id);
                      });
                    },
                  },
                  'Delete',
                ),
              ),
            ),
          )
        : null,
      issues.length
        ? el(
            'ul',
            { class: 'issues' },
            ...issues.map((issue) => el('li', { class: issue.level === 'error' ? 'issue issue--error' : 'issue' }, issue.message)),
          )
        : null,
    );
  };
  subscribe(render);
  render();
}
