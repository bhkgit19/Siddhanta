import test from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter, createTtlCache } from './hardening.ts';

test('createRateLimiter enforces per-key window limits and resets after expiry', () => {
  const check = createRateLimiter({ windowMs: 1000, max: 2, maxBuckets: 10 });
  const t0 = 10_000;

  assert.equal(check('ip-a', t0).allowed, true);
  assert.equal(check('ip-a', t0 + 100).allowed, true);
  const blocked = check('ip-a', t0 + 200);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds >= 1);

  // Separate IP has its own bucket
  assert.equal(check('ip-b', t0 + 200).allowed, true);

  // Window reset allows requests again
  assert.equal(check('ip-a', t0 + 1001).allowed, true);
});

test('createTtlCache respects TTL expiry and maxEntries eviction', () => {
  const cache = createTtlCache<string>({ ttlMs: 500, maxEntries: 2 });
  const t0 = 1_000;

  cache.set('a', 'alpha', t0);
  cache.set('b', 'beta', t0 + 10);
  assert.equal(cache.get('a', t0 + 20), 'alpha'); // refreshes 'a'

  cache.set('c', 'gamma', t0 + 30); // evicts LRU 'b'
  assert.equal(cache.get('b', t0 + 40), undefined);
  assert.equal(cache.get('a', t0 + 40), 'alpha');
  assert.equal(cache.get('c', t0 + 40), 'gamma');

  // Expired entries return undefined
  assert.equal(cache.get('a', t0 + 600), undefined);
});
