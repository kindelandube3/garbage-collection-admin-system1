# Ops Runbook (Phase 3 hardening)

## What was hardened in code

- **Opt-out scoping (security):** WhatsApp STOP/unsubscribe updates are scoped by `company_id` + `whatsapp_number` (no cross-company updates).
- **Login rate limiting:** `/api/auth/login` enforces per-IP and per-email+IP limits and returns `429` with `Retry-After` when exceeded.
- **Staff roles:** Admin staff creation/update accepts all supported roles (`admin, finance, operations, supervisor, support, fleet_manager`).
- **Audit logging:** Key actions write best-effort rows to `audit_logs` (staff/company changes, billing run, payments, message queue/process, WhatsApp opt-out). Admin overview reads real audit logs when present and falls back to derived activity.

## Required DB migration (audit logs)

The live Supabase project must have the `audit_logs` table from:
- `supabase/migrations/0002_enterprise_constraints_and_audit.sql`

Apply it in the Supabase SQL Editor (or via your migration pipeline) before expecting audit entries to persist. The app will not crash if the table is missing (audit writes are best-effort), but audit history will not be stored until applied.

## Backups

Run a JSON export backup (reads `.env.local` / env; does not print secrets):

```powershell
node scripts/backup-supabase.mjs
```

Output: `backups/<timestamp>/` (gitignored). This is an operational export, not a replacement for Supabase PITR/pg_dump.

## Staging deployment (recommended before pilot)

1. Create a **staging Supabase** project and apply migrations in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_enterprise_constraints_and_audit.sql`
   - `supabase/migrations/0003_enterprise_saas_platform.sql`
   - `supabase/migrations/0004_customer_portal.sql`
   - `supabase/migrations/0005_customer_number_global_unique.sql`
2. In Vercel, create a staging environment with server-side env vars:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `AUTH_SECRET` (strong random, >= 16 chars)
   - `WHATSAPP_*` (use mock/test values for staging; keep `WHATSAPP_MODE=mock` unless intentionally testing real sends)
   - `NEXT_PUBLIC_APP_NAME=invcflow` (optional)
3. Deploy the same commit/branch to staging and run smoke tests:
   - login/logout, role access
   - create/edit customer, bill run, record payment
   - queue WhatsApp (mock mode), confirm opt-out handling
   - admin overview shows audit activity
4. Only after staging sign-off, promote to production.

## Pilot checklist

- Confirm real company/area/plan/customer data imported correctly.
- Confirm staff accounts/roles for pilot users.
- Confirm WhatsApp is in mock mode until Meta sender is approved.
- Confirm backup schedule/owner.
- Confirm who reviews `audit_logs` / admin activity.

## WhatsApp (Meta) production setup

The app supports three modes:
- `WHATSAPP_MODE=mock` (default): no real sends.
- `WHATSAPP_MODE=meta_test` (or legacy `meta`): real Meta API, but only to `WHATSAPP_TEST_RECIPIENT_NUMBER`.
- `WHATSAPP_MODE=meta_production`: real sends to real recipients (use only after approval/go-live).

Required env vars for production:
- `WHATSAPP_MODE=meta_production`
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_VERIFY_TOKEN` (random string you also set in Meta webhook config)
- `WHATSAPP_APP_SECRET` (required for webhook signature verification in production)

Meta dashboard steps:
1. In Meta App > WhatsApp > API Setup, confirm the production phone number and generate a permanent/system-user access token.
2. In Meta App > WhatsApp > Configuration, set webhook callback URL to:
   `https://<your-domain>/api/webhooks/whatsapp`
   and verify token to the same `WHATSAPP_VERIFY_TOKEN`.
3. Subscribe webhook fields for messages (at minimum inbound messages) so STOP/UNSUBSCRIBE is received.
4. Ensure templates used by the app are approved (`billing_reminder`, `bill_due_5_days`, `payment_confirmation`, `collection_schedule_update`, and any others used).
5. Keep `WHATSAPP_MODE=meta_test` until you complete a real test to your own number; then switch to `meta_production`.
6. Monitor `/api/messages` logs and Meta webhook deliveries after go-live.

## Security notes

- RLS is enabled on core tables; this app uses the server-side service role only. Do not expose service role keys to the client.
- `.env.local` contains secrets and is gitignored; never commit it.
- Login endpoint now rate-limits attempts; consider WAF/rate limits at the edge in production too.
- WhatsApp webhook verifies `x-hub-signature-256` when `WHATSAPP_APP_SECRET` is configured; in production mode the secret is required.

