/**
 * Aggregator for AI detection signals.
 * Combines individual signal scores with configurable weights into
 * an overall AI-likelihood score with confidence level.
 */

export interface SignalResult {
  name: string;
  score: number;
  details: string;
}

export interface AggregateResult {
  overallScore: number;
  confidence: 'low' | 'medium' | 'high';
  breakdown: Record<string, { score: number; weight: number; weightedScore: number }>;
}

const DEFAULT_WEIGHTS: Record<string, number> = {
  sentenceVariance: 0.2,
  vocabularyDiversity: 0.15,
  burstiness: 0.2,
  repetition: 0.15,
  transitions: 0.1,
  perplexityProxy: 0.1,
  gptzero: 0.1,
};

export function aggregateSignals(signals: SignalResult[]): AggregateResult {
  if (signals.length === 0) {
    return { overallScore: 0, confidence: 'low', breakdown: {} };
  }

  const presentNames = new Set(signals.map(s => s.name));

  // Calculate total weight of present signals for redistribution
  let presentWeight = 0;
  let absentWeight = 0;
  for (const [name, weight] of Object.entries(DEFAULT_WEIGHTS)) {
    if (presentNames.has(name)) {
      presentWeight += weight;
    } else {
      absentWeight += weight;
    }
  }

  // Include any signals not in DEFAULT_WEIGHTS with zero base weight
  // (they won't contribute unless they're the only signals)
  const knownNames = new Set(Object.keys(DEFAULT_WEIGHTS));
  const unknownSignals = signals.filter(s => !knownNames.has(s.name));

  if (presentWeight === 0 && unknownSignals.length === 0) {
    return { overallScore: 0, confidence: 'low', breakdown: {} };
  }

  // Redistribute absent weight proportionally across present known signals
  const redistributionFactor = presentWeight > 0 ? (presentWeight + absentWeight) / presentWeight : 0;

  const breakdown: Record<string, { score: number; weight: number; weightedScore: number }> = {};
  let totalWeightedScore = 0;
  let totalWeight = 0;

  for (const signal of signals) {
    const baseWeight = DEFAULT_WEIGHTS[signal.name] ?? 0;
    const weight = baseWeight * redistributionFactor;

    if (weight === 0) continue;

    const weightedScore = signal.score * weight;
    breakdown[signal.name] = {
      score: signal.score,
      weight: parseFloat(weight.toFixed(4)),
      weightedScore: parseFloat(weightedScore.toFixed(2)),
    };
    totalWeightedScore += weightedScore;
    totalWeight += weight;
  }

  const overallScore = totalWeight > 0 ? Math.round(totalWeightedScore / totalWeight) : 0;

  const signalCount = Object.keys(breakdown).length;
  let confidence: 'low' | 'medium' | 'high';
  if (signalCount <= 2) {
    confidence = 'low';
  } else if (signalCount <= 4) {
    confidence = 'medium';
  } else {
    confidence = 'high';
  }

  return { overallScore, confidence, breakdown };
}
