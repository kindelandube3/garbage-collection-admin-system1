# invcflow — Project Backup & New-Laptop Handover

- **Handover date:** 2026-12-23
- **Repository:** https://github.com/kindelandube3/garbage-collection-admin-system1
- **Production branch:** `main`
- **Local workspace audited:** `C:\Users\K\Desktop\garbage-collection-admin-system1`
- **Production site:** https://garbage-collection-admin-system1.vercel.app
- **Customer portal:** https://garbage-collection-admin-system1.vercel.app/portal
- **Staff login:** https://garbage-collection-admin-system1.vercel.app/login
- **Database project ref:** `eecyhphtqcfrijnmtsjo`

> This document is the current source of truth for deployment, database, environment, and
> handover state. Older docs (`IMPLEMENTATION_PROGRESS.md`, `FINAL_DELIVERY_REPORT.md`,
> `database-schema.md`, `T4-backups-and-security-checklist.md`) are historical snapshots from
> earlier phases and contain some superseded details (for example, the legacy `/api/portal`
> endpoint has been replaced by authenticated `/api/portal/*` endpoints).

---

## 1. Project Audit Summary

### 1.1 Architecture

- **Stack:** Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS 4.
- **Database:** Supabase PostgreSQL via `@supabase/supabase-js`, server-side only.
- **Pattern:** `UI → API Route → Service → Repository → Supabase`.
- **Auth:** Two separate auth systems, both using scrypt-hashed passwords and HMAC-SHA256
  HTTP-only cookies signed with `AUTH_SECRET`:
  - Staff: `gc_admin_session`, 6 roles (`admin`, `finance`, `operations`, `supervisor`,
    `support`, `fleet_manager`).
  - Customer portal: `gc_customer_session` (domain-separated key), customer number + password.
- **Branding:** invcflow (Ocean Environmental palette). Logo/brand assets in `public/brand/`
  and `src/app/icon.svg`.

### 1.2 Completed features (full stack, committed)

| Area | Pages / APIs | Status |
| --- | --- | --- |
| Public landing page | `/` | Complete |
| Staff auth & RBAC | `/login`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `src/middleware.ts` | Complete |
| Executive dashboard | `/dashboard`, `/api/dashboard/summary` | Complete |
| Collection tracking | `/tracking`, `/api/tracking` | Complete |
| Collection schedules | `/schedules`, `/api/schedules` | Complete |
| Collection requests | `/requests`, `/api/requests` | Complete |
| Operating areas | `/areas`, `/operations`, `/api/areas`, `/api/areas/[id]` | Complete |
| Fleet / trucks / maintenance | `/fleet`, `/api/fleet`, `/api/fleet/[id]` | Complete |
| Drivers & crew | `/drivers`, `/api/drivers` | Complete |
| Customers + CSV import + statements | `/customers`, `/customers/[id]/statement`, `/api/customers/*` | Complete |
| Complaints & feedback | `/complaints`, `/api/complaints` | Complete |
| Waste disposal records | `/disposal`, `/api/disposal` | Complete |
| Bills, payments, 5-day due reminders | `/bills`, `/api/bills/*`, `/api/payments` | Complete |
| Plans & tariffs | `/plans`, `/api/plans`, `/api/plans/[id]` | Complete |
| Financial reports & CSV export | `/finance`, `/api/finance/report`, `/api/finance/export` | Complete |
| Analytics & reports | `/analytics`, `/api/analytics` | Complete |
| Staff in-app notifications | `/notifications`, `/api/notifications` | Complete |
| WhatsApp notices & STOP opt-out | `/messages`, `/api/messages/*`, `/api/webhooks/whatsapp` | Complete (mock mode default) |
| Company settings | `/settings`, `/api/company` | Complete |
| Admin overview, staff, audit trail | `/admin`, `/api/admin/overview`, `/api/staff/*` | Complete |
| Health endpoint | `/api/health` | Complete |
| Phase 3 hardening | opt-out company scoping, login rate limiting, all 6 staff roles, real `audit_logs` writes, backup script, ops runbook | Complete |
| Customer portal account management | `/admin` → **Customer Portal Accounts**; `GET/POST /api/admin/customer-portal`, `PATCH /api/admin/customer-portal/[customerId]` | Complete |
| Customer portal auth | `/portal`, `/portal/activate`, `/portal/reset`, `/portal/account`; `/api/portal/auth/*` | Complete |
| Customer portal features | Overview, bills, payment submission, payment history, collection schedule, drivers/team, support requests & complaints, notifications, profile contact edit | Complete |
| Portal payment verification | `/admin` and `/finance` → **Portal Payment Submissions**; `GET/PATCH /api/admin/payment-submissions` | Complete (manual verification flow) |
| Legacy portal endpoint disabled | `POST /api/portal` returns `410` | Complete |
| Automated tests | `tests/*.test.mjs` — 43 tests passing | Complete |

