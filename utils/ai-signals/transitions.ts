/**
 * Transition word overuse signal for AI detection.
 * AI text tends to overuse transition words like "however", "therefore",
 * "furthermore", "additionally", "moreover", "consequently".
 * Score based on transition word rate compared to baseline human frequency.
 */

import { tokenize } from '../text-analyzer.js';

export interface TransitionResult {
  score: number;
  transitionCount: number;
  transitionRate: number;
  flaggedWords: string[];
  details: string;
}

const TRANSITION_WORDS = new Set([
  'however',
  'therefore',
  'furthermore',
  'additionally',
  'moreover',
  'consequently',
  'nevertheless',
  'nonetheless',
  'accordingly',
  'subsequently',
  'conversely',
  'alternatively',
  'meanwhile',
  'henceforth',
  'likewise',
  'similarly',
  'specifically',
  'notably',
  'significantly',
  'ultimately',
]);

// Baseline: human writing uses transition words ~1-2% of the time.
// AI writing often pushes this to 3-6%+.
const BASELINE_RATE = 0.015;
const HIGH_RATE = 0.05;

export function detectTransitionOveruse(text: string): TransitionResult {
  const words = tokenize(text).map(w => w.toLowerCase());

  if (words.length < 10) {
    return { score: 0, transitionCount: 0, transitionRate: 0, flaggedWords: [], details: 'Not enough words for transition analysis.' };
  }

  const flaggedWords: string[] = [];
  let transitionCount = 0;

  for (const word of words) {
    if (TRANSITION_WORDS.has(word)) {
      transitionCount++;
      if (!flaggedWords.includes(word)) {
        flaggedWords.push(word);
      }
    }
  }

  const transitionRate = transitionCount / words.length;

  // Map rate to 0-100 score.
  // rate <= BASELINE_RATE → score ~0 (normal human usage)
  // rate >= HIGH_RATE → score ~100 (heavy AI-like usage)
  const score = Math.round(Math.max(0, Math.min(100, ((transitionRate - BASELINE_RATE) / (HIGH_RATE - BASELINE_RATE)) * 100)));

  let details: string;
  if (score >= 80) {
    details = `High transition word usage (rate=${transitionRate.toFixed(3)}). Strong AI signal.`;
  } else if (score >= 50) {
    details = `Moderate transition word usage (rate=${transitionRate.toFixed(3)}). Possible AI signal.`;
  } else {
    details = `Low transition word usage (rate=${transitionRate.toFixed(3)}). Appears human-written.`;
  }

  return {
    score,
    transitionCount,
    transitionRate: parseFloat(transitionRate.toFixed(4)),
    flaggedWords,
    details,
  };
}
