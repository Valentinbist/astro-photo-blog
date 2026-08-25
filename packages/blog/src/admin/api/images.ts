import type { APIRoute } from 'astro';
import { existsSync, readdirSync } from 'node:fs';
import { errorResponse, imagesDirPath, jsonResponse } from '../lib/paths';
import type { DiskImage } from '../types';

export const prerender = false;

export const GET: APIRoute = ({ params }) => {
  try {
    const dir = params.dir ?? '';
    const dirPath = imagesDirPath(dir);
    if (!existsSync(dirPath)) return jsonResponse([]);
    const images: DiskImage[] = readdirSync(dirPath)
      .filter((file) => file.endsWith('.webp'))
      .sort()
      .map((file) => ({ file, src: `/images/${dir}/${file}` }));
    return jsonResponse(images);
  } catch (err) {
    return errorResponse(err);
  }
};