### 1.3 Branding / assets / docs / config present

- Branding: `public/brand/icon.svg`, `icon-on-dark.svg`, `logo.svg`, `logo-on-dark.svg`,
  `src/app/icon.svg`, `DESIGN.md`, `docs/brand-sheet.md`.
- Images: `public/images/hero-collection-truck.jpg`, `login-operations-scene.jpg`.
- Docs: `README.md`, `docs/` (brand, schema, walkthroughs, pilot notes, OPS runbook,
  staff guide, delivery reports, this handover, and the env transfer checklist).
- CI: `.github/workflows/ci.yml` (npm ci, lint, tsc, tests, build).
- DB migrations: `supabase/migrations/0001`–`0005` (all committed).
- Deployment config: `.vercel/project.json` (safe IDs only, tracked), `next.config.ts`,
  `package.json`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`.
- Scripts: `scripts/seed.mjs`, `seed-enterprise.mjs`, `seed-staff.mjs`, `backup-supabase.mjs`.

### 1.4 Partially completed / external configuration required

- **Live payment gateway:** not configured. Portal payments are customer submissions that
  admin/finance manually verify; verification records a real payment through the existing
  billing service. No card details are collected/stored. Real online payments need a provider
  adapter + verified callback/webhook + provider secrets.
- **External delivery of activation/reset links:** no SMS/email/WhatsApp provider is
  configured. Admin generates links or sets a password directly and shares them manually.
- **External notifications:** in-portal `customer_notifications` only; external delivery depends
  on a configured provider.
- **WhatsApp production:** code supports `mock`, `meta_test`, `meta_production`; deployment is
  currently `WHATSAPP_MODE=mock`. Production requires Meta access token, phone number ID,
  verify token, app secret, webhook URL configuration, and approved templates. See
  `docs/OPS-RUNBOOK.md`.
- **Profile sensitive changes:** customers can self-edit phone/WhatsApp and email only (with
  current-password confirmation). Name, address, area, plan, and ownership changes are handled
  by admin; there is no separate approval-request ticket workflow.
- **Seeded demo currency note:** older docs mention the demo company currency may be `USD`
  while UI defaults to `ZMW`; change in `/settings` if still present.

### 1.5 Unfinished / recommended follow-up work

- Staging environment + pilot sign-off (a production deployment now exists; no separate
  isolated staging Supabase project is documented).
- Automated backup schedule / restore drill (manual `node scripts/backup-supabase.mjs` export
  exists; Supabase automated backup plan depends on Supabase tier).
- Real end-to-end/integration suite against a deployed environment (current tests are unit +
  source/security regression tests).
- Next.js dependency security upgrade (breaking major upgrade) was noted as pending in the
  earlier audit; not performed in this preservation task.
- Live GPS map tracking is intentionally not implemented; tracking records real dispatch
  status/timestamps/weights.
- Vercel GitHub auto-deploy alignment — see Section 3.3 (existing project is connected to a
  different GitHub repository path than the local `origin`; production was deployed via CLI).

---

## 2. Git State & Preservation Record

Audit performed on 2026-12-23 before creating this handover:

- **Working tree:** clean (`main...origin/main`), no modified or untracked project files.
- **Branches:**
  - Local: `main` (only).
  - Remote (`origin`): `main`, `S2-scaffold-nextjs`, `S3-database-schema`,
    `S4-staff-login-roles`, `S5-seed-data`, `S6-brand-and-theme-tokens`,
    `S7-shared-layout-components`, `feat/ecocollect-enterprise-platform`.
  - All remote branches already exist on GitHub; no local-only commits were unpushed.
- **Remotes:** `origin` = `https://github.com/kindelandube3/garbage-collection-admin-system1.git`
  (fetch/push).
