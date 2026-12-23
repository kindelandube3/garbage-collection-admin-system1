import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import test from "node:test";

// Ensure a deterministic secret exists before importing the session module.
process.env.AUTH_SECRET = process.env.AUTH_SECRET || "test-only-auth-secret-0123456789abcdef";

const portalTokens = await import("../src/lib/auth/portalTokens.ts");
const customerSession = await import("../src/lib/auth/customerSession.ts");
const portalRateLimit = await import("../src/lib/auth/customerLoginRateLimit.ts");
const password = await import("../src/lib/auth/password.ts");
const billingMath = await import("../src/lib/billingMath.ts");

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// ---------------------------------------------------------------------------
// Customer number generation & validation
// ---------------------------------------------------------------------------

test("customer number: formats sequential numbers with zero padding", () => {
  assert.equal(portalTokens.formatCustomerNumber(1), "INVC-000001");
  assert.equal(portalTokens.formatCustomerNumber(42), "INVC-000042");
  assert.equal(portalTokens.formatCustomerNumber(1234567), "INVC-1234567");
  assert.equal(portalTokens.formatCustomerNumber(7, "acme"), "ACME-000007");
  assert.equal(portalTokens.formatCustomerNumber(0), "INVC-000001");
});

test("customer number: normalizes case/whitespace and validates supported formats", () => {
  assert.equal(portalTokens.normalizeCustomerNumber("  invc-000001 "), "INVC-000001");
  assert.equal(portalTokens.normalizeCustomerNumber("invc - 000001"), "INVC-000001");
  assert.equal(portalTokens.isValidCustomerNumber("INVC-000001"), true);
  assert.equal(portalTokens.isValidCustomerNumber("invc-000001"), true);
  assert.equal(portalTokens.isValidCustomerNumber("AB"), false);
  assert.equal(portalTokens.isValidCustomerNumber("INVC 000001"), true, "spaces are normalized away before validation");
  assert.equal(portalTokens.isValidCustomerNumber("INVC/000001"), false);
  assert.equal(portalTokens.isValidCustomerNumber("<script>alert(1)</script>"), false);
  assert.equal(portalTokens.isValidCustomerNumber(""), false);
});

test("customer number: generated sequences are unique for sequential inputs", () => {
  const numbers = new Set();
  for (let i = 1; i <= 500; i += 1) numbers.add(portalTokens.formatCustomerNumber(i));
  assert.equal(numbers.size, 500);
  assert.ok(numbers.has("INVC-000500"));
});

// ---------------------------------------------------------------------------
// Tokens & credentials
// ---------------------------------------------------------------------------

test("portal tokens: generated tokens are random, hashed, and never stored raw", () => {
  const a = portalTokens.generateSecureToken(32);
  const b = portalTokens.generateSecureToken(32);
  assert.notEqual(a, b);
  assert.ok(a.length >= 40);
  const hashA = portalTokens.hashToken(a);
  assert.match(hashA, /^[0-9a-f]{64}$/);
  assert.equal(hashA, portalTokens.hashToken(a));
  assert.notEqual(hashA, portalTokens.hashToken(b));
  assert.equal(hashA.includes(a), false);
});

test("passwords: hashed with a random salt and verified in constant time", () => {
  const hash1 = password.hashPassword("PortalPass123!");
  const hash2 = password.hashPassword("PortalPass123!");
  assert.notEqual(hash1, hash2);
  assert.equal(hash1.includes("PortalPass123!"), false);
  assert.equal(password.verifyPassword("PortalPass123!", hash1), true);
  assert.equal(password.verifyPassword("wrong-password", hash1), false);
  assert.equal(password.verifyPassword("PortalPass123!", "not-a-valid-hash"), false);
});

// ---------------------------------------------------------------------------
// Customer session cookie / token
// ---------------------------------------------------------------------------

test("customer session: signed token round-trips and preserves identity", async () => {
  const token = await customerSession.signCustomerSessionToken({
    accountId: "11111111-1111-1111-1111-111111111111",
    customerId: "22222222-2222-2222-2222-222222222222",
    companyId: "33333333-3333-3333-3333-333333333333",
    customerNumber: "INVC-000001",
    fullName: "Test Customer",
  });
  const payload = await customerSession.verifyCustomerSessionToken(token);
  assert.ok(payload);
  assert.equal(payload.accountId, "11111111-1111-1111-1111-111111111111");
  assert.equal(payload.customerId, "22222222-2222-2222-2222-222222222222");
  assert.equal(payload.companyId, "33333333-3333-3333-3333-333333333333");
  assert.equal(payload.customerNumber, "INVC-000001");
  assert.equal(payload.fullName, "Test Customer");
  assert.ok(payload.exp > Math.floor(Date.now() / 1000));
});

