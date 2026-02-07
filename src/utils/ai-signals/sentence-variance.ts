/**
 * Sentence variance signal for AI detection.
 * AI text typically has very uniform sentence lengths (stdDev < 5 words).
 */

import { tokenize, sentenceSplit } from '../text-analyzer.js';

export interface SentenceVarianceResult {
  score: number;
  stdDev: number;
  details: string;
}

export function detectSentenceVariance(sentences: string[]): SentenceVarianceResult {
  if (sentences.length === 0) {
    return { score: 0, stdDev: 0, details: 'No sentences provided.' };
  }

  if (sentences.length === 1) {
    return { score: 0, stdDev: 0, details: 'Only one sentence; variance cannot be determined.' };
  }

  const lengths = sentences.map(s => tokenize(s).length);
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variance = lengths.reduce((sum, len) => sum + (len - mean) ** 2, 0) / lengths.length;
  const stdDev = Math.sqrt(variance);

  // Map stdDev to a 0-100 score where 100 = likely AI (very uniform).
  // stdDev < 2  → score ~100 (extremely uniform, very AI-like)
  // stdDev >= 10 → score ~0   (high variance, human-like)
  const score = Math.round(Math.max(0, Math.min(100, 100 - (stdDev / 10) * 100)));

  let details: string;
  if (score >= 80) {
    details = `Very uniform sentence lengths (stdDev=${stdDev.toFixed(2)}). Strong AI signal.`;
  } else if (score >= 50) {
    details = `Moderately uniform sentence lengths (stdDev=${stdDev.toFixed(2)}). Possible AI signal.`;
  } else {
    details = `Varied sentence lengths (stdDev=${stdDev.toFixed(2)}). Appears human-written.`;
  }

  return { score, stdDev: parseFloat(stdDev.toFixed(2)), details };
}
