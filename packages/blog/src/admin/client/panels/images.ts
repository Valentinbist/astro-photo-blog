import { fetchDiskImages, runImagesSync } from '../api';
import { el, setChildren, shouldSkipRender } from '../dom';
import { imageDir, setStatus, state, subscribe, update } from '../store';
import type { ImageEntry } from '../../types';

function slugifyBasename(file: string): string {
  return file
    .replace(/\.webp$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function generateId(file: string): string {
  const base = `${state.slug}-${slugifyBasename(file)}`;
  const taken = new Set(state.frontmatter!.images.map((img) => img.id));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

function buildEntry(src: string, file: string): ImageEntry {
  return {
    id: generateId(file),
    src,
    // Prefilled so saves pass the required-alt check; improve it in the row.
    alt: slugifyBasename(file).replace(/-/g, ' '),
    tags: [],
    gallery: 'unassigned',
  };
}

function addImage(src: string, file: string): void {
  update((s) => {
    s.frontmatter!.images.push(buildEntry(src, file));
  });
}

async function onSync(outputEl: HTMLElement): Promise<void> {
  const overlay = el(
    'div',
    { class: 'busy-overlay' },
    el('div', { class: 'busy-box' }, el('span', { class: 'spinner' }), 'Converting images…'),
  );
  document.body.append(overlay);
  setStatus('Running images:sync…');
  try {
    const result = await runImagesSync();
    const dir = imageDir();
    const diskImages = dir ? await fetchDiskImages(dir) : [];
    update((s) => {
      s.diskImages = diskImages;
      // Everything new on disk goes straight into the post's library.
      const tracked = new Set(s.frontmatter!.images.map((img) => img.src));
      const fresh = diskImages.filter((d) => !tracked.has(d.src));
      for (const d of fresh) s.frontmatter!.images.push(buildEntry(d.src, d.file));
      s.statusMessage = !result.ok
        ? 'images:sync reported errors — see output.'
        : fresh.length
          ? `images:sync done — added ${fresh.length} new image${fresh.length === 1 ? '' : 's'}.`
          : 'images:sync done — nothing new.';
    });
    if (!result.ok || result.stderr.trim()) {
      outputEl.textContent = [result.stdout, result.stderr].filter(Boolean).join('\n').trim() || '(no output)';
      outputEl.hidden = false;
    } else {
      outputEl.hidden = true;
    }
  } catch (err) {
    setStatus(`images:sync failed: ${(err as Error).message}`);
  } finally {
    overlay.remove();
  }
}

function textInput(
  value: string,
  placeholder: string,
  onInput: (value: string) => void,
  className = '',
): HTMLInputElement {
  return el('input', {
    type: 'text',
    class: className,
    value,
    placeholder,
    oninput: (event: Event) => onInput((event.target as HTMLInputElement).value),
  });
}

function imageRow(img: ImageEntry, onDisk: boolean): HTMLElement {
  const mutate = (fn: (target: ImageEntry) => void) => {
    update((s) => {
      const target = s.frontmatter!.images.find((candidate) => candidate.id === img.id);
      if (target) fn(target);
    });
  };
  return el(
    'div',
    { class: 'image-row', 'data-image-id': img.id },
    el('img', { src: img.src, class: 'thumb', loading: 'lazy' }),
    el(
      'div',
      { class: 'image-row__fields' },
      el(
        'div',
        { class: 'image-row__head' },
        el('code', {}, img.id),
        el('span', { class: 'badge' }, img.gallery),
        onDisk ? null : el('span', { class: 'badge badge--warn', title: img.src }, 'file missing'),
        img.alt.trim() ? null : el('span', { class: 'badge badge--warn' }, 'alt missing'),
        el(
          'label',
          { class: 'inline-check' },
          el('input', {
            type: 'checkbox',
            checked: img.hidden === true,
            onchange: (event: Event) => mutate((t) => (t.hidden = (event.target as HTMLInputElement).checked || undefined)),
          }),
          'hidden',
        ),
        el(
          'label',
          { class: 'inline-check' },
          el('input', {
            type: 'checkbox',
            checked: img.featured === true,
            onchange: (event: Event) => mutate((t) => (t.featured = (event.target as HTMLInputElement).checked || undefined)),
          }),
          'featured',
        ),
        el(
          'button',
          {
            class: 'btn btn--danger btn--small',
            onclick: () => {
              if (!confirm(`Remove image entry "${img.id}"? (The file stays on disk.)`)) return;
              update((s) => {
                s.frontmatter!.images = s.frontmatter!.images.filter((candidate) => candidate.id !== img.id);
                for (const gallery of s.frontmatter!.galleries) {
                  gallery.imageIds = gallery.imageIds.filter((id) => id !== img.id);
                }
              });
            },
          },
          '✕',
        ),
      ),
      textInput(img.alt, 'Alt text (required)', (v) => mutate((t) => (t.alt = v))),
      el(
        'div',
        { class: 'image-row__pair' },
        textInput(img.caption ?? '', 'Caption', (v) => mutate((t) => (t.caption = v || undefined))),
        textInput(img.tags.join(', '), 'Tags', (v) =>
          mutate(
            (t) =>
              (t.tags = v
                .split(',')
                .map((tag) => tag.trim())
                .filter(Boolean)),
          ),
        ),
        textInput(img.credit ?? '', 'Credit', (v) => mutate((t) => (t.credit = v || undefined))),
      ),
    ),
  );
}

export function mountImages(root: HTMLElement): void {
  const syncOutput = el('pre', { class: 'sync-output', hidden: true });
  const render = () => {
    if (shouldSkipRender(root)) return;
    const fm = state.frontmatter;
    if (!fm) {
      root.replaceChildren(el('p', { class: 'muted' }, 'No post loaded.'));
      return;
    }
    const trackedSrcs = new Set(fm.images.map((img) => img.src));
    const diskBySrc = new Map(state.diskImages.map((d) => [d.src, d]));
    const untracked = state.diskImages.filter((d) => !trackedSrcs.has(d.src));

    setChildren(
      root,
      el(
        'div',
        { class: 'panel-toolbar' },
        el('button', { class: 'btn', onclick: () => void onSync(syncOutput) }, 'Run images:sync'),
        el(
          'span',
          { class: 'muted' },
          `dir: /images/${imageDir() ?? '?'} — drop raw files in assets/raw-images/${imageDir() ?? '<slug>'}/`,
        ),
      ),
      syncOutput,
      ...fm.images.map((img) => imageRow(img, diskBySrc.has(img.src))),
      untracked.length
        ? el(
            'div',
            { class: 'untracked' },
            el(
              'div',
              { class: 'untracked__head' },
              el('h4', {}, `On disk but not in the post (${untracked.length})`),
              el(
                'button',
                {
                  class: 'btn btn--small',
                  onclick: () => {
                    update((s) => {
                      // buildEntry reads the growing images array, so ids
                      // stay unique across the batch.
                      for (const d of untracked) s.frontmatter!.images.push(buildEntry(d.src, d.file));
                    });
                  },
                },
                `Add all ${untracked.length}`,
              ),
            ),
            ...untracked.map((d) =>
              el(
                'div',
                { class: 'image-row image-row--untracked' },
                el('img', { src: d.src, class: 'thumb', loading: 'lazy' }),
                el('code', {}, d.file),
                el('button', { class: 'btn btn--small', onclick: () => addImage(d.src, d.file) }, 'Add'),
              ),
            ),
          )
        : null,
    );
  };
  subscribe(render);
  render();
}
