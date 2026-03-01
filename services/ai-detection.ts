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
  warnings: string[];
  signals: Record<string, unknown>;
  failedSignals?: string[];
}

const AI_DETECTION_THRESHOLD = Math.max(0, Math.min(100,
  Number(process.env.AI_DETECTION_THRESHOLD) || 50
));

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

  if (failedSignals.length > 0) {
    console.warn(
      `AI detection: signal(s) failed [${failedSignals.join(', ')}], excluded from aggregation`
    );
  }

  // GPTZero is async and optional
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

  const warnings: string[] = [];
  if (failedSignals.length > 0) {
    warnings.push(`Signal(s) failed and were excluded: ${failedSignals.join(', ')}`);
  }

  return {
    passed: aggregated.overallScore < AI_DETECTION_THRESHOLD,
    overallScore: aggregated.overallScore,
    threshold: AI_DETECTION_THRESHOLD,
    confidence: aggregated.confidence,
    method: 'multi-signal-v2',
    warnings,
    signals: signalDetails,
    ...(failedSignals.length > 0 ? { failedSignals } : {}),
  };
}