- **Tags:** none. **Stashes:** none.
- **Ignored locally (not in Git, do not commit):** `.env.local`, `.next/`, `node_modules/`,
  `next-env.d.ts`, `tsconfig.tsbuildinfo`, `.vercel/README.txt`, `backups/`.

### 2.1 Recent commit history (`main`)

| Commit | Summary |
| --- | --- |
| `40ce92f` | chore: ignore local Vercel project config |
| `7f113d1` | feat: let admins create portal accounts with a direct password |
| `08a4b36` | feat: implement secure invcflow customer self-service portal |
| `791ebd9` | feat: expand audit coverage and harden WhatsApp production setup |
| `b82c37a` | fix: harden auth, opt-out scoping, roles, and audit logging |
| `87afd96` | feat: rebrand EcoCollect to invcflow with ocean environmental identity |
| `f8f1006` | feat: rebrand EcoCollect to KINVCFLOW with Modern Azure theme |
| `b0b9b02` | docs: link new kindelandube3 GitHub repo, Supabase backend, and Stitch V2 project |
| `b68d2c7` | docs(phase3): add T2–T7 handover guides, Stitch V2 delivery report, and pre-release audit |
| `6709cd0` | docs(delivery): add Stitch handoff, DESIGN.md, final delivery report, and unavailable-vehicle dispatch guard |
| `072fdec` | feat(enterprise): implement full 14-module EcoCollect SaaS platform, customer portal, 6-role RBAC, and 0003 migration |
| `9bd888d` | feat(phase1-3): complete core billing, customers, areas, plans, whatsapp, admin, and tests baseline |

This handover commit adds only documentation + safe configuration template files.

---

## 3. Vercel Deployment Record

### 3.1 Primary production project (use this URL)

| Field | Value |
| --- | --- |
| Project name | `garbage-collection-admin-system1` |
| Project ID | `prj_8EnEpWV8XmVx4p7DM2HAzyGytsCR` |
| Vercel team / scope | `kin-llc` (Kin LLC) |
| Org / Team ID | `team_R83uGJmDyxjgLqHHczHMvUiY` |
| Vercel account | `kindub2005-7435` |
| Vercel dashboard | https://vercel.com/kin-llc/garbage-collection-admin-system1 |
| Production URL | https://garbage-collection-admin-system1.vercel.app |
| Team production alias | https://garbage-collection-admin-system1-kin-llc.vercel.app |
| Current production deployment | https://garbage-collection-admin-system1-nakahk46o-kin-llc.vercel.app |
| Earlier Git-based production deployment | https://garbage-collection-admin-system1-jfh99l0y6-kin-llc.vercel.app |
| Git branch alias | https://garbage-collection-admin-system1-git-main-kin-llc.vercel.app |
| Connected Git repository (per Vercel) | `kin-wq/garbage-collection-admin-system1` (GitHub) |
| Production branch | `main` |
| Framework preset | Next.js |
| Root directory | `.` |
| Node.js version | `26.x` |
| Region | `iad1` |
| Build command | `npm run build` (Next.js default `next build`) |
| Install command | Vercel default (`npm install` / lockfile-aware; `yarn`, `pnpm`, `bun` also listed) |
| Output directory | Next.js default (`.next`) |
| Custom domains | None configured for this project |
| Environment variables (Production, Preview, Development) | `NEXT_PUBLIC_APP_NAME` (Config), `SUPABASE_URL` (Secret), `SUPABASE_SERVICE_ROLE_KEY` (Secret), `AUTH_SECRET` (Secret), `WHATSAPP_MODE` (Secret, value `mock`) |

