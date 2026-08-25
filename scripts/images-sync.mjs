#!/usr/bin/env node
import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';

const ROOT = process.cwd();
const RAW_ROOT = path.join(ROOT, 'assets', 'raw-images');
const DEST_ROOT = path.join(ROOT, 'packages', 'blog', 'public', 'images');
const MAX_WIDTH = 2048;
const QUALITY = 82;
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.tif', '.tiff', '.webp']);

const processed = new Set();
const touchedDirs = new Set();

async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

async function pathExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

const toPosix = (value) => value.split(path.sep).join('/');

async function processFile(inputPath, relativeSlugParts) {
  const ext = path.extname(inputPath).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return;
  }

  const fileName = path.basename(inputPath, ext);
  const destDir = path.join(DEST_ROOT, ...relativeSlugParts);
  await ensureDir(destDir);
  const destFile = path.join(destDir, `${fileName}.webp`);
  if (relativeSlugParts.length > 0) {
    touchedDirs.add(destDir);
  }

  const cleanupKey = path.relative(DEST_ROOT, destFile);
  processed.add(cleanupKey);

  const outputKey = toPosix(path.relative(ROOT, destFile));
  const destExists = await pathExists(destFile);
  const inputStat = await fs.stat(inputPath);

  if (destExists) {
    const destStat = await fs.stat(destFile);
    if (destStat.mtimeMs >= inputStat.mtimeMs) {
      console.log(`• up-to-date ${outputKey}`);
      return;
    }
  }

  const image = sharp(inputPath).rotate();
  const metadata = await image.metadata();

  const resizeNeeded = metadata.width && metadata.width > MAX_WIDTH;
  const pipeline = resizeNeeded ? image.resize({ width: MAX_WIDTH, withoutEnlargement: true }) : image;

  await pipeline.webp({ quality: QUALITY, effort: 4 }).toFile(destFile);
  console.log(`✓ ${outputKey}`);
}

async function walk(currentDir, relativeParts = []) {
  if (relativeParts.length > 0) {
    touchedDirs.add(path.join(DEST_ROOT, ...relativeParts));
  }

  const entries = await fs.readdir(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const entryPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      await walk(entryPath, [...relativeParts, entry.name]);
      continue;
    }
    await processFile(entryPath, relativeParts);
  }
}

async function cleanupDirectory(targetDir) {
  const entries = await fs.readdir(targetDir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const entryPath = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      await cleanupDirectory(entryPath);
      const remaining = await fs.readdir(entryPath).catch(() => []);
      if (remaining.length === 0) {
        await fs.rmdir(entryPath);
      }
      continue;
    }
    const relative = path.relative(DEST_ROOT, entryPath);
    if (!processed.has(relative)) {
      await fs.unlink(entryPath);
      console.log(`🗑 removed stale file ${path.join('packages', 'blog', 'public', 'images', relative)}`);
    }
  }
}

async function main() {
  if (!(await pathExists(RAW_ROOT))) {
    console.log('No raw images found. Add files to assets/raw-images/ and rerun this script.');
    return;
  }

  await ensureDir(DEST_ROOT);
  await walk(RAW_ROOT);

  if (processed.size === 0) {
    console.log('No images processed. Ensure files have supported extensions.');
  }

  for (const dirPath of touchedDirs) {
    await cleanupDirectory(dirPath);
  }
}

main().catch((error) => {
  console.error('Image sync failed:', error);
  process.exit(1);
});
