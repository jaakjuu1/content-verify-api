import { createHash } from 'node:crypto';

interface CacheEntry {
  embedding: number[];
  timestamp: number;
}

const TTL_MS = 60 * 60 * 1000; // 1 hour

const cache = new Map<string, CacheEntry>();

export function getCachedEmbedding(key: string): number[] | null {
  const entry = cache.get(key);
  if (!entry) return null;

  if (Date.now() - entry.timestamp > TTL_MS) {
    cache.delete(key);
    return null;
  }

  return entry.embedding;
}

export function setCachedEmbedding(key: string, embedding: number[]): void {
  cache.set(key, { embedding, timestamp: Date.now() });
}

export function contentHash(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

/** Visible for testing only */
export function clearCache(): void {
  cache.clear();
}

export function cacheSize(): number {
  return cache.size;
}