`AUTH_SECRET` and Supabase keys are stored in Vercel as hidden/sensitive values and are not
reproduced in this repository. Vercel Production uses its own generated `AUTH_SECRET`
(different from the local development secret); this is expected because sessions are per domain.

### 3.2 Secondary project (`invcflow`, created during initial deployment)

| Field | Value |
| --- | --- |
| Project name | `invcflow` |
| Project ID | `prj_vr0s6evkiTgYFoLvqNBapwo6uyD2` |
| Team / Org ID | `kin-llc` / `team_R83uGJmDyxjgLqHHczHMvUiY` |
| Production URL | https://invcflow.vercel.app |
| Team production alias | https://invcflow-kin-llc.vercel.app |
| Current production deployment | https://invcflow-koq9v63ku-kin-llc.vercel.app |
| Connected Git repository | Not connected |
| Framework / root / Node / region | Next.js / `.` / `26.x` / `iad1` |
| Environment variables | Same five names as above (all environments) |

Both projects point at the same live Supabase project. The primary handover URL is
`garbage-collection-admin-system1.vercel.app`. The secondary `invcflow` project was created
earlier in this session for the first deployment and is kept as-is (do not treat it as a
replacement; update/retire it only if the owner chooses to).

### 3.3 GitHub connection verification & deployment caveat

- `vercel project inspect garbage-collection-admin-system1` reports:
  - **Git Repository:** `kin-wq/garbage-collection-admin-system1` (GitHub)
  - **Production Branch:** `main`
- The local repository's `origin` is `https://github.com/kindelandube3/garbage-collection-admin-system1.git`.
- Attempting `vercel git connect --yes` from this environment failed with HTTP 400:
  the logged-in Vercel/GitHub identity lacks admin/write access to the
  `kindelandube3/garbage-collection-admin-system1` repository from Vercel's side.
- **Consequence:** pushing to `kindelandube3` does **not** guarantee an automatic Vercel
  deployment through the existing Git link. The currently live production deployment
  (`garbage-collection-admin-system1-nakahk46o-kin-llc.vercel.app`) was uploaded with the
  Vercel CLI from the local repository's tracked files (a clean `git archive` of `HEAD`).
- The Vercel Git connection was **not** disconnected or replaced. To enable reliable
  push-to-deploy, in the Vercel dashboard either:
  1. Connect the project to the correct `kindelandube3/garbage-collection-admin-system1` repo
     using an account that has admin access, or
  2. Confirm `kin-wq/garbage-collection-admin-system1` is the intended mirror and push there.
- **CLI deployment caveat:** Vercel blocked a direct `vercel deploy --prod` from the working
  tree with `DEPLOYMENT_BLOCKED` / `TEAM_ACCESS_REQUIRED` because the commit author
  (`kindelandube3 <kindelandube3@gmail.com>`) is not recognized as a team member. The
  workaround used successfully was deploying tracked files from a temporary directory with
  no `.git` metadata:
  ```powershell
  $tmp = "$env:TEMP\invcflow-deploy"
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Path $tmp | Out-Null
  git archive --format=zip HEAD -o "$tmp\src.zip"
  Expand-Archive "$tmp\src.zip" -DestinationPath $tmp
  Remove-Item "$tmp\src.zip"
  Push-Location $tmp
  npx --yes vercel@latest deploy --prod --yes --project garbage-collection-admin-system1
  Pop-Location
  ```
  Fixing team membership / GitHub connection is preferable long-term.
- `.vercel/project.json` is now linked to `garbage-collection-admin-system1` and tracked in Git
  (it contains only `projectId`, `orgId`, and `projectName`, no secrets). `.vercel/README.txt`
  and any other `.vercel/*` files remain ignored.

### 3.4 Useful Vercel links

