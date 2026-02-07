/**
 * AI Detection service (v2)
 * Multi-signal detection combining statistical analysis, perplexity estimation,
 * burstiness patterns, and optional GPTZero API integration.
 */

import { tokenize, sentenceSplit } from '../utils/text-analyzer.js';
import { detectSentenceVariance } from '../utils/ai-signals/sentence-variance.js';
import { detectVocabularyDiversity } from '../utils/ai-signals/vocabulary-diversity.js';
import { detectBurstiness } from '../utils/ai-signals/burstiness.js';
import { detectRepetition } from '../utils/ai-signals/repetition.js';
import { detectTransitionOveruse } from '../utils/ai-signals/transitions.js';
import { detectPerplexityProxy } from '../utils/ai-signals/perplexity-proxy.js';
import { checkGPTZero } from '../utils/ai-signals/gptzero.js';
import { aggregateSignals, SignalResult } from '../utils/ai-signals/aggregator.js';

export interface AIDetectionResult {
  passed: boolean;
  overallScore: number;
  threshold: number;
  confidence: 'low' | 'medium' | 'high';
  method: string;
  signals: Record<string, unknown>;
}

const AI_DETECTION_THRESHOLD = Math.max(0, Math.min(100,
  Number(process.env.AI_DETECTION_THRESHOLD) || 50
));

// Critical signals — if any fails, we fall back to heuristic-v1
const CRITICAL_SIGNALS = [
  'sentenceVariance', 'vocabularyDiversity', 'burstiness',
  'repetition', 'transitions', 'perplexityProxy',
] as const;

export async function detectAI(content: string): Promise<AIDetectionResult> {
  const sentences = sentenceSplit(content);
  const words = tokenize(content);

  const signals: SignalResult[] = [];
  const signalDetails: Record<string, unknown> = {};
  const failedSignals: string[] = [];

  // Run local signals, each wrapped in try-catch so one failure doesn't kill the rest
  try {
    const result = detectSentenceVariance(sentences);
    signals.push({ name: 'sentenceVariance', score: result.score, details: result.details });
    signalDetails.sentenceVariance = result;
  } catch (err) {
    signalDetails.sentenceVariance = { error: String(err) };
    failedSignals.push('sentenceVariance');
  }

  try {
    const result = detectVocabularyDiversity(words);
    signals.push({ name: 'vocabularyDiversity', score: result.score, details: result.details });
    signalDetails.vocabularyDiversity = result;
  } catch (err) {
    signalDetails.vocabularyDiversity = { error: String(err) };
    failedSignals.push('vocabularyDiversity');
  }

  try {
    const result = detectBurstiness(sentences);
    signals.push({ name: 'burstiness', score: result.score, details: result.details });
    signalDetails.burstiness = result;
  } catch (err) {
    signalDetails.burstiness = { error: String(err) };
    failedSignals.push('burstiness');
  }

  try {
    const result = detectRepetition(content);
    signals.push({ name: 'repetition', score: result.score, details: result.details });
    signalDetails.repetition = result;
  } catch (err) {
    signalDetails.repetition = { error: String(err) };
    failedSignals.push('repetition');
  }

  try {
    const result = detectTransitionOveruse(content);
    signals.push({ name: 'transitions', score: result.score, details: result.details });
    signalDetails.transitions = result;
  } catch (err) {
    signalDetails.transitions = { error: String(err) };
    failedSignals.push('transitions');
  }

  try {
    const result = detectPerplexityProxy(content);
    signals.push({ name: 'perplexityProxy', score: result.score, details: result.details });
    signalDetails.perplexityProxy = result;
  } catch (err) {
    signalDetails.perplexityProxy = { error: String(err) };
    failedSignals.push('perplexityProxy');
  }

  // If any critical signal failed, fall back to heuristic-v1
  if (failedSignals.length > 0) {
    console.warn(
      `AI detection: critical signal(s) failed [${failedSignals.join(', ')}], falling back to heuristic-v1`
    );
    return heuristicV1Fallback(content, signalDetails);
  }

  // GPTZero is async and optional (not critical)
  try {
    const result = await checkGPTZero(content);
    signalDetails.gptzero = result;
    if (result.available && result.score !== undefined) {
      signals.push({ name: 'gptzero', score: result.score, details: result.details ?? '' });
    }
  } catch (err) {
    signalDetails.gptzero = { available: false, error: String(err) };
  }

  const aggregated = aggregateSignals(signals);

  return {
    passed: aggregated.overallScore < AI_DETECTION_THRESHOLD,
    overallScore: aggregated.overallScore,
    threshold: AI_DETECTION_THRESHOLD,
    confidence: aggregated.confidence,
    method: 'multi-signal-v2',
    signals: signalDetails,
  };
}

/**
 * Heuristic v1 fallback: simple average of sentence variance and vocabulary diversity.
 * Used when any critical signal in the multi-signal pipeline fails.
 */
function heuristicV1Fallback(
  content: string,
  existingSignals: Record<string, unknown>,
): AIDetectionResult {
  const sentences = sentenceSplit(content);
  const words = tokenize(content);
  const scores: number[] = [];
  const signalDetails: Record<string, unknown> = { ...existingSignals };

  try {
    const result = detectSentenceVariance(sentences);
    scores.push(result.score);
    signalDetails.sentenceVariance = result;
  } catch {
    // Already failed above — keep existing error in signalDetails
  }

  try {
    const result = detectVocabularyDiversity(words);
    scores.push(result.score);
    signalDetails.vocabularyDiversity = result;
  } catch {
    // Already failed above — keep existing error in signalDetails
  }

  const overallScore = scores.length > 0
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    : 0;

  return {
    passed: overallScore < AI_DETECTION_THRESHOLD,
    overallScore,
    threshold: AI_DETECTION_THRESHOLD,
    confidence: 'low',
    method: 'heuristic-v1',
    signals: signalDetails,
  };
}