test("customer session: tampered, malformed and expired tokens are rejected", async () => {
  const token = await customerSession.signCustomerSessionToken({
    accountId: "a",
    customerId: "c",
    companyId: "co",
    customerNumber: "INVC-000001",
    fullName: "Test Customer",
  });
  assert.equal(await customerSession.verifyCustomerSessionToken(undefined), null);
  assert.equal(await customerSession.verifyCustomerSessionToken(""), null);
  assert.equal(await customerSession.verifyCustomerSessionToken("garbage"), null);
  assert.equal(await customerSession.verifyCustomerSessionToken(`${token}x`), null);

  const [payloadPart, sigPart] = token.split(".");
  const decoded = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
  decoded.customerNumber = "INVC-000002";
  const tampered = `${Buffer.from(JSON.stringify(decoded)).toString("base64url")}.${sigPart}`;
  assert.equal(await customerSession.verifyCustomerSessionToken(tampered), null);
});

test("customer session: token signed with the staff key (no domain separation) is rejected", async () => {
  const future = Math.floor(Date.now() / 1000) + 3600;
  const payload = {
    accountId: "a",
    customerId: "c",
    companyId: "co",
    customerNumber: "INVC-000001",
    fullName: "Test Customer",
    exp: future,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", process.env.AUTH_SECRET)
    .update(encoded)
    .digest("base64url");
  assert.equal(await customerSession.verifyCustomerSessionToken(`${encoded}.${signature}`), null);
  assert.equal(customerSession.CUSTOMER_SESSION_COOKIE_NAME, "gc_customer_session");
});

// ---------------------------------------------------------------------------
// Customer login rate limiting
// ---------------------------------------------------------------------------

test("customer login rate limit: blocks repeated failures for an IP + customer number", () => {
  const ip = "203.0.113.10";
  const customerNumber = "INVC-900001";
  for (let i = 0; i < 8; i += 1) {
    const res = portalRateLimit.checkCustomerLoginRateLimit({ ip, customerNumber });
    assert.equal(res.allowed, true, `attempt ${i + 1} should be allowed`);
  }
  const blocked = portalRateLimit.checkCustomerLoginRateLimit({ ip, customerNumber });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);
});

test("customer login rate limit: per-number bucket does not block other customers on same IP", () => {
  const ip = "203.0.113.20";
  for (let i = 0; i < 9; i += 1) {
    portalRateLimit.checkCustomerLoginRateLimit({ ip, customerNumber: "INVC-900010" });
  }
  const other = portalRateLimit.checkCustomerLoginRateLimit({ ip, customerNumber: "INVC-900011" });
  assert.equal(other.allowed, true);
});

test("customer login rate limit: successful login clears the number bucket", () => {
  const ip = "203.0.113.30";
  const customerNumber = "INVC-900020";
  for (let i = 0; i < 8; i += 1) {
    portalRateLimit.checkCustomerLoginRateLimit({ ip, customerNumber });
  }
  assert.equal(portalRateLimit.checkCustomerLoginRateLimit({ ip, customerNumber }).allowed, false);
  portalRateLimit.clearCustomerLoginRateLimit({ ip, customerNumber });
  assert.equal(portalRateLimit.checkCustomerLoginRateLimit({ ip, customerNumber }).allowed, true);
});

test("customer login rate limit: client IP is taken from the first forwarded address", () => {
  const reqA = new Request("http://localhost/api/portal/auth/login", {
    headers: { "x-forwarded-for": "198.51.100.7, 10.0.0.1" },
  });
  assert.equal(portalRateLimit.getClientIp(reqA), "198.51.100.7");
  const reqB = new Request("http://localhost/api/portal/auth/login");
  assert.equal(portalRateLimit.getClientIp(reqB), "unknown");
});

// ---------------------------------------------------------------------------
// Payment rules used by the portal flow (real billingMath import)
// ---------------------------------------------------------------------------

