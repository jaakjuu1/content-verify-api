import { describe, it, expect } from 'vitest';
import { aggregateSignals, SignalResult } from './aggregator.js';

describe('aggregateSignals', () => {
  it('returns zero score and low confidence for empty signals', () => {
    const result = aggregateSignals([]);
    expect(result.overallScore).toBe(0);
    expect(result.confidence).toBe('low');
    expect(result.breakdown).toEqual({});
  });

  it('computes weighted average with all 7 signals present', () => {
    const signals: SignalResult[] = [
      { name: 'sentenceVariance', score: 80, details: '' },
      { name: 'vocabularyDiversity', score: 60, details: '' },
      { name: 'burstiness', score: 70, details: '' },
      { name: 'repetition', score: 50, details: '' },
      { name: 'transitions', score: 40, details: '' },
      { name: 'perplexityProxy', score: 30, details: '' },
      { name: 'gptzero', score: 90, details: '' },
    ];

    const result = aggregateSignals(signals);

    // Manual calculation:
    // 80*0.2 + 60*0.15 + 70*0.2 + 50*0.15 + 40*0.1 + 30*0.1 + 90*0.1
    // = 16 + 9 + 14 + 7.5 + 4 + 3 + 9 = 62.5 → 63
    expect(result.overallScore).toBe(63);
    expect(result.confidence).toBe('high');
    expect(Object.keys(result.breakdown)).toHaveLength(7);

    // Verify weights are unchanged when all signals present
    expect(result.breakdown.sentenceVariance.weight).toBe(0.2);
    expect(result.breakdown.gptzero.weight).toBe(0.1);
  });

  it('redistributes gptzero weight when gptzero is absent', () => {
    const signals: SignalResult[] = [
      { name: 'sentenceVariance', score: 80, details: '' },
      { name: 'vocabularyDiversity', score: 60, details: '' },
      { name: 'burstiness', score: 70, details: '' },
      { name: 'repetition', score: 50, details: '' },
      { name: 'transitions', score: 40, details: '' },
      { name: 'perplexityProxy', score: 30, details: '' },
    ];

    const result = aggregateSignals(signals);

    // Present weight = 0.9, absent = 0.1, factor = 1.0/0.9 = 1.1111
    // Each weight is multiplied by ~1.1111
    // Weights should sum to ~1.0
    const totalWeight = Object.values(result.breakdown).reduce((s, b) => s + b.weight, 0);
    expect(totalWeight).toBeCloseTo(1.0, 2);

    expect(result.confidence).toBe('high');
    expect(result.breakdown.gptzero).toBeUndefined();
  });

  it('handles only two signals with low confidence', () => {
    const signals: SignalResult[] = [
      { name: 'sentenceVariance', score: 90, details: '' },
      { name: 'burstiness', score: 80, details: '' },
    ];

    const result = aggregateSignals(signals);

    expect(result.confidence).toBe('low');
    // Present weight = 0.4, factor = 1.0/0.4 = 2.5
    // sentenceVariance weight = 0.2 * 2.5 = 0.5
    // burstiness weight = 0.2 * 2.5 = 0.5
    // score = (90*0.5 + 80*0.5) / 1.0 = 85
    expect(result.overallScore).toBe(85);
  });

  it('handles three signals with medium confidence', () => {
    const signals: SignalResult[] = [
      { name: 'sentenceVariance', score: 100, details: '' },
      { name: 'burstiness', score: 100, details: '' },
      { name: 'repetition', score: 100, details: '' },
    ];

    const result = aggregateSignals(signals);

    expect(result.confidence).toBe('medium');
    expect(result.overallScore).toBe(100);
  });

  it('handles four signals with medium confidence', () => {
    const signals: SignalResult[] = [
      { name: 'sentenceVariance', score: 50, details: '' },
      { name: 'burstiness', score: 50, details: '' },
      { name: 'repetition', score: 50, details: '' },
      { name: 'transitions', score: 50, details: '' },
    ];

    const result = aggregateSignals(signals);

    expect(result.confidence).toBe('medium');
    expect(result.overallScore).toBe(50);
  });

  it('handles all zero scores', () => {
    const signals: SignalResult[] = [
      { name: 'sentenceVariance', score: 0, details: '' },
      { name: 'vocabularyDiversity', score: 0, details: '' },
      { name: 'burstiness', score: 0, details: '' },
      { name: 'repetition', score: 0, details: '' },
      { name: 'transitions', score: 0, details: '' },
      { name: 'perplexityProxy', score: 0, details: '' },
      { name: 'gptzero', score: 0, details: '' },
    ];

    const result = aggregateSignals(signals);

    expect(result.overallScore).toBe(0);
    expect(result.confidence).toBe('high');
  });

  it('handles all max scores', () => {
    const signals: SignalResult[] = [
      { name: 'sentenceVariance', score: 100, details: '' },
      { name: 'vocabularyDiversity', score: 100, details: '' },
      { name: 'burstiness', score: 100, details: '' },
      { name: 'repetition', score: 100, details: '' },
      { name: 'transitions', score: 100, details: '' },
      { name: 'perplexityProxy', score: 100, details: '' },
      { name: 'gptzero', score: 100, details: '' },
    ];

    const result = aggregateSignals(signals);

    expect(result.overallScore).toBe(100);
  });

  it('ignores unknown signal names (not in default weights)', () => {
    const signals: SignalResult[] = [
      { name: 'sentenceVariance', score: 80, details: '' },
      { name: 'unknownSignal', score: 100, details: '' },
    ];

    const result = aggregateSignals(signals);

    // unknownSignal has 0 base weight, gets 0 after redistribution
    expect(result.breakdown.unknownSignal).toBeUndefined();
    expect(result.overallScore).toBe(80);
    expect(result.confidence).toBe('low');
  });

  it('includes score, weight, and weightedScore in breakdown', () => {
    const signals: SignalResult[] = [
      { name: 'sentenceVariance', score: 80, details: 'test' },
      { name: 'vocabularyDiversity', score: 60, details: 'test' },
      { name: 'burstiness', score: 70, details: 'test' },
      { name: 'repetition', score: 50, details: 'test' },
      { name: 'transitions', score: 40, details: 'test' },
      { name: 'perplexityProxy', score: 30, details: 'test' },
      { name: 'gptzero', score: 90, details: 'test' },
    ];

    const result = aggregateSignals(signals);

    for (const entry of Object.values(result.breakdown)) {
      expect(entry).toHaveProperty('score');
      expect(entry).toHaveProperty('weight');
      expect(entry).toHaveProperty('weightedScore');
      expect(typeof entry.score).toBe('number');
      expect(typeof entry.weight).toBe('number');
      expect(typeof entry.weightedScore).toBe('number');
    }
  });

  it('returns single signal with low confidence', () => {
    const signals: SignalResult[] = [
      { name: 'gptzero', score: 75, details: '' },
    ];

    const result = aggregateSignals(signals);

    expect(result.overallScore).toBe(75);
    expect(result.confidence).toBe('low');
    expect(result.breakdown.gptzero.weight).toBe(1);
    expect(result.breakdown.gptzero.weightedScore).toBe(75);
  });

  it('preserves details in input but does not include them in breakdown', () => {
    const signals: SignalResult[] = [
      { name: 'sentenceVariance', score: 50, details: 'Some detail text' },
    ];

    const result = aggregateSignals(signals);

    // breakdown should have score/weight/weightedScore, not details
    const entry = result.breakdown.sentenceVariance;
    expect(entry.score).toBe(50);
    expect((entry as Record<string, unknown>)['details']).toBeUndefined();
  });
});
