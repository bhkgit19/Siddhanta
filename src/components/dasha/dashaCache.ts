import type { DashaPeriodPredictionResult } from '../../shared/types';

interface CacheEntry {
  value: DashaPeriodPredictionResult;
  expiresAt: number;
}

const CACHE_MAX = 24;
const CACHE_TTL_MS = 10 * 60 * 1000;
const dashaClientCache = new Map<string, CacheEntry>();

export function getCachedDashaPrediction(key: string): DashaPeriodPredictionResult | undefined {
  const hit = dashaClientCache.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expiresAt) {
    dashaClientCache.delete(key);
    return undefined;
  }
  return hit.value;
}

export function setCachedDashaPrediction(key: string, value: DashaPeriodPredictionResult): void {
  if (dashaClientCache.size >= CACHE_MAX) {
    const oldest = dashaClientCache.keys().next().value;
    if (oldest !== undefined) dashaClientCache.delete(oldest);
  }
  dashaClientCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}
