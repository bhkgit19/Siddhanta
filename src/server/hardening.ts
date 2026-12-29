import type { NextFunction, Request, Response } from 'express';

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
  maxBuckets?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const { windowMs, max, maxBuckets = 5000 } = options;
  const buckets = new Map<string, { count: number; resetAt: number }>();

  function pruneExpired(now: number) {
    if (buckets.size < maxBuckets) return;
    for (const [key, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(key);
    }
    // If still oversized under heavy flood, evict oldest entries
    while (buckets.size >= maxBuckets) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey === undefined) break;
      buckets.delete(oldestKey);
    }
  }

  return function check(key: string, now: number = Date.now()): RateLimitResult {
    const safeKey = key || 'unknown';
    const current = buckets.get(safeKey);
    if (!current || current.resetAt <= now) {
      pruneExpired(now);
      buckets.set(safeKey, { count: 1, resetAt: now + windowMs });
      return {
        allowed: true,
        retryAfterSeconds: Math.ceil(windowMs / 1000),
        remaining: Math.max(0, max - 1),
      };
    }

    if (current.count >= max) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
        remaining: 0,
      };
    }

    current.count += 1;
    return {
      allowed: true,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
      remaining: Math.max(0, max - current.count),
    };
  };
}

export function createRateLimitMiddleware(
  options: RateLimiterOptions,
  message = 'Too many requests. Please wait a moment and try again.',
) {
  const check = createRateLimiter(options);
  return (req: Request, res: Response, next: NextFunction): void => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const verdict = check(clientIp);
    res.setHeader('X-RateLimit-Limit', String(options.max));
    res.setHeader('X-RateLimit-Remaining', String(verdict.remaining));
    if (!verdict.allowed) {
      res.setHeader('Retry-After', String(verdict.retryAfterSeconds));
      res.status(429).json({ error: message, retryAfterSeconds: verdict.retryAfterSeconds });
      return;
    }
    next();
  };
}

export interface TtlCacheOptions {
  ttlMs: number;
  maxEntries: number;
}

export function createTtlCache<T>(options: TtlCacheOptions) {
  const { ttlMs, maxEntries } = options;
  const store = new Map<string, { value: T; expiresAt: number }>();

  return {
    get(key: string, now: number = Date.now()): T | undefined {
      const entry = store.get(key);
      if (!entry) return undefined;
      if (entry.expiresAt <= now) {
        store.delete(key);
        return undefined;
      }
      // Refresh insertion order for lightweight LRU behavior
      store.delete(key);
      store.set(key, entry);
      return entry.value;
    },
    set(key: string, value: T, now: number = Date.now()): void {
      if (store.has(key)) store.delete(key);
      while (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey === undefined) break;
        store.delete(oldestKey);
      }
      store.set(key, { value, expiresAt: now + ttlMs });
    },
    size(): number {
      return store.size;
    },
  };
}

/**
 * Adds baseline security headers without breaking Firebase Google Sign-In popups
 * (requires `same-origin-allow-popups` rather than strict `same-origin`).
 */
export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

/**
 * Express error middleware that handles malformed JSON bodies and unexpected errors
 * under `/api/*` with clean JSON responses and no stack traces.
 */
export function apiErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  const maybeErr = err as { type?: string; status?: number; statusCode?: number; message?: string };
  if (maybeErr?.type === 'entity.parse.failed' || maybeErr?.status === 400) {
    res.status(400).json({ error: 'Invalid JSON request payload.' });
    return;
  }
  if (maybeErr?.type === 'entity.too.large' || maybeErr?.status === 413) {
    res.status(413).json({ error: 'Request payload is too large.' });
    return;
  }
  if (req.path.startsWith('/api/')) {
    console.error('Unhandled API error:', maybeErr?.message || err);
    res.status(500).json({ error: 'Internal server error.' });
    return;
  }
  next(err);
}
