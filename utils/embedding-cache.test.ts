import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getCached, setCache, clearExpired, cacheKey, _reset, cacheSize } from './embedding-cache.js';

describe('embedding-cache', () => {
  beforeEach(() => {
    _reset();
    vi.useRealTimers();
  });

  describe('cacheKey', () => {
    it('uses first 100 chars and length', () => {
      const key = cacheKey('hello');
      expect(key).toBe('hello:5');
    });

    it('truncates content beyond 100 chars', () => {
      const long = 'a'.repeat(200);
      const key = cacheKey(long);
      expect(key).toBe(`${'a'.repeat(100)}:200`);
    });

    it('produces different keys for same prefix but different lengths', () => {
      const a = 'x'.repeat(100);
      const b = 'x'.repeat(150);
      expect(cacheKey(a)).not.toBe(cacheKey(b));
    });

    it('produces same key for identical content', () => {
      expect(cacheKey('test content')).toBe(cacheKey('test content'));
    });
  });

  describe('getCached / setCache', () => {
    it('returns null for a missing key', () => {
      expect(getCached('nonexistent')).toBeNull();
    });

    it('stores and retrieves an embedding', () => {
      const embedding = [0.1, 0.2, 0.3];
      setCache('key1', embedding);
      expect(getCached('key1')).toEqual(embedding);
    });

    it('overwrites existing entries', () => {
      setCache('key1', [1, 2, 3]);
      setCache('key1', [4, 5, 6]);
      expect(getCached('key1')).toEqual([4, 5, 6]);
      expect(cacheSize()).toBe(1);
    });

    it('stores multiple keys independently', () => {
      setCache('a', [1]);
      setCache('b', [2]);
      expect(getCached('a')).toEqual([1]);
      expect(getCached('b')).toEqual([2]);
      expect(cacheSize()).toBe(2);
    });
  });

  describe('TTL expiration', () => {
    it('returns null for expired entries', () => {
      setCache('key1', [0.1, 0.2, 0.3]);

      vi.useFakeTimers();
      vi.setSystemTime(Date.now() + 60 * 60 * 1000 + 1);

      expect(getCached('key1')).toBeNull();
    });

    it('removes expired entry from cache on access', () => {
      setCache('key1', [1, 2, 3]);

      vi.useFakeTimers();
      vi.setSystemTime(Date.now() + 60 * 60 * 1000 + 1);

      getCached('key1');
      expect(cacheSize()).toBe(0);
    });

    it('returns valid entries within TTL', () => {
      const embedding = [0.4, 0.5, 0.6];
      setCache('key1', embedding);

      vi.useFakeTimers();
      vi.setSystemTime(Date.now() + 30 * 60 * 1000);

      expect(getCached('key1')).toEqual(embedding);
    });
  });

  describe('clearExpired', () => {
    it('removes expired entries and returns count', () => {
      setCache('old', [1]);

      vi.useFakeTimers();
      vi.setSystemTime(Date.now() + 60 * 60 * 1000 + 1);

      // Add a fresh entry after time advance
      setCache('new', [2]);

      const cleared = clearExpired();
      expect(cleared).toBe(1);
      expect(getCached('old')).toBeNull();
      expect(getCached('new')).toEqual([2]);
    });

    it('returns 0 when nothing is expired', () => {
      setCache('a', [1]);
      expect(clearExpired()).toBe(0);
      expect(cacheSize()).toBe(1);
    });

    it('returns 0 on empty cache', () => {
      expect(clearExpired()).toBe(0);
    });
  });

  describe('_reset', () => {
    it('clears all entries', () => {
      setCache('a', [1]);
      setCache('b', [2]);
      _reset();
      expect(cacheSize()).toBe(0);
      expect(getCached('a')).toBeNull();
    });
  });
});
