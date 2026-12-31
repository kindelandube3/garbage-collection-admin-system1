# invcflow — Meta WhatsApp Cloud API (Five-Recipient Testing Mode) Setup Guide

This guide documents how to configure **Meta's official WhatsApp Cloud API** in **Testing Mode** (up to 5 authorized test recipients, no full Meta business verification required yet) on both local development and **Vercel** (`https://invcflow-admin.vercel.app`).

---

## 1. Apply Database Migration in Supabase

Run [`supabase/migrations/0008_whatsapp_testing_mode.sql`](../supabase/migrations/0008_whatsapp_testing_mode.sql) in **Supabase Dashboard → SQL Editor**:
- Creates `whatsapp_test_recipients` (5-recipient allowlist scoped by `company_id`).
- Creates `whatsapp_test_messages` (real Cloud API send log with `submitted`, `sent`, `delivered`, `read`, `failed` statuses — never simulated).
- Creates `whatsapp_webhook_events` (deduplication table for Meta webhook delivery status events).

---

## 2. Configure Meta Developer Console (Testing Mode)

1. Open [Meta for Developers](https://developers.facebook.com/apps/) → create or select a **Business** app → add the **WhatsApp** product.
2. Go to **WhatsApp → API Setup**:
   - Note your **Temporary Access Token** (`WHATSAPP_ACCESS_TOKEN`). *(Expires every ~24 hours; refresh when Meta returns code `190`.)*
   - Note your **Phone Number ID** (`WHATSAPP_PHONE_NUMBER_ID`).
   - Note your **WhatsApp Business Account ID** (`WHATSAPP_BUSINESS_ACCOUNT_ID`).
   - Note the **From** test phone number (`WHATSAPP_TEST_PHONE_NUMBER`).
3. Under **To → Manage phone number list**, add up to **5 test recipient numbers** (e.g., Zambian `+260...` numbers) and verify each number with the WhatsApp OTP code Meta sends.
4. Configure **Webhooks** (**WhatsApp → Configuration**):
   - **Callback URL:** `https://invcflow-admin.vercel.app/api/webhooks/whatsapp`
   - **Verify token:** any strong random string matching `WHATSAPP_VERIFY_TOKEN`
   - Click **Verify and save**, then subscribe to the **`messages`** webhook field so Meta sends real `sent`, `delivered`, `read`, and `failed` status updates!

---

## 3. Environment Variables (`.env.local` and Vercel)

Never expose `WHATSAPP_ACCESS_TOKEN` or `WHATSAPP_APP_SECRET` in frontend code or Git.

```env
WHATSAPP_MODE=meta_test
WHATSAPP_ACCESS_TOKEN=<temporary-or-system-user-token>
WHATSAPP_PHONE_NUMBER_ID=<meta-phone-number-id>
WHATSAPP_BUSINESS_ACCOUNT_ID=<meta-waba-id>
WHATSAPP_API_VERSION=v21.0
WHATSAPP_TEST_PHONE_NUMBER=+15550000000
WHATSAPP_VERIFY_TOKEN=<your-webhook-verify-token>
WHATSAPP_APP_SECRET=<optional-meta-app-secret-for-webhook-hmac>
```

Add these same variables in **Vercel → `invcflow-admin` → Settings → Environment Variables** and redeploy.

---

## 4. Testing Mode vs. Production Mode
- **Testing Mode (Active Now):** Uses Meta's test number, enforces a strict **5-recipient cap**, displays a visible **TESTING MODE** badge, requires manual admin triggers (no automatic background sends), and logs real Meta statuses (`submitted` on HTTP 200, updated to `sent`/`delivered`/`read`/`failed` only when Meta webhooks arrive).
- **Production Mode (Future):** Requires Meta Business Verification, a permanent System User token, a live WhatsApp Business phone number, Meta-approved templates, and explicit customer consent before switching `WHATSAPP_MODE=meta_production`.
