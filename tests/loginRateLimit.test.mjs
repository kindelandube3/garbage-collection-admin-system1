import assert from "node:assert/strict";
import test from "node:test";

// Mirror of src/lib/auth/loginRateLimit.ts logic (kept in sync with source).
const WINDOW_MS = 10 * 60 * 1000;
const MAX_IP_ATTEMPTS = 20;
const MAX_IP_EMAIL_ATTEMPTS = 8;

function createLimiter() {
  return { ip: new Map(), ipEmail: new Map() };
}

function hit(map, key, now, limit) {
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

function check(store, { ip, email }, now) {
  const ipKey = ip || "unknown";
  const emailKey = `${ipKey}::${(email || "").trim().toLowerCase() || "no-email"}`;
  const ipResult = hit(store.ip, ipKey, now, MAX_IP_ATTEMPTS);
  const emailResult = hit(store.ipEmail, emailKey, now, MAX_IP_EMAIL_ATTEMPTS);
  if (!ipResult.allowed || !emailResult.allowed) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(ipResult.retryAfterSeconds, emailResult.retryAfterSeconds),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

function clearEmailBucket(store, { ip, email }) {
  const ipKey = ip || "unknown";
  const emailKey = `${ipKey}::${(email || "").trim().toLowerCase() || "no-email"}`;
  store.ipEmail.delete(emailKey);
}

test("login rate limit: allows attempts under threshold", () => {
  const store = createLimiter();
  const now = Date.now();
  for (let i = 0; i < MAX_IP_EMAIL_ATTEMPTS; i++) {
    const res = check(store, { ip: "1.2.3.4", email: "user@example.com" }, now);
    assert.equal(res.allowed, true);
  }
});

test("login rate limit: blocks after email+ip threshold", () => {
  const store = createLimiter();
  const now = Date.now();
  for (let i = 0; i < MAX_IP_EMAIL_ATTEMPTS; i++) {
    check(store, { ip: "1.2.3.4", email: "user@example.com" }, now);
  }
  const blocked = check(store, { ip: "1.2.3.4", email: "user@example.com" }, now + 1000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);
});

test("login rate limit: different emails do not share email bucket on same IP", () => {
  const store = createLimiter();
  const now = Date.now();
  for (let i = 0; i < MAX_IP_EMAIL_ATTEMPTS; i++) {
    check(store, { ip: "1.2.3.4", email: "a@example.com" }, now);
  }
  const other = check(store, { ip: "1.2.3.4", email: "b@example.com" }, now);
  assert.equal(other.allowed, true);
});

test("login rate limit: clearing email bucket allows legitimate retry after success", () => {
  const store = createLimiter();
  const now = Date.now();
  for (let i = 0; i < MAX_IP_EMAIL_ATTEMPTS; i++) {
    check(store, { ip: "1.2.3.4", email: "user@example.com" }, now);
  }
  clearEmailBucket(store, { ip: "1.2.3.4", email: "user@example.com" });
  const afterClear = check(store, { ip: "1.2.3.4", email: "user@example.com" }, now);
  assert.equal(afterClear.allowed, true);
});

test("login rate limit: window resets after expiry", () => {
  const store = createLimiter();
  const now = Date.now();
  for (let i = 0; i < MAX_IP_EMAIL_ATTEMPTS; i++) {
    check(store, { ip: "1.2.3.4", email: "user@example.com" }, now);
  }
  const afterWindow = check(store, { ip: "1.2.3.4", email: "user@example.com" }, now + WINDOW_MS + 1);
  assert.equal(afterWindow.allowed, true);
});
