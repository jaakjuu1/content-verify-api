import { describe, it, expect } from 'vitest';
import { detectVocabularyDiversity } from './vocabulary-diversity.js';

describe('detectVocabularyDiversity', () => {
  it('returns score 0 for empty array', () => {
    const result = detectVocabularyDiversity([]);
    expect(result.score).toBe(0);
    expect(result.typeTokenRatio).toBe(0);
    expect(result.hapaxRatio).toBe(0);
    expect(result.details).toBe('No words provided.');
  });

  it('returns low score for highly diverse vocabulary', () => {
    // All unique words → TTR = 1.0, hapax = 1.0
    const words = ['the', 'quick', 'brown', 'fox', 'jumps', 'over', 'a', 'lazy', 'dog', 'quietly'];
    const result = detectVocabularyDiversity(words);
    expect(result.score).toBeLessThan(50);
    expect(result.typeTokenRatio).toBe(1);
    expect(result.hapaxRatio).toBe(1);
    expect(result.details).toContain('human-written');
  });

  it('returns high score for repetitive vocabulary', () => {
    // Very repetitive: few unique words, many repeats
    const words = Array(50).fill(['the', 'thing', 'is', 'good', 'and']).flat();
    const result = detectVocabularyDiversity(words);
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.typeTokenRatio).toBeLessThan(0.1);
    expect(result.details).toContain('Strong AI signal');
  });

  it('returns moderate score for moderately diverse text', () => {
    // Mix of repeated function words and some unique content words (TTR ~0.52, hapax ~0.36)
    const base = [
      'the', 'system', 'is', 'used', 'to', 'process', 'data', 'and',
      'the', 'system', 'is', 'used', 'to', 'process', 'data', 'and',
      'the', 'system', 'is', 'used', 'to',
      'the', 'system', 'is', 'data', 'to', 'and', 'process', 'used',
      'the', 'system', 'data',
      'efficient', 'robust', 'scalable', 'reliable', 'flexible',
      'modular', 'secure', 'fast', 'clean', 'modern',
      'powerful', 'stable', 'tested', 'proven', 'ready',
      'built', 'designed', 'optimized',
    ];
    const result = detectVocabularyDiversity(base);
    expect(result.score).toBeGreaterThanOrEqual(50);
    expect(result.score).toBeLessThan(80);
    expect(result.details).toContain('Possible AI signal');
  });

  it('handles single word', () => {
    const result = detectVocabularyDiversity(['hello']);
    expect(result.typeTokenRatio).toBe(1);
    expect(result.hapaxRatio).toBe(1);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('is case-insensitive', () => {
    const words = ['Hello', 'hello', 'HELLO'];
    const result = detectVocabularyDiversity(words);
    // All same word when lowered → TTR = 1/3, hapax = 0
    expect(result.typeTokenRatio).toBeCloseTo(1 / 3, 3);
    expect(result.hapaxRatio).toBe(0);
  });

  it('score is always between 0 and 100', () => {
    const allUnique = ['alpha', 'beta', 'gamma', 'delta', 'epsilon'];
    const allSame = Array(100).fill('word');
    expect(detectVocabularyDiversity(allUnique).score).toBeGreaterThanOrEqual(0);
    expect(detectVocabularyDiversity(allUnique).score).toBeLessThanOrEqual(100);
    expect(detectVocabularyDiversity(allSame).score).toBeGreaterThanOrEqual(0);
    expect(detectVocabularyDiversity(allSame).score).toBeLessThanOrEqual(100);
  });

  it('typeTokenRatio and hapaxRatio are rounded to 4 decimal places', () => {
    const words = ['one', 'two', 'three', 'one', 'two', 'four', 'five'];
    const result = detectVocabularyDiversity(words);
    const ttrDecimals = result.typeTokenRatio.toString().split('.')[1];
    const hapaxDecimals = result.hapaxRatio.toString().split('.')[1];
    expect(!ttrDecimals || ttrDecimals.length <= 4).toBe(true);
    expect(!hapaxDecimals || hapaxDecimals.length <= 4).toBe(true);
  });

  it('correctly counts hapax legomena', () => {
    // 'a' appears 3x, 'b' appears 2x, 'c' appears 1x, 'd' appears 1x
    const words = ['a', 'a', 'a', 'b', 'b', 'c', 'd'];
    const result = detectVocabularyDiversity(words);
    // hapax count = 2 (c, d), total = 7
    expect(result.hapaxRatio).toBeCloseTo(2 / 7, 4);
  });

  it('long repetitive text scores higher than long diverse text', () => {
    const repetitive = Array(200).fill(['this', 'is', 'very', 'good', 'and', 'nice']).flat();
    const diverse = 'the quick brown fox jumps over a lazy dog while birds sing melodious tunes across vast green meadows under bright golden sunshine near ancient towering mountains beside crystal clear rivers flowing through deep mysterious valleys toward distant shimmering oceans'.split(' ');
    // Pad diverse to similar length with more unique words
    const moreDiverse = [...diverse, ...diverse.map(w => w + 's'), ...diverse.map(w => 'un' + w)];

    const repResult = detectVocabularyDiversity(repetitive);
    const divResult = detectVocabularyDiversity(moreDiverse);
    expect(repResult.score).toBeGreaterThan(divResult.score);
  });
});
