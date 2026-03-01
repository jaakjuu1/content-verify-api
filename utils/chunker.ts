/**
 * Splits text into overlapping chunks at sentence boundaries.
 */
export function chunkText(text: string, maxChars: number = 500): string[] {
  if (!text || text.trim().length === 0) {
    return [];
  }

  if (text.length <= maxChars) {
    return [text];
  }

  const overlap = 50;
  const sentences = text.match(/[^.!?]+[.!?]+[\s]*/g);

  // If no sentence boundaries found, fall back to hard splits
  if (!sentences) {
    const chunks: string[] = [];
    let start = 0;
    while (start < text.length) {
      chunks.push(text.slice(start, start + maxChars));
      start += maxChars - overlap;
    }
    return chunks;
  }

  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (current.length + sentence.length > maxChars && current.length > 0) {
      chunks.push(current);

      // Build overlap from the end of the current chunk
      const overlapText = current.slice(-overlap);
      current = overlapText + sentence;
    } else {
      current += sentence;
    }
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}
