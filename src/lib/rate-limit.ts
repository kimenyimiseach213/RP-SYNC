type Bucket = { attempts: number; resetAt: number };
type RateLimitGlobal = typeof globalThis & { rpSyncLoginBuckets?: Map<string, Bucket> };
const buckets = ((globalThis as RateLimitGlobal).rpSyncLoginBuckets ??= new Map());

const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 5;

function clientAddress(request: Request) {
  return request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()
    || "unknown-client";
}

export function checkLoginRateLimit(request: Request, email: string) {
  const key = `${clientAddress(request)}:${email}`.toLowerCase();
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { attempts: 0, resetAt: now + WINDOW_MS };
    buckets.set(key, bucket);
  }
  if (buckets.size > 5000) {
    for (const [storedKey, value] of buckets) if (value.resetAt <= now) buckets.delete(storedKey);
  }
  return {
    allowed: bucket.attempts < MAX_ATTEMPTS,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    fail() { bucket!.attempts += 1; },
    reset() { buckets.delete(key); },
  };
}
