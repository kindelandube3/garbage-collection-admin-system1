-- Migration 0008: WhatsApp Cloud API Five-Recipient Testing Mode
-- Idempotent and safe to run multiple times.

-- 1. Authorized test recipients (enforced max 5 per company in application service)
CREATE TABLE IF NOT EXISTS whatsapp_test_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  recipient_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  meta_authorized BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'unauthorized')),
  notes TEXT,
  created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, phone_number)
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_test_recipients_company
  ON whatsapp_test_recipients(company_id, created_at ASC);

-- 2. Real WhatsApp Cloud API test message log (status updated from Meta webhooks, never simulated)
CREATE TABLE IF NOT EXISTS whatsapp_test_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  recipient_id UUID REFERENCES whatsapp_test_recipients(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  recipient_name TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  customer_number TEXT,
  notification_type TEXT NOT NULL,
  template_name TEXT NOT NULL,
  message_body TEXT,
  mode TEXT NOT NULL DEFAULT 'testing' CHECK (mode IN ('testing', 'production')),
  delivery_status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (delivery_status IN ('submitted', 'sent', 'delivered', 'read', 'failed')),
  whatsapp_message_id TEXT,
  error_code TEXT,
  error_message TEXT,
  sent_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_test_messages_company
  ON whatsapp_test_messages(company_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_whatsapp_test_messages_wamid
  ON whatsapp_test_messages(whatsapp_message_id)
  WHERE whatsapp_message_id IS NOT NULL;

-- 3. Webhook deduplication table (prevents duplicate status event processing)
CREATE TABLE IF NOT EXISTS whatsapp_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key TEXT NOT NULL UNIQUE,
  whatsapp_message_id TEXT,
  status TEXT,
  raw_timestamp TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS (deny-by-default for anon/authenticated; server-side service_role only)
ALTER TABLE whatsapp_test_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_test_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_webhook_events ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
