import { bodyToBlocks } from '../../lib/markers';
import { createPost, fetchDiskImages, fetchPost, fetchPosts } from '../api';
import { el } from '../dom';
import { swapPreview } from '../preview';
import { imageDir, markSaved, state, subscribe, update } from '../store';

async function refreshDiskImages(): Promise<void> {
  const dir = imageDir();
  const diskImages = dir ? await fetchDiskImages(dir).catch(() => []) : [];
  update((s) => {
    s.diskImages = diskImages;
  });
}

export async function loadPost(slug: string): Promise<void> {
  if (state.dirty && !confirm('Discard unsaved changes?')) return;
  const payload = await fetchPost(slug);
  history.replaceState(null, '', `#${slug}`);
  update((s) => {
    s.slug = slug;
    s.frontmatter = payload.frontmatter;
    s.blocks = bodyToBlocks(payload.body);
    s.mtimeMs = payload.mtimeMs;
    s.previewMissing = false;
    s.statusMessage = `Editing ${slug}`;
  });
  markSaved();
  update();
  await refreshDiskImages();
  await probePreview(slug);
}

// The content layer takes a moment to register a freshly created .md, so the
// iframe's first load can land on the dev 404 page — which never recovers on
// its own. Watch what the iframe actually shows (same-origin) and keep
// reloading until the real post is up.
function previewShows404(): boolean {
  const iframe = document.getElementById('preview-frame') as HTMLIFrameElement | null;
  const doc = iframe?.contentDocument;
  if (!doc) return false;
  return doc.readyState !== 'complete' || doc.title.includes('404');
}

async function probePreview(slug: string): Promise<void> {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (state.slug !== slug) return;
    const res = await fetch(`/blog/${slug}`, { method: 'HEAD' }).catch(() => null);
    if (res?.ok && !previewShows404()) {
      if (state.previewMissing) {
        update((s) => {
          s.previewMissing = false;
        });
      }
      return;
    }
    if (res?.ok) swapPreview();
    if (attempt === 3 && !state.previewMissing) {
      update((s) => {
        s.previewMissing = true;
      });
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}

async function onNewPost(): Promise<void> {
  const slug = prompt('Slug for the new post (lowercase letters, digits, hyphens):')?.trim();
  if (!slug) return;
  if (!/^[a-z0-9-]+$/.test(slug)) {
    alert('Slug must match ^[a-z0-9-]+$');
    return;
  }
  try {
    await createPost(slug, '');
    const posts = await fetchPosts();
    update((s) => {
      s.posts = posts;
    });
    await loadPost(slug);
  } catch (err) {
    alert(`Could not create post: ${(err as Error).message}`);
  }
}

export function mountPostPicker(root: HTMLElement): void {
  const render = () => {
    root.replaceChildren(
      el(
        'select',
        {
          class: 'picker-select',
          onchange: (event: Event) => {
            const slug = (event.target as HTMLSelectElement).value;
            if (slug) void loadPost(slug);
          },
        },
        el('option', { value: '', selected: state.slug === null }, '— pick a post —'),
        ...state.posts.map((post) =>
          el(
            'option',
            { value: post.slug, selected: post.slug === state.slug },
            `${post.title}${post.status === 'draft' ? ' (draft)' : ''}`,
          ),
        ),
      ),
      el('button', { class: 'btn', onclick: () => void onNewPost() }, 'New post'),
    );
  };
  subscribe(render);
  void fetchPosts().then((posts) => {
    update((s) => {
      s.posts = posts;
    });
    // Restore the post named in the URL hash (survives page reloads).
    const fromHash = location.hash.slice(1);
    if (fromHash && posts.some((post) => post.slug === fromHash)) {
      void loadPost(fromHash);
    }
  });
  render();
}
