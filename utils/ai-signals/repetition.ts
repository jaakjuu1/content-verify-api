/**
 * Repetition signal for AI detection.
 * Detects repeated n-grams (2-4 words). AI often repeats phrases like
 * "it is important to note", "in conclusion".
 * Score based on repeated n-grams / total n-grams ratio.
 */

import { tokenize } from '../text-analyzer.js';

export interface RepetitionResult {
  score: number;
  repeatedPhrases: string[];
  repetitionRate: number;
  details: string;
}

function extractNgrams(words: string[], n: number): Map<string, number> {
  const ngrams = new Map<string, number>();
  for (let i = 0; i <= words.length - n; i++) {
    const ngram = words.slice(i, i + n).join(' ');
    ngrams.set(ngram, (ngrams.get(ngram) ?? 0) + 1);
  }
  return ngrams;
}

export function detectRepetition(text: string): RepetitionResult {
  const words = tokenize(text).map(w => w.toLowerCase());

  if (words.length < 4) {
    return { score: 0, repeatedPhrases: [], repetitionRate: 0, details: 'Not enough words for repetition analysis.' };
  }

  let totalNgrams = 0;
  let repeatedNgramCount = 0;
  const repeatedPhrases: string[] = [];

  for (let n = 2; n <= 4; n++) {
    if (words.length < n) continue;
    const ngrams = extractNgrams(words, n);
    const ngramCount = words.length - n + 1;
    totalNgrams += ngramCount;

    for (const [phrase, count] of ngrams) {
      if (count > 1) {
        repeatedNgramCount += count;
        repeatedPhrases.push(phrase);
      }
    }
  }

  const repetitionRate = totalNgrams > 0 ? repeatedNgramCount / totalNgrams : 0;

  // Map repetition rate to 0-100 score where 100 = likely AI (high repetition).
  // rate < 0.05 → score ~0 (very little repetition, human-like)
  // rate >= 0.40 → score ~100 (heavy repetition, AI-like)
  const score = Math.round(Math.max(0, Math.min(100, ((repetitionRate - 0.05) / 0.35) * 100)));

  // Sort by length descending (longer phrases are more significant), deduplicate
  const uniquePhrases = [...new Set(repeatedPhrases)].sort((a, b) => b.split(' ').length - a.split(' ').length);

  let details: string;
  if (score >= 80) {
    details = `High n-gram repetition (rate=${repetitionRate.toFixed(2)}). Strong AI signal.`;
  } else if (score >= 50) {
    details = `Moderate n-gram repetition (rate=${repetitionRate.toFixed(2)}). Possible AI signal.`;
  } else {
    details = `Low n-gram repetition (rate=${repetitionRate.toFixed(2)}). Appears human-written.`;
  }

  return {
    score,
    repeatedPhrases: uniquePhrases,
    repetitionRate: parseFloat(repetitionRate.toFixed(4)),
    details,
  };
}
