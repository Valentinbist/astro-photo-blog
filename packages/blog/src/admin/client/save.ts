import { blocksToBody, bodyToBlocks } from '../lib/markers';
import { savePost, fetchPost } from './api';
import { markSaved, setStatus, state, update } from './store';

let saving = false;
let autoTimer: number | undefined;

export async function save(): Promise<void> {
  if (!state.slug || !state.frontmatter || saving) return;
  saving = true;
  setStatus('Saving…');
  try {
    const result = await savePost(state.slug, state.frontmatter, blocksToBody(state.blocks), state.mtimeMs);
    update((s) => {
      s.mtimeMs = result.mtimeMs;
      // Server applies the primary-gallery rule; take its version.
      s.frontmatter = result.frontmatter;
      s.statusMessage = `Saved ${new Date().toLocaleTimeString()}`;
    });
    markSaved();
    update();
    // No explicit preview refresh needed: the content-layer sync notifies the
    // iframe's vetoed Vite client, which asks preview.ts for a buffer swap.
  } catch (err) {
    const status = (err as Error & { status?: number }).status;
    if (status === 409) {
      const reload = confirm(
        'The file changed on disk since it was loaded.\n\nOK = discard your admin changes and reload from disk.\nCancel = keep editing (save again to overwrite).',
      );
      if (reload && state.slug) {
        const payload = await fetchPost(state.slug);
        update((s) => {
          s.frontmatter = payload.frontmatter;
          s.blocks = bodyToBlocks(payload.body);
          s.mtimeMs = payload.mtimeMs;
          s.statusMessage = 'Reloaded from disk.';
        });
        markSaved();
        update();
      } else {
        update((s) => {
          s.mtimeMs = Date.now();
          s.statusMessage = 'Kept your version — save again to overwrite the file.';
        });
      }
      return;
    }
    setStatus(`Save failed: ${(err as Error).message}`);
  } finally {
    saving = false;
  }
}

// Live mode: debounce-save shortly after the last change; the save itself
// then reloads the preview.
export function scheduleAutoSave(): void {
  if (autoTimer !== undefined) clearTimeout(autoTimer);
  autoTimer = window.setTimeout(() => {
    autoTimer = undefined;
    if (state.dirty && !saving) void save();
  }, 1000);
}

export function initSaveShortcuts(): void {
  window.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 's') {
      event.preventDefault();
      void save();
    }
  });
  window.addEventListener('beforeunload', (event) => {
    if (state.dirty) event.preventDefault();
  });
}
