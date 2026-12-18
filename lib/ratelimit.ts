import { NextRequest, NextResponse } from 'next/server';

// Per-IP sliding-window rate limit for the public API routes.
//
// Continuum uses Upstash Redis for this. The calculator has no Redis, so this limiter keeps its
// counts in memory. On Vercel each warm function instance holds its own counts, so the limit is
// per instance, not global: it stops a single client from flooding one instance (and through it,
// Nominatim and timeapi.io), which is the abuse that matters here. Swap in Continuum's
// lib/ratelimit.ts if the app ever gets a Redis store.

const hits = new Map<string, number[]>();
const MAX_KEYS = 10_000;

export function getClientIp(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    '127.0.0.1'
  );
}

// Returns a 429 response when the caller made `tokens` or more requests in the last
// `windowMs` milliseconds, otherwise records the request and returns null.
export function enforceRateLimit(
  request: NextRequest,
  name: string,
  tokens: number,
  windowMs: number,
): NextResponse | null {
  const now = Date.now();
  const key = `${name}:${getClientIp(request)}`;
  const recent = (hits.get(key) ?? []).filter(t => now - t < windowMs);

  if (recent.length >= tokens) {
    hits.set(key, recent);
    const retryAfter = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      {
        status: 429,
        headers: {
          'Retry-After':           String(retryAfter),
          'X-RateLimit-Limit':     String(tokens),
          'X-RateLimit-Remaining': '0',
        },
      },
    );
  }

  recent.push(now);
  hits.set(key, recent);

  // Keep memory bounded: drop the oldest keys when too many clients are tracked.
  if (hits.size > MAX_KEYS) {
    for (const k of hits.keys()) {
      hits.delete(k);
      if (hits.size <= MAX_KEYS) break;
    }
  }
  return null;
}