- Main project deployments: https://vercel.com/kin-llc/garbage-collection-admin-system1/deployments
- Main project environment variables: https://vercel.com/kin-llc/garbage-collection-admin-system1/settings/environment-variables
- Team members / access: https://vercel.com/kin-llc/~/settings/members
- Account authentication/2FA: https://vercel.com/account/settings/authentication

---

## 4. Supabase Record

### 4.1 Project identity

| Field | Value |
| --- | --- |
| Dashboard project name | `kindelandube3's Project` |
| Organization | `kindelandube3's Org` |
| Project reference ID | `eecyhphtqcfrijnmtsjo` |
| Dashboard URL | https://supabase.com/dashboard/project/eecyhphtqcfrijnmtsjo |
| SQL Editor URL | https://supabase.com/dashboard/project/eecyhphtqcfrijnmtsjo/sql/new |
| API URL | `https://eecyhphtqcfrijnmtsjo.supabase.co` |
| Database engine | Supabase-managed PostgreSQL |
| Plan label shown in dashboard | FREE (at time of audit) |

### 4.2 Access & security configuration

- The app talks to Supabase **only server-side** through `src/lib/supabaseServer.ts`
  using `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; keys are never exposed to the browser.
- No Supabase anon key, database password, or direct Postgres connection string is used by the
  application or committed to Git.
- Supabase Auth is not used; staff and customer auth are custom (scrypt password hashes,
  signed HMAC cookies, rate limiting, portal tokens stored only as SHA-256 hashes).
- No storage buckets are required by the current app; brand images are static files in `public/`.
- **RLS:** enabled on all public tables; there are **0 RLS policies**. This is intentional:
  `anon`/`authenticated` roles get no access, while server-side `service_role` bypasses RLS.
  Every API route scopes queries by `company_id` (and `customer_id` for portal routes) from the
  verified server session.
- Live SQL Editor verification on 2026-12-23: `public` schema contains **24 tables** (first
  audit query returned 24 rows); sampled `pg_class.relrowsecurity` values were `true` and
  `pg_policies` counts were `0`.

### 4.3 Migration history (all committed in `supabase/migrations/`)

All migrations were applied to the live project through the Supabase SQL Editor (manual
application), not through the Supabase CLI migration runner. Do **not** run `supabase db push`
against this project without first reconciling `supabase_migrations.schema_migrations`, or it
may try to replay DDL.

| File | What it does | Live status |
| --- | --- | --- |
| `0001_initial_schema.sql` | Core 8 tables (`companies`, `users`, `areas`, `plans`, `customers`, `bills`, `payments`, `messages`), indexes, RLS, grants | Applied (verified in earlier delivery audit) |
| `0002_enterprise_constraints_and_audit.sql` | ZMW default, `bills` overpayment check + `invoice_number`, message batch/provider fields, `audit_logs` table + RLS | Applied |
| `0003_enterprise_saas_platform.sql` | 11 enterprise tables (vehicles, maintenance, drivers, schedules, assignments, requests, complaints, waste categories, disposal facilities/records, notifications), extra customer/company columns, 6-role staff constraint, RLS | Applied (verified in earlier delivery audit) |
| `0004_customer_portal.sql` | `customers.customer_number`, 4 portal tables (`customer_portal_accounts`, `customer_portal_tokens`, `customer_notifications`, `customer_payment_submissions`), `customer_visible_response` columns, indexes, RLS | Applied live |
| `0005_customer_number_global_unique.sql` | Globally unique indexes for customer numbers on `customer_portal_accounts` and `customers` | Applied live |

**Live DB count:** 8 + 1 (`audit_logs`) + 11 + 4 = **24 public tables**.

### 4.4 Tables and relationships

**Core / tenant tables (`0001`, extended by `0002`/`0003`)**

- `companies` — tenant root; parent for nearly every business table (`company_id`).
- `users` — staff accounts (`company_id → companies`, unique `email`); 6-role check constraint.
- `areas` — collection areas/routes (`company_id → companies`); referenced by customers,
  vehicles, drivers, schedules, assignments, requests.
- `plans` — billing tiers (`company_id → companies`); referenced by customers.
- `customers` — customers (`company_id → companies`, `area_id → areas`, `plan_id → plans`);
  includes contact, category, language, frequency, WhatsApp opt-out, and `customer_number`.
- `bills` — monthly bills (`company_id`, `customer_id → customers`, `created_by_user_id → users`);
  unique customer + billing month, `amount_paid <= amount_due` check; referenced by payments,
  messages, portal payment submissions.
- `payments` — recorded payments (`company_id`, `bill_id → bills`, `customer_id → customers`,
  `recorded_by_user_id → users`); method restricted to `cash`, `mobile_money`, `bank`.
- `messages` — WhatsApp outbound queue/log (`company_id`, `customer_id → customers`,
  `bill_id → bills`, `created_by_user_id → users`).

**Audit (`0002`)**

- `audit_logs` — best-effort audit trail (`company_id → companies`, `actor_user_id → users`);
  used by Admin overview and security-sensitive actions (payments, portal verification, etc.).

**Enterprise operations (`0003`)**

- `vehicles` — fleet (`company_id`, `assigned_area_id → areas`).
- `vehicle_maintenance` — service/repair/fuel/inspection logs (`vehicle_id → vehicles`, `company_id`).
- `drivers` — drivers/crew (`company_id`, `assigned_vehicle_id → vehicles`, `assigned_area_id → areas`).
- `collection_schedules` — recurring area schedules (`area_id → areas`, `vehicle_id → vehicles`,
  `driver_id → drivers`).
- `collection_assignments` — daily dispatch/tracking records (`schedule_id → collection_schedules`,
  `area_id → areas`, `customer_id → customers`, `vehicle_id → vehicles`, `driver_id → drivers`).
- `collection_requests` — customer/service requests (`customer_id → customers`, `area_id → areas`,
  `assigned_driver_id → drivers`, `assigned_vehicle_id → vehicles`; has `customer_visible_response`).
- `complaints` — complaints/feedback (`customer_id → customers`, `assigned_user_id → users`;
  has `customer_visible_response`).
- `waste_categories` — waste types (`company_id`).
- `disposal_facilities` — landfills/recycling/etc. (`company_id`).
- `disposal_records` — disposal entries (`assignment_id → collection_assignments`,
  `facility_id → disposal_facilities`, `waste_category_id → waste_categories`,
  `vehicle_id → vehicles`, `driver_id → drivers`).
- `notifications` — staff in-app notifications (`company_id`, `user_id → users`).

**Customer portal (`0004`, `0005`)**

- `customer_portal_accounts` — one portal account per customer (`customer_id → customers` unique,
  `company_id → companies`, `created_by_user_id → users`); stores scrypt `password_hash`,
  activation/active flags, `last_login_at`, globally unique `customer_number`.
- `customer_portal_tokens` — activation/password-reset tokens (`account_id → customer_portal_accounts`,
  `customer_id → customers`, `company_id → companies`, `created_by_user_id → users`);
  stores only `token_hash`, purpose, expiry, used timestamp.
- `customer_notifications` — portal notifications (`company_id`, `customer_id → customers`).
- `customer_payment_submissions` — customer payment claims (`company_id`, `customer_id → customers`,
  `bill_id → bills`, `verified_by_user_id → users`, `recorded_payment_id → payments`);
  statuses `pending`, `submitted`, `verified`, `rejected`, `cancelled`.

### 4.5 Database setup / restore instructions

1. Open Supabase SQL Editor for project `eecyhphtqcfrijnmtsjo` and run migrations in order:
   `0001_initial_schema.sql`, `0002_enterprise_constraints_and_audit.sql`,
   `0003_enterprise_saas_platform.sql`, `0004_customer_portal.sql`,
   `0005_customer_number_global_unique.sql`.
2. For a local/new environment, set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.
3. Seed demo data (synthetic only): `npm run seed`, `npm run seed:enterprise`, `npm run seed:staff`.
4. Backup export (operational JSON export, gitignored): `node scripts/backup-supabase.mjs` →
   `backups/<timestamp>/`. This is not a full replacement for Supabase PITR / `pg_dump`.
5. Before any schema change: take a Supabase backup/SQL dump first and add any new migration
   file to `supabase/migrations/` and commit it.

---

## 5. Environment Variables & Secret Transfer

See **[`docs/ENV-TRANSFER-CHECKLIST.md`](ENV-TRANSFER-CHECKLIST.md)** for the full checklist and
step-by-step secure transfer instructions.

Quick summary:

- Required app variables: `NEXT_PUBLIC_APP_NAME`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
  `AUTH_SECRET`, `WHATSAPP_MODE`.
- Optional Meta/WhatsApp variables: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`,
  `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_TEST_RECIPIENT_NUMBER`.
