type AttemptBucket = { count: number; resetAt: number; };
type RateLimitStore = { ip: Map<string, AttemptBucket>; ipId: Map<string, AttemptBucket>; };

const WINDOW_MS = 10 * 60 * 1000;
const MAX_IP_ATTEMPTS = 20;
const MAX_IP_ID_ATTEMPTS = 8;

function getStore(): RateLimitStore {
  const g = globalThis as typeof globalThis & { __gcCustomerLoginRateLimit?: RateLimitStore };
  if (!g.__gcCustomerLoginRateLimit) g.__gcCustomerLoginRateLimit = { ip: new Map(), ipId: new Map() };
  return g.__gcCustomerLoginRateLimit;
}

function prune(map: Map<string, AttemptBucket>, now: number) {
  if (map.size < 500) return;
  for (const [key, bucket] of map.entries()) {
    if (bucket.resetAt <= now) map.delete(key);
  }
}

function hit(map: Map<string, AttemptBucket>, key: string, now: number, limit: number) {
  const existing = map.get(key);
  if (!existing || existing.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (existing.count >= limit) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function getClientIp(request: Request): string {
  const h = request.headers;
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 120);
  }
  const realIp = h.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 120);
  return "unknown";
}

export function checkCustomerLoginRateLimit(params: { ip: string; customerNumber: string }) {
  const now = Date.now();
  const store = getStore();
  prune(store.ip, now);
  prune(store.ipId, now);
  const ipKey = params.ip || "unknown";
  const idKey = `${ipKey}::${(params.customerNumber || "").trim().toUpperCase() || "no-id"}`;
  const ipResult = hit(store.ip, ipKey, now, MAX_IP_ATTEMPTS);
  const idResult = hit(store.ipId, idKey, now, MAX_IP_ID_ATTEMPTS);
  if (!ipResult.allowed || !idResult.allowed) {
    return { allowed: false, retryAfterSeconds: Math.max(ipResult.retryAfterSeconds, idResult.retryAfterSeconds) };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearCustomerLoginRateLimit(params: { ip: string; customerNumber: string }) {
  const store = getStore();
  const ipKey = params.ip || "unknown";
  const idKey = `${ipKey}::${(params.customerNumber || "").trim().toUpperCase() || "no-id"}`;
  store.ipId.delete(idKey);
}
