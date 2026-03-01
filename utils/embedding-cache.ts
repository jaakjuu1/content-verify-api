interface CacheEntry {
  embedding: number[];
  timestamp: number;
}

const TTL_MS = 60 * 60 * 1000; // 1 hour
const CLEANUP_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

const cache = new Map<string, CacheEntry>();

let cleanupTimer: ReturnType<typeof setInterval> | null = null;

export function cacheKey(content: string): string {
  return `${content.slice(0, 100)}:${content.length}`;
}

export function getCached(key: string): number[] | null {
  const entry = cache.get(key);
  if (!entry) return null;

  if (Date.now() - entry.timestamp > TTL_MS) {
    cache.delete(key);
    return null;
  }

  return entry.embedding;
}

export function setCache(key: string, embedding: number[]): void {
  cache.set(key, { embedding, timestamp: Date.now() });
  startCleanup();
}

export function clearExpired(): number {
  const now = Date.now();
  let cleared = 0;

  for (const [key, entry] of cache) {
    if (now - entry.timestamp > TTL_MS) {
      cache.delete(key);
      cleared++;
    }
  }

  if (cache.size === 0) {
    stopCleanup();
  }

  return cleared;
}

function startCleanup(): void {
  if (cleanupTimer) return;
  cleanupTimer = setInterval(clearExpired, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();
}

function stopCleanup(): void {
  if (!cleanupTimer) return;
  clearInterval(cleanupTimer);
  cleanupTimer = null;
}

/** Visible for testing only */
export function _reset(): void {
  cache.clear();
  stopCleanup();
}

export function cacheSize(): number {
  return cache.size;
}
