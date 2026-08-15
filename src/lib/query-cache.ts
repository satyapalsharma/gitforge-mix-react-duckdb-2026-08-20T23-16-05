export interface CachedQueryResult<T = unknown> {
  result: T;
  createdAt: number;
}

interface CacheEntry<T = unknown> extends CachedQueryResult<T> {
  key: string;
  notebookId: string;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_ENTRIES_PER_NOTEBOOK = 50;

// A deterministic non-cryptographic hash is sufficient for an in-process cache key.
function hashQuery(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/** A bounded, per-notebook in-memory cache for query results. */
class QueryResultCache {
  private readonly entries = new Map<string, CacheEntry>();

  key(notebookId: string, sql: string, parameters: unknown[] = []): string {
    return `${notebookId}:${hashQuery(JSON.stringify({ sql, parameters }))}`;
  }

  get<T>(notebookId: string, sql: string, parameters: unknown[] = []): CachedQueryResult<T> | null {
    const key = this.key(notebookId, sql, parameters);
    const entry = this.entries.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;
    if (Date.now() - entry.createdAt >= CACHE_TTL_MS) {
      this.entries.delete(key);
      return null;
    }
    this.entries.delete(key);
    this.entries.set(key, entry);
    return { result: entry.result, createdAt: entry.createdAt };
  }

  set<T>(notebookId: string, sql: string, parameters: unknown[], result: T): void {
    const key = this.key(notebookId, sql, parameters);
    this.entries.delete(key);
    this.entries.set(key, { key, notebookId, result, createdAt: Date.now() });
    const notebookKeys = Array.from(this.entries.values())
      .filter((entry) => entry.notebookId === notebookId)
      .map((entry) => entry.key);
    while (notebookKeys.length > MAX_ENTRIES_PER_NOTEBOOK) {
      const oldest = notebookKeys.shift();
      if (oldest) this.entries.delete(oldest);
    }
  }

  invalidate(notebookId: string): void {
    for (const [key, entry] of this.entries) {
      if (entry.notebookId === notebookId) this.entries.delete(key);
    }
  }

  clear(): void { this.entries.clear(); }
}

export const queryResultCache = new QueryResultCache();
export { CACHE_TTL_MS, MAX_ENTRIES_PER_NOTEBOOK };
