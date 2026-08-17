/**
 * Explicit runtime cache ownership.
 *
 * This cache is intentionally memory-only. It is never a source of truth and
 * is never persisted to localStorage/IndexedDB. Every cache miss must fall
 * back to the owning API/PostgreSQL service.
 */

type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

const namespaces = new Map<string, Map<string, CacheEntry<unknown>>>();

function getNamespace(namespace: string) {
  let bucket = namespaces.get(namespace);
  if (!bucket) {
    bucket = new Map();
    namespaces.set(namespace, bucket);
  }
  return bucket;
}

export function cacheGet<T>(namespace: string, key: string): T | undefined {
  const bucket = namespaces.get(namespace);
  const entry = bucket?.get(key);
  if (!entry) return undefined;
  if (Date.now() >= entry.expiresAt) {
    bucket?.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function cacheSet<T>(namespace: string, key: string, value: T, ttlMs = 30_000): void {
  getNamespace(namespace).set(key, { value, expiresAt: Date.now() + Math.max(0, ttlMs) });
}

export function cacheDelete(namespace: string, key: string): void {
  namespaces.get(namespace)?.delete(key);
}

export function cacheClear(namespace?: string): void {
  if (namespace) namespaces.delete(namespace);
  else namespaces.clear();
}
