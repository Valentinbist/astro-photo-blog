import type { APIRoute } from 'astro';
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { errorResponse, findRepoRoot, jsonResponse } from '../lib/paths';

export const prerender = false;

export const POST: APIRoute = () => {
  return new Promise((resolve) => {
    try {
      const repoRoot = findRepoRoot();
      execFile(
        process.execPath,
        [join(repoRoot, 'scripts', 'images-sync.mjs')],
        { cwd: repoRoot, timeout: 120_000 },
        (error, stdout, stderr) => {
          resolve(jsonResponse({ ok: !error, stdout, stderr: error ? `${stderr}\n${error.message}` : stderr }));
        },
      );
    } catch (err) {
      resolve(errorResponse(err));
    }
  });
};
