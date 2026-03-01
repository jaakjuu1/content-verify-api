import { describe, it, expect } from 'vitest';
import { cosineSimilarity, jaccardSimilarity } from './similarity.js';

describe('cosineSimilarity', () => {
  it('returns 1 for identical vectors', () => {
    expect(cosineSimilarity([1, 2, 3], [1, 2, 3])).toBeCloseTo(1);
  });

  it('returns 0 for orthogonal vectors', () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
  });

  it('returns value between 0 and 1 for similar vectors', () => {
    const result = cosineSimilarity([1, 2, 3], [4, 5, 6]);
    expect(result).toBeGreaterThan(0);
    expect(result).toBeLessThanOrEqual(1);
  });

  it('returns 1 for parallel vectors with different magnitudes', () => {
    expect(cosineSimilarity([1, 2, 3], [2, 4, 6])).toBeCloseTo(1);
  });

  it('returns 0 when first vector is zero', () => {
    expect(cosineSimilarity([0, 0, 0], [1, 2, 3])).toBe(0);
  });

  it('returns 0 when second vector is zero', () => {
    expect(cosineSimilarity([1, 2, 3], [0, 0, 0])).toBe(0);
  });

  it('returns 0 when both vectors are zero', () => {
    expect(cosineSimilarity([0, 0, 0], [0, 0, 0])).toBe(0);
  });

  it('throws for vectors of different lengths', () => {
    expect(() => cosineSimilarity([1, 2], [1, 2, 3])).toThrow('Vectors must have the same length');
  });

  it('throws for empty vectors', () => {
    expect(() => cosineSimilarity([], [])).toThrow('Vectors must not be empty');
  });

  it('handles high-dimensional embedding vectors', () => {
    const a = Array.from({ length: 1536 }, (_, i) => Math.sin(i));
    const b = Array.from({ length: 1536 }, (_, i) => Math.cos(i));
    const result = cosineSimilarity(a, b);
    expect(result).toBeGreaterThanOrEqual(0);
    expect(result).toBeLessThanOrEqual(1);
  });
});

describe('jaccardSimilarity', () => {
  it('returns 1 for identical texts', () => {
    expect(jaccardSimilarity('hello world', 'hello world')).toBe(1);
  });

  it('returns 0 for completely different texts', () => {
    expect(jaccardSimilarity('hello world', 'foo bar')).toBe(0);
  });

  it('returns value between 0 and 1 for partially overlapping texts', () => {
    const result = jaccardSimilarity('the cat sat on the mat', 'the dog sat on the rug');
    expect(result).toBeGreaterThan(0);
    expect(result).toBeLessThan(1);
  });

  it('is case insensitive', () => {
    expect(jaccardSimilarity('Hello World', 'hello world')).toBe(1);
  });

  it('returns 0 for two empty strings', () => {
    expect(jaccardSimilarity('', '')).toBe(0);
  });

  it('returns 0 when one string is empty', () => {
    expect(jaccardSimilarity('hello', '')).toBe(0);
  });

  it('handles whitespace-only strings', () => {
    expect(jaccardSimilarity('   ', '   ')).toBe(0);
  });

  it('correctly calculates jaccard index', () => {
    // "a b c" has {a, b, c}, "b c d" has {b, c, d}
    // intersection = {b, c} = 2, union = {a, b, c, d} = 4
    // jaccard = 2/4 = 0.5
    expect(jaccardSimilarity('a b c', 'b c d')).toBe(0.5);
  });
});
