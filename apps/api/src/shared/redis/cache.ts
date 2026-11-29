import type { Redis } from "ioredis";

export const DIRECTORY_CACHE_GEN_KEY = "medisync:cache:gen:directory";
export const SCHEDULES_CACHE_GEN_KEY = "medisync:cache:gen:schedules";

const GEN_L1_TTL_MS = 3_000;
const MAX_L1_VALUE_ENTRIES = 256;
const MAX_L1_VALUE_TTL_MS = 10_000;

const genCacheByRedis = new WeakMap<
  Redis,
  Map<string, { value: string; expiresAt: number }>
>();
const valueCacheByRedis = new WeakMap<
  Redis,
  Map<string, { value: unknown; expiresAt: number }>
>();
const inFlightByRedis = new WeakMap<Redis, Map<string, Promise<unknown>>>();

function getGenL1Map(redis: Redis): Map<string, { value: string; expiresAt: number }> {
  let map = genCacheByRedis.get(redis);
  if (!map) {
    map = new Map();
    genCacheByRedis.set(redis, map);
  }
  return map;
}

function getValueL1Map(redis: Redis): Map<string, { value: unknown; expiresAt: number }> {
  let map = valueCacheByRedis.get(redis);
  if (!map) {
    map = new Map();
    valueCacheByRedis.set(redis, map);
  }
  return map;
}

function readValueL1<T>(redis: Redis, fullKey: string, nowMs: number): T | undefined {
  const map = getValueL1Map(redis);
  const hit = map.get(fullKey);
  if (!hit) return undefined;
  if (hit.expiresAt <= nowMs) {
    map.delete(fullKey);
    return undefined;
  }
  // Refresh LRU recency
  map.delete(fullKey);
  map.set(fullKey, hit);
  return hit.value as T;
}

function storeValueL1(
  redis: Redis,
  fullKey: string,
  value: unknown,
  ttlSeconds: number,
): void {
  const effectiveTtlMs = Math.min(Math.max(1, ttlSeconds) * 1000, MAX_L1_VALUE_TTL_MS);
  const map = getValueL1Map(redis);
  if (map.has(fullKey)) {
    map.delete(fullKey);
  }
  while (map.size >= MAX_L1_VALUE_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (!oldestKey) break;
    map.delete(oldestKey);
  }
  map.set(fullKey, { value, expiresAt: Date.now() + effectiveTtlMs });
}

function getInFlightMap(redis: Redis): Map<string, Promise<unknown>> {
  let map = inFlightByRedis.get(redis);
  if (!map) {
    map = new Map();
    inFlightByRedis.set(redis, map);
  }
  return map;
}

export async function getCacheGeneration(
  redis: Redis | undefined,
  genKey: string,
): Promise<string> {
  if (!redis) return "0";
  const l1 = getGenL1Map(redis);
  const now = Date.now();
  const hit = l1.get(genKey);
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }
  try {
    const val = (await redis.get(genKey)) ?? "0";
    l1.set(genKey, { value: val, expiresAt: now + GEN_L1_TTL_MS });
    return val;
  } catch {
    return "0";
  }
}

export async function bumpCacheGeneration(
  redis: Redis | undefined,
  genKey: string = DIRECTORY_CACHE_GEN_KEY,
): Promise<void> {
  if (!redis) return;
  getGenL1Map(redis).delete(genKey);
  getValueL1Map(redis).clear();
  const next = await redis.incr(genKey).catch(() => null);
  if (next !== null) {
    getGenL1Map(redis).set(genKey, {
      value: String(next),
      expiresAt: Date.now() + GEN_L1_TTL_MS,
    });
  }
}

/**
 * Reads a generation-scoped Redis JSON cache entry with bounded L1 caching
 * and singleflight in-flight deduplication to minimize Redis/DB costs under load.
 */
export async function withGenerationCache<T>(
  redis: Redis | undefined,
  genKey: string,
  cacheSubKey: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  if (!redis) {
    return loader();
  }

  const gen = await getCacheGeneration(redis, genKey);
  const fullKey = `${genKey}:v${gen}:${cacheSubKey}`;

  const l1Hit = readValueL1<T>(redis, fullKey, Date.now());
  if (l1Hit !== undefined) {
    return l1Hit;
  }

  try {
    const cached = await redis.get(fullKey);
    if (cached) {
      const parsed = JSON.parse(cached) as T;
      storeValueL1(redis, fullKey, parsed, ttlSeconds);
      return parsed;
    }
  } catch {
    // Fall back safely to primary database on cache decode or Redis error.
  }

  const inFlight = getInFlightMap(redis);
  const existingPromise = inFlight.get(fullKey);
  if (existingPromise) {
    return existingPromise as Promise<T>;
  }

  const work = (async () => {
    const fresh = await loader();
    storeValueL1(redis, fullKey, fresh, ttlSeconds);
    await redis
      .set(fullKey, JSON.stringify(fresh), "EX", ttlSeconds)
      .catch(() => undefined);
    return fresh;
  })();

  inFlight.set(fullKey, work);
  try {
    return await work;
  } finally {
    if (inFlight.get(fullKey) === work) {
      inFlight.delete(fullKey);
    }
  }
}
