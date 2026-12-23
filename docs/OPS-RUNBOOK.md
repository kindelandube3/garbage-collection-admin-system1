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
   - `supabase/migrations/0003_enterprise_saas_platform.sql` (if used)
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
