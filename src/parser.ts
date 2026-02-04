/** Parse READING_ORDER.md to extract chapter list. */

export interface Chapter {
  index: number;
  title: string;
  filename: string;
}

/**
 * Parse READING_ORDER.md content and return an ordered list of chapters.
 *
 * Looks for the first markdown table with a "Filename" column.
 * Uses "Outline #" for display titles if available.
 * Stops parsing at sections containing "Superseded" or "Archived".
 */
export function parseReadingOrder(markdown: string): Chapter[] {
  const lines = markdown.split('\n');
  const chapters: Chapter[] = [];

  let filenameCol = -1;
  let outlineCol = -1;
  let inTable = false;
  let pastSeparator = false;
  let stopped = false;

  for (const line of lines) {
    if (stopped) break;

    const trimmed = line.trim();

    // Stop at superseded/archived sections
    if (/^#{1,3}\s+.*(superseded|archived)/i.test(trimmed)) {
      if (inTable && chapters.length > 0) {
        break;
      }
      stopped = true;
      continue;
    }

    // Detect table header row
    if (!inTable && trimmed.startsWith('|') && /filename/i.test(trimmed)) {
      const headers = trimmed
        .split('|')
        .map((h) => h.trim())
        .filter((h) => h.length > 0);

      filenameCol = headers.findIndex((h) => /^filename$/i.test(h));
      outlineCol = headers.findIndex((h) => /^outline\s*#?$/i.test(h));

      if (filenameCol >= 0) {
        inTable = true;
        pastSeparator = false;
      }
      continue;
    }

    // Skip separator row (|---|---|...)
    if (inTable && !pastSeparator && /^\|[\s\-:|]+\|$/.test(trimmed)) {
      pastSeparator = true;
      continue;
    }

    // Parse data rows
    if (inTable && pastSeparator && trimmed.startsWith('|')) {
      const cells = trimmed
        .split('|')
        .map((c) => c.trim())
        .filter((c) => c.length > 0);

      if (filenameCol >= cells.length) continue;

      const rawFilename = cells[filenameCol];
      // Extract filename from backticks: `filename.md`
      const fnMatch = rawFilename.match(/`([^`]+\.md)`/);
      if (!fnMatch) continue;

      const filename = fnMatch[1];

      // Build display title from outline column or filename
      let title = filename.replace(/\.md$/, '').replace(/_/g, ' ');
      if (outlineCol >= 0 && outlineCol < cells.length) {
        const outlineVal = cells[outlineCol].trim();
        if (outlineVal) {
          title = outlineVal;
        }
      }

      chapters.push({
        index: chapters.length,
        title,
        filename,
      });
    }

    // End of table
    if (inTable && pastSeparator && !trimmed.startsWith('|') && trimmed.length > 0) {
      // If we already found chapters, the table is done
      if (chapters.length > 0) break;
      // Otherwise reset and keep looking
      inTable = false;
      pastSeparator = false;
    }
  }

  if (chapters.length === 0) {
    throw new Error(
      'No chapters found in READING_ORDER.md. Expected a markdown table with a "Filename" column.'
    );
  }

  return chapters;
}
