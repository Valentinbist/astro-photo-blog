// Grid tracks sized with fr factors summing to less than 1 only take that
// fraction of the free space (e.g. a lone portrait at 0.67fr fills 67% of the
// row), so normalize each row's aspects to sum to 1 before emitting fr values.
export function buildRowColumns(aspects: number[]): string {
  const total = aspects.reduce((sum, aspect) => sum + aspect, 0);
  return aspects.map((aspect) => `${(aspect / total).toFixed(4)}fr`).join(' ');
}

export function buildFullGalleryRows<T>(images: T[], maxPerRow = 4): T[][] {
  if (!Array.isArray(images) || images.length === 0) {
    return [];
  }

  const safeMaxPerRow = Math.max(1, Math.min(maxPerRow, images.length));
  const idealColumns = chooseColumnCount(images.length, safeMaxPerRow);
  const rowCount = Math.max(1, Math.ceil(images.length / idealColumns));
  const baseRowSize = Math.floor(images.length / rowCount);
  const rowsWithExtraItem = images.length % rowCount;

  const rows: T[][] = [];
  let cursor = 0;

  for (let i = 0; i < rowCount; i++) {
    const extra = i < rowsWithExtraItem ? 1 : 0;
    const rowSize = Math.min(baseRowSize + extra, safeMaxPerRow);
    rows.push(images.slice(cursor, cursor + rowSize));
    cursor += rowSize;
  }

  return rows;
}

function chooseColumnCount(imageCount: number, maxPerRow: number) {
  let bestColumns = 1;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestRowCount = imageCount;

  for (let columns = 1; columns <= maxPerRow; columns++) {
    const rows = Math.ceil(imageCount / columns);
    const emptySlots = rows * columns - imageCount;
    const balance = Math.abs(columns - rows);
    const score = rows * 6 + emptySlots * 8 + balance * 2 - columns * 1.5;

    if (
      score < bestScore ||
      (score === bestScore && rows < bestRowCount) ||
      (score === bestScore && rows === bestRowCount && columns > bestColumns)
    ) {
      bestScore = score;
      bestColumns = columns;
      bestRowCount = rows;
    }
  }

  return Math.max(1, bestColumns);
}