test("portal payments: billing math rejects overpayment and accepts partial/full payment", () => {
  const bill = { amountDue: 100, amountPaid: 40 };
  assert.equal(billingMath.validatePaymentAgainstBill(bill.amountDue, bill.amountPaid, 70).valid, false);
  const partial = billingMath.validatePaymentAgainstBill(bill.amountDue, bill.amountPaid, 30);
  assert.equal(partial.valid, true);
  assert.equal(partial.nextStatus, "part_paid");
  const full = billingMath.validatePaymentAgainstBill(bill.amountDue, bill.amountPaid, 60);
  assert.equal(full.valid, true);
  assert.equal(full.nextStatus, "paid");
  assert.equal(billingMath.validatePaymentAgainstBill(100, 100, 10).valid, false);
});

// ---------------------------------------------------------------------------
// Source-level security regression tests (route wiring, ownership scoping, RLS)
// ---------------------------------------------------------------------------

test("legacy insecure phone-number portal endpoint is disabled", () => {
  const src = read("src/app/api/portal/route.ts");
  assert.match(src, /status:\s*410/);
  assert.doesNotMatch(src, /\.from\("customers"\)/);
});

test("every protected portal API route requires a customer session", () => {
  const protectedRoutes = [
    "src/app/api/portal/auth/me/route.ts",
    "src/app/api/portal/auth/change-password/route.ts",
    "src/app/api/portal/account/route.ts",
    "src/app/api/portal/payments/route.ts",
    "src/app/api/portal/requests/route.ts",
    "src/app/api/portal/notifications/route.ts",
    "src/app/api/portal/profile/route.ts",
  ];
  for (const route of protectedRoutes) {
    const src = read(route);
    assert.match(src, /requireCustomerSession\(request[\s,)]/, `${route} must call requireCustomerSession`);
    assert.doesNotMatch(src, /requireApiSession/, `${route} must not accept staff sessions`);
  }
});

test("portal API routes scope data access by the session company and customer", () => {
  const payments = read("src/app/api/portal/payments/route.ts");
  assert.match(payments, /const \{ companyId, customerId \} = auth\.session/);
  assert.match(payments, /\.eq\("company_id", companyId\)\s*\.eq\("customer_id", customerId\)\s*\.eq\("id", billId\)/);

  const account = read("src/app/api/portal/account/route.ts");
  assert.match(account, /const \{ companyId, customerId, customerNumber \} = auth\.session/);
  assert.match(account, /\.eq\("company_id", companyId\)\s*\.eq\("id", customerId\)/);
  assert.match(account, /getCustomerStatement\(companyId, customerId\)/);

  const notifications = read("src/app/api/portal/notifications/route.ts");
  assert.match(notifications, /\.eq\("company_id", auth\.session\.companyId\)\.eq\("customer_id", auth\.session\.customerId\)/);

  const profile = read("src/app/api/portal/profile/route.ts");
  assert.match(profile, /\.eq\("company_id", companyId\)\.eq\("id", customerId\)/);
  assert.doesNotMatch(profile, /full_name\s*[:=]|customer_number\s*[:=]|area_id|plan_id/, "profile must never allow editing full_name, customer_number, area_id, or plan_id");
});

test("customers can never mark bills paid directly", () => {
  const payments = read("src/app/api/portal/payments/route.ts");
  assert.doesNotMatch(payments, /recordBillPayment|updateBillPaymentState|createPaymentRecord/);
  assert.match(payments, /status:\s*"submitted"/);
  const account = read("src/app/api/portal/account/route.ts");
  assert.doesNotMatch(account, /recordBillPayment|updateBillPaymentState/);
});

test("portal payment submissions block duplicate references and over-submission", () => {
  const payments = read("src/app/api/portal/payments/route.ts");
  assert.match(payments, /A payment submission with this reference already exists/);
  assert.match(payments, /pendingTotal \+ amount\) > balance|roundMoney\(pendingTotal \+ amount\) > balance/);
  assert.match(payments, /in\("status", \["pending", "submitted"\]\)/);
});

