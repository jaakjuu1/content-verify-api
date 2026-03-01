import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getCachedEmbedding, setCachedEmbedding, contentHash, clearCache, cacheSize } from './cache.js';

describe('embedding cache', () => {
  beforeEach(() => {
    clearCache();
  });

  it('returns null for a missing key', () => {
    expect(getCachedEmbedding('nonexistent')).toBeNull();
  });

  it('stores and retrieves an embedding', () => {
    const embedding = [0.1, 0.2, 0.3];
    setCachedEmbedding('key1', embedding);
    expect(getCachedEmbedding('key1')).toEqual(embedding);
  });

  it('returns null for expired entries', () => {
    const embedding = [0.1, 0.2, 0.3];
    setCachedEmbedding('key1', embedding);

    // Advance time past TTL (1 hour + 1ms)
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 60 * 60 * 1000 + 1);

    expect(getCachedEmbedding('key1')).toBeNull();

    vi.useRealTimers();
  });

  it('removes expired entries from the cache on access', () => {
    setCachedEmbedding('key1', [1, 2, 3]);

    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 60 * 60 * 1000 + 1);

    getCachedEmbedding('key1');
    expect(cacheSize()).toBe(0);

    vi.useRealTimers();
  });

  it('returns valid entries within TTL', () => {
    const embedding = [0.4, 0.5, 0.6];
    setCachedEmbedding('key1', embedding);

    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 30 * 60 * 1000); // 30 min, within TTL

    expect(getCachedEmbedding('key1')).toEqual(embedding);

    vi.useRealTimers();
  });

  it('overwrites existing entries', () => {
    setCachedEmbedding('key1', [1, 2, 3]);
    setCachedEmbedding('key1', [4, 5, 6]);
    expect(getCachedEmbedding('key1')).toEqual([4, 5, 6]);
    expect(cacheSize()).toBe(1);
  });

  it('stores multiple keys independently', () => {
    setCachedEmbedding('a', [1]);
    setCachedEmbedding('b', [2]);
    expect(getCachedEmbedding('a')).toEqual([1]);
    expect(getCachedEmbedding('b')).toEqual([2]);
    expect(cacheSize()).toBe(2);
  });

  it('clearCache removes all entries', () => {
    setCachedEmbedding('a', [1]);
    setCachedEmbedding('b', [2]);
    clearCache();
    expect(cacheSize()).toBe(0);
    expect(getCachedEmbedding('a')).toBeNull();
  });
});

describe('contentHash', () => {
  it('returns a hex string', () => {
    const hash = contentHash('hello world');
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('returns the same hash for the same input', () => {
    expect(contentHash('test')).toBe(contentHash('test'));
  });

  it('returns different hashes for different inputs', () => {
    expect(contentHash('a')).not.toBe(contentHash('b'));
  });
});
