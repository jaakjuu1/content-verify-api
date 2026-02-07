import { describe, it, expect } from 'vitest';
import { detectSentenceVariance } from './sentence-variance.js';

describe('detectSentenceVariance', () => {
  it('returns score 0 for empty array', () => {
    const result = detectSentenceVariance([]);
    expect(result.score).toBe(0);
    expect(result.stdDev).toBe(0);
    expect(result.details).toBe('No sentences provided.');
  });

  it('returns score 0 for a single sentence', () => {
    const result = detectSentenceVariance(['Hello world.']);
    expect(result.score).toBe(0);
    expect(result.stdDev).toBe(0);
    expect(result.details).toBe('Only one sentence; variance cannot be determined.');
  });

  it('returns high score for very uniform sentence lengths', () => {
    const sentences = [
      'The cat sat on the mat.',
      'The dog ran in the park.',
      'The boy ate all the food.',
      'She saw him at the door.',
    ];
    const result = detectSentenceVariance(sentences);
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.stdDev).toBeLessThan(2);
    expect(result.details).toContain('Strong AI signal');
  });

  it('returns low score for highly varied sentence lengths', () => {
    const sentences = [
      'Stop.',
      'The extraordinarily talented musician performed a breathtaking symphony that left the entire audience completely speechless and in awe of the magnificent display of pure artistic genius.',
      'Why?',
      'I went to the store and bought many different things for dinner tonight.',
    ];
    const result = detectSentenceVariance(sentences);
    expect(result.score).toBeLessThan(50);
    expect(result.details).toContain('human-written');
  });

  it('returns moderate score for moderate variance', () => {
    const sentences = [
      'The cat sat on the mat quietly.',
      'Dogs are great.',
      'I really enjoy reading books in the evening.',
      'She left early.',
      'The weather was nice and warm today.',
    ];
    const result = detectSentenceVariance(sentences);
    expect(result.score).toBeGreaterThanOrEqual(50);
    expect(result.score).toBeLessThan(80);
    expect(result.details).toContain('Possible AI signal');
  });

  it('score is always between 0 and 100', () => {
    const uniform = ['One two three.', 'Four five six.', 'Seven eight nine.'];
    const varied = ['Go.', 'The quick brown fox jumps over the lazy dog and runs across the enormous sprawling field of golden wheat.'];
    expect(detectSentenceVariance(uniform).score).toBeGreaterThanOrEqual(0);
    expect(detectSentenceVariance(uniform).score).toBeLessThanOrEqual(100);
    expect(detectSentenceVariance(varied).score).toBeGreaterThanOrEqual(0);
    expect(detectSentenceVariance(varied).score).toBeLessThanOrEqual(100);
  });

  it('stdDev is rounded to 2 decimal places', () => {
    const sentences = ['One two three.', 'Four five six seven eight.'];
    const result = detectSentenceVariance(sentences);
    const decimals = result.stdDev.toString().split('.')[1];
    expect(!decimals || decimals.length <= 2).toBe(true);
  });

  it('handles sentences with no words gracefully', () => {
    const sentences = ['!!!', '...'];
    const result = detectSentenceVariance(sentences);
    expect(result.score).toBe(100);
    expect(result.stdDev).toBe(0);
  });
});
