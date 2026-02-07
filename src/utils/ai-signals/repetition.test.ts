import { describe, it, expect } from 'vitest';
import { detectRepetition } from './repetition.js';

describe('detectRepetition', () => {
  it('returns score 0 for empty text', () => {
    const result = detectRepetition('');
    expect(result.score).toBe(0);
    expect(result.repeatedPhrases).toEqual([]);
    expect(result.repetitionRate).toBe(0);
    expect(result.details).toBe('Not enough words for repetition analysis.');
  });

  it('returns score 0 for text with fewer than 4 words', () => {
    const result = detectRepetition('Hello world now');
    expect(result.score).toBe(0);
    expect(result.details).toBe('Not enough words for repetition analysis.');
  });

  it('returns low score for text with no repeated n-grams', () => {
    const result = detectRepetition(
      'The quick brown fox jumps over a lazy dog near the river bank on sunny afternoons.'
    );
    expect(result.score).toBeLessThan(50);
    expect(result.repetitionRate).toBeLessThan(0.2);
  });

  it('returns high score for highly repetitive text', () => {
    const result = detectRepetition(
      'It is important to note that it is important to note that it is important to note that we should consider this carefully.'
    );
    expect(result.score).toBeGreaterThanOrEqual(50);
    expect(result.repeatedPhrases.length).toBeGreaterThan(0);
    expect(result.repetitionRate).toBeGreaterThan(0.1);
  });

  it('detects common AI phrases when repeated', () => {
    const result = detectRepetition(
      'In conclusion the results show that. In conclusion the data suggests that. Furthermore it is worth noting that the evidence supports this claim.'
    );
    expect(result.repeatedPhrases).toEqual(
      expect.arrayContaining([expect.stringContaining('in conclusion')])
    );
  });

  it('score is always between 0 and 100', () => {
    const texts = [
      'Hello world this is a test.',
      'The the the the the the the the the the the the.',
      'It is important to note that it is important to note that it is important to note.',
      'Each word here is completely unique and diverse in vocabulary usage throughout the paragraph.',
    ];
    for (const text of texts) {
      const result = detectRepetition(text);
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    }
  });

  it('repetitionRate is rounded to 4 decimal places', () => {
    const result = detectRepetition(
      'The cat sat on the mat and the cat sat on the rug.'
    );
    const decimals = result.repetitionRate.toString().split('.')[1];
    expect(!decimals || decimals.length <= 4).toBe(true);
  });

  it('returns longer repeated phrases sorted first', () => {
    const result = detectRepetition(
      'It is important to note that it is important to note that we must consider all factors.'
    );
    if (result.repeatedPhrases.length >= 2) {
      const firstLen = result.repeatedPhrases[0].split(' ').length;
      const lastLen = result.repeatedPhrases[result.repeatedPhrases.length - 1].split(' ').length;
      expect(firstLen).toBeGreaterThanOrEqual(lastLen);
    }
  });

  it('repeated phrases are deduplicated', () => {
    const result = detectRepetition(
      'The big cat and the big cat and the big cat sat down.'
    );
    const uniqueCount = new Set(result.repeatedPhrases).size;
    expect(uniqueCount).toBe(result.repeatedPhrases.length);
  });

  it('handles text with only punctuation/symbols gracefully', () => {
    const result = detectRepetition('!!! ??? ... ---');
    expect(result.score).toBe(0);
    expect(result.details).toBe('Not enough words for repetition analysis.');
  });
});
