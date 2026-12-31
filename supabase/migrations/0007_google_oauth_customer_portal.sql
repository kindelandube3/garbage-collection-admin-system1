-- Migration 0007: Google OAuth 2.0 Customer Portal Registration & Profile Fields
-- Idempotent and safe to run multiple times.

-- 1. Extend main customers table so Google-registered customers live in the same CRM table
ALTER TABLE customers ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS billing_name TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'credentials';
ALTER TABLE customers ADD COLUMN IF NOT EXISTS google_sub TEXT;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS service_status TEXT NOT NULL DEFAULT 'active';

-- Allow newly self-registered Google customers to exist before an admin assigns a paid plan/area
ALTER TABLE customers ALTER COLUMN area_id DROP NOT NULL;
ALTER TABLE customers ALTER COLUMN plan_id DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_google_sub_unique
  ON customers(google_sub)
  WHERE google_sub IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_customers_company_email_lower
  ON customers(company_id, lower(email))
  WHERE email IS NOT NULL;

-- 2. Extend customer_portal_accounts with Google provider identity
ALTER TABLE customer_portal_accounts ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'credentials';
ALTER TABLE customer_portal_accounts ADD COLUMN IF NOT EXISTS google_sub TEXT;
ALTER TABLE customer_portal_accounts ADD COLUMN IF NOT EXISTS google_email TEXT;
ALTER TABLE customer_portal_accounts ADD COLUMN IF NOT EXISTS avatar_url TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_portal_accounts_google_sub_unique
  ON customer_portal_accounts(google_sub)
  WHERE google_sub IS NOT NULL;

-- Ensure service_role retains full server-side access while RLS stays enabled
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_portal_accounts ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
