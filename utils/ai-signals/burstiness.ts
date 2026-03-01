/**
 * Burstiness signal for AI detection.
 * Measures variation in complexity across text chunks.
 * High variance = human (bursty writing). Low variance = AI (uniform complexity).
 */

import { tokenize } from '../text-analyzer.js';

export interface BurstinessResult {
  score: number;
  variance: number;
  details: string;
}

function windowComplexity(sentences: string[]): number {
  const words = sentences.flatMap(s => tokenize(s));
  if (words.length === 0) return 0;
  const avgWordLength = words.reduce((sum, w) => sum + w.length, 0) / words.length;
  const avgSentenceLength = words.length / sentences.length;
  return avgWordLength * avgSentenceLength;
}

export function detectBurstiness(sentences: string[]): BurstinessResult {
  if (sentences.length === 0) {
    return { score: 0, variance: 0, details: 'No sentences provided.' };
  }

  const windowSize = 5;

  if (sentences.length < windowSize * 2) {
    return { score: 0, variance: 0, details: 'Not enough sentences for burstiness analysis.' };
  }

  const complexities: number[] = [];
  for (let i = 0; i <= sentences.length - windowSize; i++) {
    const window = sentences.slice(i, i + windowSize);
    complexities.push(windowComplexity(window));
  }

  const mean = complexities.reduce((a, b) => a + b, 0) / complexities.length;
  const variance = complexities.reduce((sum, c) => sum + (c - mean) ** 2, 0) / complexities.length;

  // Map variance to a 0-100 score where 100 = likely AI (very uniform complexity).
  // variance < 5   → score ~100 (extremely uniform, AI-like)
  // variance >= 50  → score ~0   (high variance, human-like / bursty)
  const score = Math.round(Math.max(0, Math.min(100, 100 - (variance / 50) * 100)));

  let details: string;
  if (score >= 80) {
    details = `Very uniform complexity across windows (variance=${variance.toFixed(2)}). Strong AI signal.`;
  } else if (score >= 50) {
    details = `Moderately uniform complexity (variance=${variance.toFixed(2)}). Possible AI signal.`;
  } else {
    details = `High complexity variance (variance=${variance.toFixed(2)}). Appears human-written (bursty).`;
  }

  return { score, variance: parseFloat(variance.toFixed(2)), details };
}