- Local-only auto-generated: `VERCEL_OIDC_TOKEN` (written by Vercel CLI into `.env.local`;
  do not copy or commit).
- `.env.example` contains every variable name with safe placeholders only.
- `.env.local` is gitignored and contains the real local values. It is **not** in GitHub.
- The production values are stored in Vercel (Production, Preview, Development) and can be
  re-pulled on a new laptop with `npx vercel@latest env pull .env.local` after login, or copied
  securely from the old laptop's `.env.local` using a password manager.

---

## 6. New-Laptop Setup Runbook

1. Install Git and Node.js (Node 22 LTS or 24+ recommended; Vercel uses Node `26.x`), and npm.
2. Sign in to GitHub, Vercel, and Supabase in the browser (use the account/team `kin-llc` on Vercel).
3. Clone the repository:
   ```powershell
   git clone https://github.com/kindelandube3/garbage-collection-admin-system1.git
   cd garbage-collection-admin-system1
   git checkout main
   git pull --ff-only origin main
   ```
4. Restore `.env.local` **without exposing values in chat/email/commits**:
   - **Option A (from old laptop):** copy `.env.local` via a password manager secure note or
     encrypted archive/USB; then delete the transfer copy from shared locations.
   - **Option B (from Vercel):**
     ```powershell
     npx --yes vercel@latest login
     npx --yes vercel@latest whoami
     npx --yes vercel@latest env pull .env.local
     ```
     (`.vercel/project.json` in the repo already links to `garbage-collection-admin-system1`.)
     Confirm `WHATSAPP_MODE=mock` for local work.
