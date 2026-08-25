import { el, setChildren } from './dom';
import { initSaveShortcuts, save, scheduleAutoSave } from './save';
import { mountPreview, swapPreview } from './preview';
import { state, subscribe, update } from './store';

// Saving a post makes Astro's content layer resync, which broadcasts a
// full-page reload to every Vite client — including this admin page, wiping
// its state. Throwing from the handler is the documented way to veto it.
// (The preview iframe gets its own veto injected in preview.ts and is
// updated via a flicker-free buffer swap instead.)
if (import.meta.hot) {
  import.meta.hot.on('vite:beforeFullReload', () => {
    throw '(admin) vetoed full reload to keep editor state';
  });
}
import { mountDocument } from './panels/document';
import { mountFrontmatter } from './panels/frontmatter';
import { mountImages } from './panels/images';
import { mountPostPicker } from './panels/post-picker';

function mountStatusBar(root: HTMLElement): void {
  const render = () => {
    setChildren(
      root,
      el('span', { class: state.dirty ? 'dot dot--dirty' : 'dot' }),
      el('span', { class: 'status-message' }, state.statusMessage),
      state.previewMissing
        ? el(
            'span',
            { class: 'badge badge--warn' },
            'Preview not ready yet — the dev server is still registering the post. It will appear automatically.',
          )
        : null,
      el('span', { class: 'spacer' }),
      el(
        'label',
        { class: 'inline-check', title: 'Auto-save and refresh the preview shortly after each change' },
        el('input', {
          type: 'checkbox',
          checked: state.live,
          onchange: (event: Event) => {
            update((s) => {
              s.live = (event.target as HTMLInputElement).checked;
            });
          },
        }),
        'Live preview',
      ),
      el(
        'button',
        {
          class: 'btn',
          title: 'Saves pending changes, then refreshes the preview',
          // The preview renders the file on disk — unsaved edits are invisible
          // to it, so a bare refresh would look like a no-op.
          onclick: () => (state.dirty ? void save() : swapPreview()),
        },
        'Refresh preview',
      ),
      el(
        'button',
        { class: 'btn btn--primary', disabled: !state.dirty || undefined, onclick: () => void save() },
        'Save (⌘S)',
      ),
    );
  };
  subscribe(render);
  render();
}

mountPostPicker(document.getElementById('panel-picker')!);
mountStatusBar(document.getElementById('status-bar')!);
mountFrontmatter(document.getElementById('panel-frontmatter')!);
mountImages(document.getElementById('panel-images')!);
mountDocument(document.getElementById('panel-document')!);
mountPreview(document.getElementById('preview-pane')!);
initSaveShortcuts();
subscribe(() => {
  if (state.live && state.dirty) scheduleAutoSave();
});