test("admin payment verification is atomic, audited, and uses the billing service", () => {
  const src = read("src/app/api/admin/payment-submissions/route.ts");
  assert.match(src, /requireApiSession\(request, \["admin", "finance"\]\)/);
  assert.match(src, /recordBillPayment\(/);
  assert.match(src, /\.in\("status", \["pending", "submitted"\]\)/);
  assert.match(src, /This submission has already been processed/);
  assert.match(src, /customer_portal\.payment_submission_verified/);
  assert.match(src, /customer_portal\.payment_submission_rejected/);
  assert.match(src, /\.eq\("company_id", companyId\)/);
});

test("admin customer portal management routes require a staff admin session and scope by company", () => {
  const list = read("src/app/api/admin/customer-portal/route.ts");
  assert.match(list, /requireApiSession\(request, \["admin"\]\)/);
  assert.match(list, /listCustomerPortalAccounts\(auth\.session\.companyId\)/);
  assert.match(list, /createPortalInvitation\(/);

  const one = read("src/app/api/admin/customer-portal/[customerId]/route.ts");
  assert.match(one, /requireApiSession\(request, \["admin"\]\)/);
  assert.match(one, /auth\.session\.companyId/);
});

test("admin direct account creation hashes the password, activates the account, and never echoes secrets", () => {
  const route = read("src/app/api/admin/customer-portal/route.ts");
  assert.match(route, /requireApiSession\(request, \["admin"\]\)/);
  assert.match(route, /if \(body\.mode === "direct"\)/);
  assert.match(route, /createDirectPortalAccount\(/);
  assert.match(route, /password: typeof body\.password === "string" \? body\.password : ""/);
  assert.doesNotMatch(route, /password_hash|password:\s*result/);
  assert.match(route, /createPortalInvitation\(/, "activation-link flow must remain available");

  const service = read("src/services/customerPortalService.ts");
  const fnStart = service.indexOf("export async function createDirectPortalAccount");
  const fnEnd = service.indexOf("\nexport async function", fnStart + 10);
  const fn = service.slice(fnStart, fnEnd > fnStart ? fnEnd : undefined);
  assert.ok(fnStart >= 0 && fn.length > 0);
  assert.match(fn, /if \(password\.length < 8\) throw new ValidationError/);
  assert.match(fn, /if \(password\.length > 128\) throw new ValidationError/);
  assert.match(fn, /ensureCustomerPortalAccount\(/);
  assert.match(fn, /password_hash: hashPassword\(password\)/);
  assert.match(fn, /is_activated: true/);
  assert.match(fn, /invalidatePortalTokens\(ensured\.account\.id, "activation"\)/);
  assert.match(fn, /invalidatePortalTokens\(ensured\.account\.id, "password_reset"\)/);
  assert.match(fn, /action: "customer_portal\.direct_password_set"/);
  const returnLine = fn.slice(fn.lastIndexOf("return {"));
  assert.doesNotMatch(returnLine, /password_hash|password:/);
});

test("admin portal accounts panel exposes direct password creation", () => {
  const src = read("src/components/admin/CustomerPortalAccountsPanel.tsx");
  assert.match(src, /mode: "direct", password: directPassword/);
  assert.match(src, /id="portal-direct-password"/);
  assert.match(src, /type=\{showPassword \? "text" : "password"\}/);
  assert.match(src, /directPassword\.length < 8/);
  assert.match(src, /setDirectPassword\(""\)/, "password must be cleared from component state after success");
  assert.match(src, /generate\("activation"\)/, "activation-link flow must remain available");
});

test("portal login route rate-limits, sets an HTTP-only cookie, and never returns the session token in JSON", () => {
  const src = read("src/app/api/portal/auth/login/route.ts");
  assert.match(src, /checkCustomerLoginRateLimit/);
  assert.match(src, /status:\s*429/);
  assert.match(src, /Retry-After/);
  assert.match(src, /httpOnly:\s*true/);
  assert.match(src, /sameSite:\s*"lax"/);
  assert.match(src, /secure:\s*process\.env\.NODE_ENV === "production"/);
  assert.doesNotMatch(src, /token:/);
});

test("portal activation/reset validates hashed tokens and deactivated accounts", () => {
  const service = read("src/services/customerPortalService.ts");
  assert.match(service, /findValidPortalToken\(hashToken\(token\), params\.purpose\)/);
  assert.match(service, /if \(!account\.is_active\) throw new ValidationError/);
  assert.match(service, /markPortalTokenUsed\(tokenRow\.id\)/);
  assert.match(service, /invalidatePortalTokens\(account\.id, params\.purpose\)/);
  assert.match(service, /const passwordHash = hashPassword\(password\)/);
  assert.match(service, /password_hash: passwordHash/);
  assert.match(service, /if \(!account\.is_active \|\| !account\.is_activated \|\| !account\.password_hash\) return null/);
  assert.match(service, /verifyPassword\(password, account\.password_hash\)/);
});

test("deactivated portal accounts are rejected server-side on every request", () => {
  const src = read("src/lib/auth/requireCustomerSession.ts");
  assert.match(src, /if \(!data\.is_active\)/);
  assert.match(src, /status:\s*403/);
  assert.match(src, /\.eq\("id", session\.accountId\)\s*\.eq\("company_id", session\.companyId\)\s*\.eq\("customer_id", session\.customerId\)/);
});

test("portal repository never exposes password_hash in mapped accounts", () => {
  const src = read("src/repositories/customerPortalRepository.ts");
  assert.doesNotMatch(src, /password_hash:\s*\(row\.password_hash/);
  assert.doesNotMatch(src, /password_hash:\s*string \| null;/);
  assert.match(src, /intentionally never mapped out of the repository layer/);
});

test("customer portal session is separate from staff session", () => {
  const customerSessionSrc = read("src/lib/auth/customerSession.ts");
  const staffSessionSrc = read("src/lib/auth/session.ts");
  assert.match(customerSessionSrc, /CUSTOMER_SESSION_COOKIE_NAME = "gc_customer_session"/);
  assert.doesNotMatch(staffSessionSrc, /gc_customer_session/);
  assert.match(customerSessionSrc, /customer-portal-session:/);
});

test("middleware protects /portal pages and keeps staff routes protected", () => {
  const src = read("src/middleware.ts");
  assert.match(src, /CUSTOMER_SESSION_COOKIE_NAME/);
  assert.match(src, /verifyCustomerSessionToken/);
  assert.match(src, /pathname === "\/portal" \|\| pathname\.startsWith\("\/portal\/"\)/);
  assert.match(src, /"\/portal",\s*"\/portal\/:path\*"/);
  assert.match(src, /verifySessionToken\(token\)/);
  assert.match(src, /canRoleAccessPath\(session\.role, pathname\)/);
});

test("portal migrations enable RLS, hash-only tokens, and global customer-number uniqueness", () => {
  const m4 = read("supabase/migrations/0004_customer_portal.sql");
  for (const table of [
    "customer_portal_accounts",
    "customer_portal_tokens",
    "customer_notifications",
    "customer_payment_submissions",
  ]) {
    assert.match(m4, new RegExp(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`));
  }
  assert.match(m4, /token_hash TEXT NOT NULL/);
  assert.doesNotMatch(m4, /\btoken TEXT\b/, "raw portal tokens must never be stored");
  assert.match(m4, /CHECK \(status IN \('pending', 'submitted', 'verified', 'rejected', 'cancelled'\)\)/);

  const m5 = read("supabase/migrations/0005_customer_number_global_unique.sql");
  assert.match(m5, /CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_portal_accounts_customer_number_global/);
  assert.match(m5, /CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_customer_number_global/);

  const m6 = read("supabase/migrations/0006_portal_must_change_password.sql");
  assert.match(m6, /ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE/);
});

test("yearly customer ID and CSPRNG temporary password generation work securely", async () => {
  const { formatYearlyCustomerNumber, generateTemporaryPassword, isValidCustomerNumber } =
    await import("../src/lib/auth/portalTokens.ts");

  const id1 = formatYearlyCustomerNumber(1, 2026);
  const id2 = formatYearlyCustomerNumber(2, 2026);
  assert.equal(id1, "INV-2026-0001");
  assert.equal(id2, "INV-2026-0002");
  assert.equal(isValidCustomerNumber(id1), true);

  const dynamicYearId = formatYearlyCustomerNumber(12);
  assert.equal(dynamicYearId, `INV-${new Date().getUTCFullYear()}-0012`);

  const p1 = generateTemporaryPassword(12);
  const p2 = generateTemporaryPassword(12);
  assert.equal(p1.length, 12);
  assert.notEqual(p1, p2);
  assert.match(p1, /[A-Z]/);
  assert.match(p1, /[a-z]/);
  assert.match(p1, /[2-9]/);
  assert.match(p1, /[!@#$%&*\-_]/);
});

test("forced first-login password change cannot be bypassed in middleware or APIs", () => {
  const mw = read("src/middleware.ts");
  assert.match(mw, /customerSession\?\.mustChangePassword/);
  assert.match(mw, /\/portal\/change-password/);

  const guard = read("src/lib/auth/requireCustomerSession.ts");
  assert.match(guard, /must_change_password/);
  assert.match(guard, /allowPasswordChangeRequired/);
  assert.match(guard, /status:\s*403/);

  const changeApi = read("src/app/api/portal/auth/change-password/route.ts");
  assert.match(changeApi, /allowPasswordChangeRequired:\s*true/);
  assert.match(changeApi, /mustChangePassword:\s*false/);

  const service = read("src/services/customerPortalService.ts");
  assert.match(service, /generateTemporaryCredentials/);
  assert.match(service, /changePortalPassword/);
  assert.match(service, /must_change_password:\s*true/);
  assert.match(service, /must_change_password:\s*false/);
});

test("admin credential generator UI exposes one-time copy and never displays password_hash", () => {
  const panel = read("src/components/admin/CustomerPortalAccountsPanel.tsx");
  assert.match(panel, /Generate Credentials/);
  assert.match(panel, /Copy Credentials/);
  assert.match(panel, /mode:\s*"generate"/);
  assert.doesNotMatch(panel, /password_hash/);
});

test("customer portal sidebar shell implements grouped dark graphite layout", () => {
  const shell = read("src/components/portal/CustomerPortalShell.tsx");
  assert.match(shell, /OVERVIEW/);
  assert.match(shell, /WASTE COLLECTION/);
  assert.match(shell, /ACCOUNT MANAGEMENT/);
  assert.match(shell, /SUPPORT/);
  assert.match(shell, /eco-sidebar/);
  assert.match(shell, /eco-nav-active/);
  assert.match(shell, /Collapse sidebar/);
});

test("google oauth state signing + PKCE request round-trips and rejects tampering", async () => {
  process.env.AUTH_SECRET = "test-secret-for-unit-tests-at-least-32-chars";
  process.env.GOOGLE_OAUTH_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
  process.env.GOOGLE_OAUTH_CLIENT_SECRET = "test-client-secret";
  const { createGoogleOAuthRequest, verifyGoogleOAuthStateCookie } = await import(
    "../src/lib/auth/googleOAuth.ts"
  );

  const req = createGoogleOAuthRequest("http://localhost:3000/api/portal/auth/google/callback");
  assert.match(req.authUrl, /^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/);
  assert.match(req.authUrl, /code_challenge_method=S256/);
  assert.match(req.authUrl, /prompt=select_account/);

  const verified = verifyGoogleOAuthStateCookie(req.signedStateCookie);
  assert.ok(verified);
  assert.ok(verified.state.length > 10);
  assert.ok(verified.codeVerifier.length > 10);

  // Tampered state cookie must fail verification
  assert.equal(verifyGoogleOAuthStateCookie(`${req.signedStateCookie}tampered`), null);
});

test("google oauth callback enforces verified email, handles cancel, and prevents duplicate accounts", () => {
  const oauthLib = read("src/lib/auth/googleOAuth.ts");
  assert.match(oauthLib, /userJson\.email_verified !== true/);
  assert.match(oauthLib, /https:\/\/oauth2\.googleapis\.com\/token/);
  assert.match(oauthLib, /https:\/\/openidconnect\.googleapis\.com\/v1\/userinfo/);

  const callback = read("src/app/api/portal/auth/google/callback/route.ts");
  assert.match(callback, /access_denied/);
  assert.match(callback, /verifyGoogleOAuthStateCookie/);
  assert.match(callback, /findOrCreateGooglePortalCustomer/);
  assert.match(callback, /CUSTOMER_SESSION_COOKIE_NAME/);

  const service = read("src/services/customerPortalService.ts");
  assert.match(service, /findOrCreateGooglePortalCustomer/);
  assert.match(service, /service_status:\s*"pending_activation"/);
  assert.match(service, /customer_portal\.google_registered/);

  const m7 = read("supabase/migrations/0007_google_oauth_customer_portal.sql");
  assert.match(m7, /idx_customers_google_sub_unique/);
  assert.match(m7, /idx_customer_portal_accounts_google_sub_unique/);

  const repo = read("src/repositories/customerRepository.ts");
  assert.match(repo, /customer_number\.ilike/);
  assert.match(repo, /email\.ilike/);
});
