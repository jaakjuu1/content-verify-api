/**
 * Text analysis utilities: tokenization, sentence splitting, and statistics.
 */

export function tokenize(text: string): string[] {
  if (!text || text.trim().length === 0) {
    return [];
  }
  return text.match(/\b[a-zA-Z0-9']+\b/g) ?? [];
}

export function sentenceSplit(text: string): string[] {
  if (!text || text.trim().length === 0) {
    return [];
  }
  const sentences = text.match(/[^.!?]+[.!?]+/g);
  if (!sentences) {
    // No sentence-ending punctuation found — return the whole text trimmed as one sentence
    const trimmed = text.trim();
    return trimmed.length > 0 ? [trimmed] : [];
  }
  return sentences.map(s => s.trim());
}

export interface TextStats {
  wordCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  uniqueWords: number;
}

export function getStats(text: string): TextStats {
  const words = tokenize(text);
  const sentences = sentenceSplit(text);

  return {
    wordCount: words.length,
    sentenceCount: sentences.length,
    avgSentenceLength: sentences.length > 0 ? words.length / sentences.length : 0,
    uniqueWords: new Set(words.map(w => w.toLowerCase())).size,
  };
}
