import { el } from './dom';
import { state } from './store';

interface PickerOptions {
  title: string;
  multi: boolean;
  // Image ids to show as already used (not selectable again).
  exclude?: Set<string>;
  onPick: (ids: string[]) => void;
}

// Modal grid of the post's image library. Click to select (in click order),
// confirm to hand the ids back. Esc or backdrop click cancels.
export function openImagePicker(options: PickerOptions): void {
  const fm = state.frontmatter;
  if (!fm) return;
  if (fm.images.length === 0) {
    alert('No images in this post yet — add them in the Images section first.');
    return;
  }

  const selected: string[] = [];
  const exclude = options.exclude ?? new Set<string>();

  // Where is each image already used? (other galleries, placed in the text,
  // cover image) — shown as a badge so duplicates are a choice, not an accident.
  const usage = new Map<string, string[]>();
  const addUse = (id: string, place: string) => {
    const places = usage.get(id) ?? [];
    places.push(place);
    usage.set(id, places);
  };
  for (const gallery of fm.galleries) {
    for (const id of gallery.imageIds) addUse(id, gallery.title || gallery.id);
  }
  for (const block of state.blocks) {
    if (block.kind === 'image') addUse(block.id, 'in text');
  }
  for (const img of fm.images) {
    if (fm.coverImage && img.src === fm.coverImage) addUse(img.id, 'cover');
  }

  const close = () => {
    backdrop.remove();
    document.removeEventListener('keydown', onKey);
  };
  const confirmPick = () => {
    close();
    if (selected.length) options.onPick(selected);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close();
    if (event.key === 'Enter' && selected.length) confirmPick();
  };

  const countLabel = el('span', { class: 'muted' }, '');
  const confirmBtn = el(
    'button',
    { class: 'btn btn--primary', onclick: confirmPick },
    options.multi ? 'Add selected' : 'Choose',
  ) as HTMLButtonElement;

  const refreshFooter = () => {
    confirmBtn.disabled = selected.length === 0;
    countLabel.textContent = options.multi ? `${selected.length} selected` : '';
  };

  const grid = el(
    'div',
    { class: 'modal-grid' },
    ...fm.images.map((img) => {
      const used = exclude.has(img.id);
      const places = usage.get(img.id) ?? [];
      const whereLabel = places.length === 0 ? null : places.length === 1 ? places[0] : `${places.length} places`;
      const cell = el(
        'div',
        {
          class: `modal-thumb${used ? ' modal-thumb--used' : ''}`,
          title:
            `${img.id}${img.alt ? ` — ${img.alt}` : ''}` +
            (used ? ' (already in this gallery)' : places.length ? ` — already used: ${places.join(', ')}` : ''),
        },
        el('img', { src: img.src, loading: 'lazy' }),
        whereLabel && !used ? el('span', { class: 'modal-thumb__where' }, whereLabel) : null,
        img.hidden ? el('span', { class: 'badge badge--warn modal-thumb__flag' }, 'hidden') : null,
        el('span', { class: 'modal-thumb__check' }, '✓'),
      );
      if (!used) {
        cell.addEventListener('click', () => {
          const index = selected.indexOf(img.id);
          if (index !== -1) {
            selected.splice(index, 1);
            cell.classList.remove('modal-thumb--selected');
          } else {
            if (!options.multi) {
              selected.length = 0;
              grid.querySelectorAll('.modal-thumb--selected').forEach((n) => n.classList.remove('modal-thumb--selected'));
            }
            selected.push(img.id);
            cell.classList.add('modal-thumb--selected');
          }
          refreshFooter();
          if (!options.multi && selected.length) confirmPick();
        });
      }
      return cell;
    }),
  );

  const backdrop = el(
    'div',
    {
      class: 'modal-backdrop',
      onclick: (event: Event) => {
        if (event.target === backdrop) close();
      },
    },
    el(
      'div',
      { class: 'modal' },
      el('div', { class: 'modal__head' }, el('strong', {}, options.title), el('button', { class: 'btn btn--small', onclick: close }, '✕')),
      grid,
      el('div', { class: 'modal__foot' }, countLabel, el('span', { class: 'spacer' }), el('button', { class: 'btn', onclick: close }, 'Cancel'), confirmBtn),
    ),
  );

  refreshFooter();
  document.body.append(backdrop);
  document.addEventListener('keydown', onKey);
}
