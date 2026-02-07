/**
 * Perplexity proxy signal for AI detection.
 * Estimates perplexity without an actual LLM by measuring unusual word
 * combinations via bigram frequency. Rare bigrams suggest more creative,
 * human-like writing. AI text tends to use common, predictable bigrams.
 * Score: 0 = human-like (rare bigrams), 100 = AI-like (common bigrams).
 */

import { tokenize } from '../text-analyzer.js';

export interface PerplexityProxyResult {
  score: number;
  avgBigramRarity: number;
  details: string;
}

/**
 * Build a frequency map of bigrams from the text itself.
 * Returns each bigram's count.
 */
function buildBigramFrequencies(words: string[]): Map<string, number> {
  const freq = new Map<string, number>();
  for (let i = 0; i < words.length - 1; i++) {
    const bigram = `${words[i]} ${words[i + 1]}`;
    freq.set(bigram, (freq.get(bigram) ?? 0) + 1);
  }
  return freq;
}

/**
 * Compute average bigram rarity.
 * Rarity of a bigram = 1 / count — bigrams appearing once are maximally rare (1.0),
 * bigrams appearing many times are common (approaching 0).
 * Average rarity across all bigram occurrences gives an overall measure.
 */
function computeAvgBigramRarity(words: string[]): number {
  const freq = buildBigramFrequencies(words);
  const bigramCount = words.length - 1;
  if (bigramCount === 0) return 0;

  let totalRarity = 0;
  for (let i = 0; i < words.length - 1; i++) {
    const bigram = `${words[i]} ${words[i + 1]}`;
    const count = freq.get(bigram)!;
    totalRarity += 1 / count;
  }

  return totalRarity / bigramCount;
}

export function detectPerplexityProxy(text: string): PerplexityProxyResult {
  const words = tokenize(text).map(w => w.toLowerCase());

  if (words.length < 10) {
    return { score: 0, avgBigramRarity: 0, details: 'Not enough words for perplexity proxy analysis.' };
  }

  const avgBigramRarity = computeAvgBigramRarity(words);

  // avgBigramRarity ranges from ~0.3 (very repetitive/predictable) to 1.0 (all unique bigrams).
  // Human text tends to have higher rarity (more unique combinations).
  // AI text tends to have lower rarity (more repeated, predictable patterns).
  //
  // Scoring: lower rarity → higher AI score.
  // rarity >= 0.95 → score ~0 (very human-like, diverse bigrams)
  // rarity <= 0.50 → score ~100 (very AI-like, repetitive bigrams)
  const LOW_RARITY = 0.50;
  const HIGH_RARITY = 0.95;

  const score = Math.round(
    Math.max(0, Math.min(100, ((HIGH_RARITY - avgBigramRarity) / (HIGH_RARITY - LOW_RARITY)) * 100))
  );

  let details: string;
  if (score >= 80) {
    details = `Low bigram rarity (avg=${avgBigramRarity.toFixed(3)}). Predictable word combinations suggest AI.`;
  } else if (score >= 50) {
    details = `Moderate bigram rarity (avg=${avgBigramRarity.toFixed(3)}). Somewhat predictable patterns.`;
  } else {
    details = `High bigram rarity (avg=${avgBigramRarity.toFixed(3)}). Diverse word combinations suggest human writing.`;
  }

  return {
    score,
    avgBigramRarity: parseFloat(avgBigramRarity.toFixed(4)),
    details,
  };
}
