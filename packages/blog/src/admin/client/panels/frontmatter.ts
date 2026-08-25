import { el, shouldSkipRender } from '../dom';
import { state, subscribe, update } from '../store';
import type { PostFrontmatter } from '../../types';
import { site } from '../../../site.config';

type StringField = {
  label: string;
  get: (fm: PostFrontmatter) => string;
  set: (fm: PostFrontmatter, value: string) => void;
  type?: string;
  /** Shown greyed out when the field is empty — use it to name the fallback. */
  placeholder?: string;
};

const FIELDS: StringField[] = [
  { label: 'Title', get: (fm) => fm.title, set: (fm, v) => (fm.title = v) },
  { label: 'Description', get: (fm) => fm.description, set: (fm, v) => (fm.description = v) },
  {
    // Left blank, the post inherits site.author — so the placeholder shows the
    // name that will actually be printed rather than a generic hint.
    label: 'Author',
    placeholder: site.author,
    get: (fm) => fm.author ?? '',
    set: (fm, v) => (fm.author = v.trim() || undefined),
  },
  { label: 'Publish date', type: 'date', get: (fm) => fm.publishDate, set: (fm, v) => (fm.publishDate = v) },
  {
    label: 'Reading time',
    get: (fm) => fm.readingTime ?? '',
    set: (fm, v) => (fm.readingTime = v || undefined),
  },
  {
    label: 'Tags (comma-separated)',
    get: (fm) => fm.tags.join(', '),
    set: (fm, v) =>
      (fm.tags = v
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)),
  },
  {
    label: 'Hero eyebrow',
    get: (fm) => fm.hero?.eyebrow ?? '',
    set: (fm, v) => (fm.hero = { ...fm.hero, eyebrow: v || undefined }),
  },
  {
    label: 'Hero summary',
    get: (fm) => fm.hero?.summary ?? '',
    set: (fm, v) => (fm.hero = { ...fm.hero, summary: v || undefined }),
  },
];

export function mountFrontmatter(root: HTMLElement): void {
  const render = () => {
    if (shouldSkipRender(root)) return;
    const fm = state.frontmatter;
    if (!fm) {
      root.replaceChildren(el('p', { class: 'muted' }, 'No post loaded.'));
      return;
    }
    root.replaceChildren(
      ...FIELDS.map((field) =>
        el(
          'label',
          { class: 'field' },
          el('span', {}, field.label),
          el('input', {
            type: field.type ?? 'text',
            value: field.get(fm),
            placeholder: field.placeholder,
            oninput: (event: Event) => {
              update((s) => field.set(s.frontmatter!, (event.target as HTMLInputElement).value));
            },
          }),
        ),
      ),
      el(
        'label',
        { class: 'field' },
        el('span', {}, 'Status'),
        el(
          'select',
          {
            onchange: (event: Event) => {
              update((s) => {
                s.frontmatter!.status = (event.target as HTMLSelectElement).value as PostFrontmatter['status'];
              });
            },
          },
          el('option', { value: 'draft', selected: fm.status === 'draft' }, 'draft'),
          el('option', { value: 'published', selected: fm.status === 'published' }, 'published'),
        ),
      ),
      el(
        'label',
        { class: 'field' },
        el('span', {}, 'Cover image'),
        el(
          'select',
          {
            onchange: (event: Event) => {
              update((s) => {
                s.frontmatter!.coverImage = (event.target as HTMLSelectElement).value || undefined;
              });
            },
          },
          el('option', { value: '', selected: !fm.coverImage }, '— none —'),
          ...fm.images.map((img) =>
            el('option', { value: img.src, selected: img.src === fm.coverImage }, `${img.id} (${img.src})`),
          ),
        ),
      ),
      el(
        'label',
        { class: 'field field--inline' },
        el('input', {
          type: 'checkbox',
          checked: fm.darkText ? '' : undefined,
          onchange: (event: Event) => {
            update((s) => {
              s.frontmatter!.darkText = (event.target as HTMLInputElement).checked || undefined;
            });
          },
        }),
        el('span', {}, 'Dark hero text'),
      ),
    );
  };
  subscribe(render);
  render();
}
