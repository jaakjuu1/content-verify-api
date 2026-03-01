/**
 * Calculates cosine similarity between two embedding vectors.
 * Returns a value between 0 and 1.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same length');
  }

  if (a.length === 0) {
    throw new Error('Vectors must not be empty');
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  // Zero vector: no meaningful similarity
  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Calculates Jaccard similarity between two texts using word-level tokens.
 * Returns a value between 0 and 1.
 */
export function jaccardSimilarity(a: string, b: string): number {
  const tokenize = (text: string): Set<string> =>
    new Set(text.toLowerCase().split(/\s+/).filter(w => w.length > 0));

  const setA = tokenize(a);
  const setB = tokenize(b);

  if (setA.size === 0 && setB.size === 0) return 0;

  let intersection = 0;
  for (const word of setA) {
    if (setB.has(word)) intersection++;
  }

  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}