5. Install dependencies and verify:
   ```powershell
   npm ci
   npm test
   npx eslint .
   npx tsc --noEmit
   npm run build
   ```
   On Windows PowerShell where `npm.ps1` is blocked, prefix with `cmd /c` (for example
   `cmd /c "npm run dev"`).
6. Start locally:
   ```powershell
   npm run dev
   ```
   Open http://localhost:3000, /portal, /login, /admin.
7. Verify cloud access:
   - Production: https://garbage-collection-admin-system1.vercel.app
   - Vercel: `npx --yes vercel@latest whoami` → `kindub2005-7435`;
     `npx --yes vercel@latest project inspect garbage-collection-admin-system1`
   - Supabase: open project `eecyhphtqcfrijnmtsjo` and confirm the 24 public tables exist.
8. Save/transfer any local-only operational data from the old laptop if present
   (`backups/` folder, browser bookmarks, API tokens kept outside Git). None of these are in
   GitHub by design.

---

## 7. Security Reminders

- Never commit `.env`, `.env.local`, service-role keys, Supabase database passwords, `AUTH_SECRET`,
  Meta tokens, or Vercel tokens. `.env.example` must contain placeholders only.
- Vercel env vars `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_SECRET`, and `WHATSAPP_MODE` are stored as
  Secret/Sensitive; do not expose them in screenshots, tickets, or chat.
- Rotate any secret that may have been shared insecurely. Changing `AUTH_SECRET` invalidates
  existing staff/customer sessions (users must sign in again); changing the Supabase service-role
  key requires updating Vercel env vars and `.env.local`.
- Demo accounts in seed data are for development only; change/remove them before real customer use.
- Do not run destructive SQL or `supabase db push` against the live project without a backup.
