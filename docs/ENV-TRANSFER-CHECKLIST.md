# invcflow — Environment Variables & Secure Transfer Checklist

Use this checklist when moving development to a new laptop. Never paste real secret values
into Git, chat, email, tickets, or screenshots.

## 1. Required variables

| Variable | Required? | Secret? | Local `.env.local` (old laptop) | Vercel `garbage-collection-admin-system1` | Where to get / notes |
| --- | --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_APP_NAME` | Yes | No | Present (`invcflow`) | Present (Config, all envs) | Display name; safe non-secret value |
| `SUPABASE_URL` | Yes | No (endpoint) | Present | Present (Secret, all envs) | Supabase Dashboard → Project Settings → API; project ref `eecyhphtqcfrijnmtsjo`, URL `https://eecyhphtqcfrijnmtsjo.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | **YES** | Present | Present (Secret, all envs) | Supabase Dashboard → Project Settings → API → `service_role` key. Server-only; never expose to browser or commit. Can be rotated in Supabase if compromised (then update Vercel + `.env.local`). |
| `AUTH_SECRET` | Yes | **YES** | Present (local dev value) | Present (Secret, freshly generated production value; all envs) | Long random string (≥32 chars; 48 random bytes hex recommended). Signs staff + customer session cookies. Local and Vercel values are intentionally independent. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `WHATSAPP_MODE` | Yes | No | Present | Present (Secret, value `mock`; all envs) | `mock` for safe dev/staging; `meta_test` or `meta_production` only when intentionally enabling Meta sends |

## 2. Optional WhatsApp/Meta variables

These are only needed if `WHATSAPP_MODE` is `meta_test` or `meta_production`. While
`WHATSAPP_MODE=mock`, the app sends no external WhatsApp messages.

| Variable | Required when | Secret? | Local `.env.local` | Vercel (both projects) | Notes |
| --- | --- | --- | --- | --- | --- |
| `WHATSAPP_ACCESS_TOKEN` | Meta modes | **YES** | Present (verify whether real or placeholder) | Not set | Meta WhatsApp Cloud API system-user token |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta modes | No (identifier) | Present | Not set | Meta test/production phone number ID |
| `WHATSAPP_VERIFY_TOKEN` | Webhook verification | **YES** (shared secret) | Present | Not set | Random string also entered in Meta webhook config |
| `WHATSAPP_APP_SECRET` | `meta_production` webhook signatures | **YES** | Not present | Not set | Meta App Secret for `x-hub-signature-256` verification |
| `WHATSAPP_TEST_RECIPIENT_NUMBER` | `meta_test` | No (phone) | Present | Not set | Sandbox recipient phone number (E.164 format) |

## 3. Local-only / generated variables (do NOT copy or commit)

| Variable | Where it lives | Notes |
| --- | --- | --- |
| `VERCEL_OIDC_TOKEN` | `.env.local` (appended automatically by Vercel CLI) | Generated per machine/project by `vercel link` / `vercel dev`. Do not transfer; the CLI will regenerate it after `npx vercel login` + link. |
| Any GitHub/Vercel/Supabase login password or 2FA seed | Password manager only | Never store in project files. Vercel account is `kindub2005-7435` under team `kin-llc`. |

## 4. Where production values live

Both Vercel projects below have these five variables configured for **Production, Preview, and
Development** (no real values are reproduced in this repository):

- `NEXT_PUBLIC_APP_NAME`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (hidden)
- `AUTH_SECRET` (hidden)
- `WHATSAPP_MODE` (hidden; `mock`)

Vercel projects:

1. `garbage-collection-admin-system1` (primary) — project ID `prj_8EnEpWV8XmVx4p7DM2HAzyGytsCR`
2. `invcflow` (secondary) — project ID `prj_vr0s6evkiTgYFoLvqNBapwo6uyD2`

Both belong to team `kin-llc` (`team_R83uGJmDyxjgLqHHczHMvUiY`). See `docs/HANDOVER.md` for URLs
and deployment details.

## 5. Secure transfer checklist (old laptop → new laptop)

- [ ] Confirm no `.env*` file (except `.env.example` with placeholders) is staged or tracked:
      `git status --short` and `git ls-files | Select-String "\.env"` should show only
      `.env.example` (if tracked).
- [ ] Back up old `.env.local` using a password manager secure note, encrypted archive, or
      direct encrypted USB transfer — **not** email, chat, cloud note, or Git.
- [ ] Do **not** transfer `.next/`, `node_modules/`, or `tsconfig.tsbuildinfo`; rebuild them.
- [ ] Transfer any local `backups/` folder (gitignored operational exports, may contain PII)
      only through encrypted storage, or regenerate with `node scripts/backup-supabase.mjs`.
- [ ] On the new laptop, clone the repo and run `npm ci`.
- [ ] Restore `.env.local` using one of:
  - [ ] Copy the old `.env.local` securely into the repo root (same filename), **or**
  - [ ] Run `npx --yes vercel@latest login`, then `npx --yes vercel@latest whoami`, then
        `npx --yes vercel@latest env pull .env.local` (the committed `.vercel/project.json`
        links the folder to `garbage-collection-admin-system1`). Note: this writes the Vercel
        Development values, which currently point at the live Supabase project — use with care.
- [ ] Verify required keys exist (names only, never print values):
      ```powershell
      Get-Content .env.local | Where-Object { $_ -match '^\s*[A-Za-z_][A-Za-z0-9_]*\s*=' } |
        ForEach-Object { ($_ -split '=',2)[0].Trim() }
      ```
      Expected: `NEXT_PUBLIC_APP_NAME`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
      `AUTH_SECRET`, `WHATSAPP_MODE` (plus optional WhatsApp/Meta vars if used).
- [ ] Confirm `WHATSAPP_MODE=mock` for local development unless intentionally testing Meta.
- [ ] Confirm `.env.local` is ignored: `git check-ignore -v .env.local` should report a
      `.gitignore` match.
- [ ] Delete any temporary transfer archive/copy from Downloads/Desktop/USB after restore.
- [ ] Save Vercel/Supabase/GitHub credentials and 2FA recovery codes in the password manager;
      enable 2FA on Vercel if not already enabled.
- [ ] Run verification on the new laptop:
      ```powershell
      npm test
      npx eslint .
      npx tsc --noEmit
      npm run build
      ```
- [ ] Verify live production: https://garbage-collection-admin-system1.vercel.app (homepage,
      `/portal` login with a valid customer number, `/login` with a staff account).
- [ ] Optional: `npx --yes vercel@latest whoami` should show `kindub2005-7435`, and
      `npx --yes vercel@latest project inspect garbage-collection-admin-system1` should show the
      project under `kin-llc`.

## 6. If a secret is lost or exposed

- `SUPABASE_SERVICE_ROLE_KEY`: rotate in Supabase Dashboard → Project Settings → API, update
  Vercel env vars for both projects and `.env.local`, then redeploy.
- `AUTH_SECRET`: generate a new random value, update Vercel env vars and `.env.local`, redeploy.
  All existing staff and customer sessions are invalidated (expected).
- WhatsApp tokens/app secret: rotate in Meta dashboard and update Vercel env vars:
  `vercel env add WHATSAPP_ACCESS_TOKEN --project garbage-collection-admin-system1` (repeat for
  the other variables, choosing Production/Preview/Development appropriately).
- Never rotate or delete Supabase/Vercel projects as a first response — rotate keys only.
