/**
 * Simple in-memory login rate limiter (per-IP and per email+IP).
 * Best-effort protection for single-node deployments; resets on server restart.
 */

type AttemptBucket = {
  count: number;
  resetAt: number;
};

type RateLimitStore = {
  ip: Map<string, AttemptBucket>;
  ipEmail: Map<string, AttemptBucket>;
};

const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_IP_ATTEMPTS = 20;
const MAX_IP_EMAIL_ATTEMPTS = 8;

function getStore(): RateLimitStore {
  const g = globalThis as typeof globalThis & {
    __gcLoginRateLimit?: RateLimitStore;
  };
  if (!g.__gcLoginRateLimit) {
    g.__gcLoginRateLimit = { ip: new Map(), ipEmail: new Map() };
  }
  return g.__gcLoginRateLimit;
}

function prune(map: Map<string, AttemptBucket>, now: number) {
  if (map.size < 500) return;
  for (const [key, bucket] of map.entries()) {
    if (bucket.resetAt <= now) map.delete(key);
  }
}

function hit(
  map: Map<string, AttemptBucket>,
  key: string,
  now: number,
  limit: number
): { allowed: boolean; retryAfterSeconds: number } {
  const existing = map.get(key);
  if (!existing || existing.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function getLoginClientIp(request: Request): string {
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

export function checkLoginRateLimit(params: {
  ip: string;
  email: string;
}): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const store = getStore();
  prune(store.ip, now);
  prune(store.ipEmail, now);

  const ipKey = params.ip || "unknown";
  const emailKey = `${ipKey}::${params.email.trim().toLowerCase() || "no-email"}`;

  const ipResult = hit(store.ip, ipKey, now, MAX_IP_ATTEMPTS);
  const emailResult = hit(store.ipEmail, emailKey, now, MAX_IP_EMAIL_ATTEMPTS);

  if (!ipResult.allowed || !emailResult.allowed) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        ipResult.retryAfterSeconds,
        emailResult.retryAfterSeconds
      ),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearLoginRateLimit(params: { ip: string; email: string }) {
  const store = getStore();
  const ipKey = params.ip || "unknown";
  const emailKey = `${ipKey}::${params.email.trim().toLowerCase() || "no-email"}`;
  store.ipEmail.delete(emailKey);
  // Keep IP bucket intact so repeated distributed attempts are still limited.
}
