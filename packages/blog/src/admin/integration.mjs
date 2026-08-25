// Dev-only admin editor. Routes are injected only for `astro dev`,
// so `astro build` never sees them and the static build stays clean.
export default function blogAdmin() {
  return {
    name: 'blog-admin-dev',
    hooks: {
      'astro:config:setup': ({ command, injectRoute }) => {
        if (command !== 'dev') return;
        injectRoute({ pattern: '/admin', entrypoint: './src/admin/pages/admin.astro' });
        injectRoute({ pattern: '/api/admin/posts', entrypoint: './src/admin/api/posts.ts' });
        injectRoute({ pattern: '/api/admin/posts/[slug]', entrypoint: './src/admin/api/post.ts' });
        injectRoute({ pattern: '/api/admin/images/[dir]', entrypoint: './src/admin/api/images.ts' });
        injectRoute({ pattern: '/api/admin/images-sync', entrypoint: './src/admin/api/images-sync.ts' });
      },
    },
  };
}
