import {
  GEMINI_DAILY_LIMIT,
  GEMINI_RATE_LIMIT,
  GEMINI_VISITOR_DAILY_LIMIT,
  RATE_WINDOW_MS,
} from "./limits";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const DAY_MS = 86_400_000;

function prune(now: number) {
  if (buckets.size < 4000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function rateLimit(key: string, limit: number, windowMs = RATE_WINDOW_MS): { ok: boolean; remaining: number } {
  const now = Date.now();
  prune(now);
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1 };
  }
  if (current.count >= limit) {
    return { ok: false, remaining: 0 };
  }
  current.count += 1;
  return { ok: true, remaining: limit - current.count };
}

export function allowScopedRequest(scope: string, visitor: string, perVisitor: number, globalLimit: number): boolean {
  const visitorKey = `${scope}:visitor:${visitor}`;
  const globalKey = `${scope}:global`;
  const now = Date.now();
  const visitorBucket = buckets.get(visitorKey);
  const globalBucket = buckets.get(globalKey);
  if (visitorBucket && visitorBucket.resetAt > now && visitorBucket.count >= perVisitor) return false;
  if (globalBucket && globalBucket.resetAt > now && globalBucket.count >= globalLimit) return false;
  return rateLimit(visitorKey, perVisitor).ok && rateLimit(globalKey, globalLimit).ok;
}

export function allowGeminiCall(visitor: string): boolean {
  const minuteOk = allowScopedRequest("gemini", visitor, GEMINI_RATE_LIMIT, GEMINI_RATE_LIMIT * 4);
  if (!minuteOk) return false;
  const visitorDay = rateLimit(`gemini:day:visitor:${visitor}`, GEMINI_VISITOR_DAILY_LIMIT, DAY_MS);
  if (!visitorDay.ok) return false;
  return rateLimit("gemini:day:global", GEMINI_DAILY_LIMIT, DAY_MS).ok;
}
