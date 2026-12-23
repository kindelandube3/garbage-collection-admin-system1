-- Migration 0004: Customer Self-Service Portal
-- Adds customer portal identity, auth, invitations, notifications, and payment submissions.
-- Idempotent and safe to run multiple times.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Customer number on customers (unique per company)
ALTER TABLE customers ADD COLUMN IF NOT EXISTS customer_number TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_company_customer_number
  ON customers(company_id, customer_number)
  WHERE customer_number IS NOT NULL;

-- 2. Customer portal accounts (one per customer)
CREATE TABLE IF NOT EXISTS customer_portal_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  customer_number TEXT NOT NULL,
  password_hash TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_activated BOOLEAN NOT NULL DEFAULT FALSE,
  activated_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  invitation_sent_at TIMESTAMPTZ,
  created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_id),
  UNIQUE (company_id, customer_number)
);

CREATE INDEX IF NOT EXISTS idx_customer_portal_accounts_company
  ON customer_portal_accounts(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_portal_accounts_number
  ON customer_portal_accounts(company_id, customer_number);

-- 3. Portal tokens (activation / password reset) - store hash only
CREATE TABLE IF NOT EXISTS customer_portal_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES customer_portal_accounts(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('activation', 'password_reset')),
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_portal_tokens_lookup
  ON customer_portal_tokens(token_hash, purpose);
CREATE INDEX IF NOT EXISTS idx_customer_portal_tokens_account
  ON customer_portal_tokens(account_id, created_at DESC);

-- 4. Customer-facing notifications
CREATE TABLE IF NOT EXISTS customer_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link_href TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_notifications_customer
  ON customer_notifications(customer_id, is_read, created_at DESC);

-- 5. Customer payment submissions (pending/manual confirmation flow)
CREATE TABLE IF NOT EXISTS customer_payment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  bill_id UUID NOT NULL REFERENCES bills(id) ON DELETE RESTRICT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL CHECK (method IN ('cash', 'mobile_money', 'bank', 'card', 'other')),
  reference TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'verified', 'rejected', 'cancelled')),
  provider TEXT,
  provider_transaction_id TEXT,
  verified_at TIMESTAMPTZ,
  verified_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  recorded_payment_id UUID REFERENCES payments(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_payment_submissions_customer
  ON customer_payment_submissions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_payment_submissions_company
  ON customer_payment_submissions(company_id, status, created_at DESC);

-- 6. Complaint/request responses for customer tracking
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS customer_visible_response TEXT;
ALTER TABLE collection_requests ADD COLUMN IF NOT EXISTS customer_visible_response TEXT;

-- RLS (deny-by-default for anon/authenticated; service_role bypasses)
ALTER TABLE customer_portal_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_portal_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_payment_submissions ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
