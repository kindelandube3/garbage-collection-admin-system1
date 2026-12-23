# invcflow — Google OAuth 2.0 ("Continue with Google") Setup Guide

This guide covers the exact manual configuration required in **Google Cloud Console**, **Supabase**, and **Vercel** to activate live **Continue with Google** customer authentication on both local development and production.

---

## 1. Apply Database Migrations in Supabase SQL Editor

Run these migrations in order in **Supabase Dashboard → SQL Editor**:
1. `supabase/migrations/0006_portal_must_change_password.sql`
2. `supabase/migrations/0007_google_oauth_customer_portal.sql`

*(Both migrations are idempotent and safe to re-run.)*

---

## 2. Configure Google Cloud Console (OAuth 2.0 Web Client)

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or create a project (e.g. `invcflow-auth`).
2. Go to **APIs & Services → OAuth consent screen**:
   - Choose **External** user type.
   - App name: **`invcflow`**
   - User support email & Developer contact email: your admin email.
   - Scopes: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
   - While in Testing mode, add your test Gmail accounts under **Test users** (or publish to Production when ready for all Gmail users).
3. Go to **APIs & Services → Credentials → + Create Credentials → OAuth client ID**:
   - Application type: **Web application**
   - Name: **`invcflow Customer Portal`**
   - **Authorized JavaScript origins:**
     - `http://localhost:3000`
     - `https://garbage-collection-admin-system1.vercel.app`
   - **Authorized redirect URIs:**
     - `http://localhost:3000/api/portal/auth/google/callback`
     - `https://garbage-collection-admin-system1.vercel.app/api/portal/auth/google/callback`
4. Click **Create** and copy the **Client ID** and **Client Secret** (never commit these to Git).

---

## 3. Configure Environment Variables

### Local Development (`.env.local`)
Add these server-only variables to `.env.local` (never prefix with `NEXT_PUBLIC_`):
```env
GOOGLE_OAUTH_CLIENT_ID=<your-client-id>.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=<your-client-secret>
```

### Vercel Production & Preview (`Settings → Environment Variables`)
Add the same two server-only variables in Vercel:
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- *(Verify `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `AUTH_SECRET` are already set.)*

Redeploy Vercel after adding the variables.

---

## 4. Security Architecture Summary
- **PKCE (`S256`) + Signed State Cookie:** `GET /api/portal/auth/google` generates a CSPRNG `state` and PKCE `code_verifier`, stores them in an HMAC-SHA256 signed HTTP-only cookie (`gc_google_oauth_state`, 10-minute TTL), and redirects to `https://accounts.google.com/o/oauth2/v2/auth` with `prompt=select_account`.
- **Verified Email Enforcement:** `GET /api/portal/auth/google/callback` exchanges the code server-side using `GOOGLE_OAUTH_CLIENT_SECRET` + `code_verifier` and strictly requires `email_verified === true`.
- **Zero Duplicate Accounts & Separate Service Activation:**
  - Returning Google users match on unique `google_sub`.
  - Existing admin-created customers with the same verified email are linked securely without creating duplicates.
  - Brand-new Google customers are registered directly in the main `customers` table with a unique `INV-<YEAR>-XXXX` Customer ID and `service_status = 'pending_activation'` (no paid service is auto-activated).
- **Unified Session Isolation:** Signs the existing domain-separated HTTP-only `gc_customer_session` cookie (cannot access `/admin` or staff APIs; customers only see their own data).