## Customer Self-Service Portal

### Required DB migrations

Apply in order (SQL Editor or migration pipeline) before using the portal:
- `supabase/migrations/0004_customer_portal.sql` (portal accounts, hashed activation/reset tokens, customer notifications, payment submissions, `customer_visible_response` columns)
- `supabase/migrations/0005_customer_number_global_unique.sql` (globally unique customer numbers for portal login)

### How customer access works

1. A staff **admin** opens **Admin > Customer Portal Accounts**, selects a customer, and clicks **Generate activation link**.
   - The first invitation assigns a unique customer number (for example `INVC-000001`) to the customer and creates their portal account.
   - The secure link (72-hour expiry, single-use, token stored only as a SHA-256 hash) is shown once to the admin for delivery through an approved channel. No SMS/email provider is configured by default, so delivery is **admin-controlled/manual**.
2. **Direct creation (optional):** the admin can instead set an initial/reset password in the **Create account with password** box and click **Create account with password** (or **Set password directly** if the customer already has an account). This creates/activates the portal account immediately, stores only the scrypt hash, and invalidates any outstanding activation/reset links. The password is never returned by the API and cannot be viewed later; share it with the customer through an approved channel.
3. With the link flow, the customer opens the link (`/portal/activate?token=...`) and sets a password (minimum 8 characters, hashed with scrypt).
4. The customer signs in at `/portal` with their **customer number + password**. A separate HTTP-only cookie (`gc_customer_session`, 7-day expiry) is issued; it is domain-separated from staff session cookies.
5. Forgot password: the customer can submit a reset request at `/portal/reset` (customer number + registered phone). No token is shown or sent automatically; the admin either generates a **Reset link** from the admin panel and shares it (reset links use `/portal/reset?token=...`), or sets a new password directly with **Set password directly** and shares it.
6. Admins can **Disable/Enable** portal access per customer. Deactivated accounts are rejected server-side on every portal API call (HTTP 403) and cannot sign in.

Legacy `/api/portal` phone-number lookup is disabled (HTTP 410). Customer portal pages live under `/portal` (`/portal`, `/portal/activate`, `/portal/reset`, `/portal/account`) and are protected by `src/middleware.ts`; APIs under `/api/portal/*` enforce the customer session + database active/ownership checks server-side.

### Portal features

- **Overview / bills / payment history**: own bills, totals, confirmed payments, and payment submissions only.
- **Make payment (manual verification flow)**: no live payment gateway is configured. A customer submits a payment claim (bill, amount, method, reference). This creates a `customer_payment_submissions` record with status `submitted` and **never changes the bill**. Duplicate references and over-submission against pending submissions are rejected server-side. No card details are collected or stored.
- **Admin/finance verification**: **Admin > Portal Payment Submissions** (also shown on the Finance page for finance staff) lists submissions. **Verify** records a real payment through the existing billing service (which updates the bill/status and writes the audit trail); **Reject** notifies the customer. Verifications are claimed atomically so concurrent requests cannot double-record.
- **Collection schedule & team**: active schedules and area-assigned drivers/vehicles for the customer's area, plus recent area collections. Missing assignments display as "Unassigned". No driver/staff personal contact details are exposed.
- **Support**: customers create service requests and complaints (unique `REQ-...` / `CMP-...` reference codes) and see statuses plus `customer_visible_response` when staff add one.
- **Notifications**: in-portal notifications (`customer_notifications`); external delivery only when a provider is configured.
- **Profile**: customer may update phone/WhatsApp number and email only, and must confirm their current password. Name, address, area, plan, and ownership changes are admin-managed.

### Enabling live payments or external notifications later

- Payments: implement a provider adapter and verified webhook/callback before marking a submission `verified` automatically. Until then, keep the manual admin verification workflow and do not display submissions as confirmed.
- Notifications/activation delivery: integrate an SMS/email/WhatsApp provider to send the admin-generated links instead of manual sharing. Until then, share links through your approved channel.

### RLS notes

- `customer_portal_accounts`, `customer_portal_tokens`, `customer_notifications`, and `customer_payment_submissions` have RLS enabled with no permissive `anon`/`authenticated` policies. All portal data access happens server-side via the service role and is always scoped by `company_id` and `customer_id` from the verified customer session.
