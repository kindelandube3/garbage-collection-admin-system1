-- Migration 0006: Two-way WhatsApp conversations and message storage
-- Extends existing schema without breaking any existing tables.
-- Idempotent and safe to run multiple times.
--
-- Adds:
--   whatsapp_conversations  - one row per WhatsApp contact per company
--   whatsapp_messages       - inbound + outbound message records with dedup
--
-- These tables support the two-way WhatsApp inbox (/whatsapp-inbox).
-- The existing `messages` table (outbound template queue) is NOT modified.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. WhatsApp conversations (one per contact phone number per company)
CREATE TABLE IF NOT EXISTS whatsapp_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  whatsapp_number TEXT NOT NULL,
  display_name TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_conversations_company
  ON whatsapp_conversations(company_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_conversations_number
  ON whatsapp_conversations(company_id, whatsapp_number);
CREATE UNIQUE INDEX IF NOT EXISTS idx_whatsapp_conversations_company_number
  ON whatsapp_conversations(company_id, whatsapp_number);

-- 2. WhatsApp messages (inbound + outbound, deduplicated by Meta message ID)
CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES whatsapp_conversations(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  message_type TEXT NOT NULL DEFAULT 'text'
    CHECK (message_type IN ('text', 'image', 'document', 'audio', 'video', 'contacts', 'location', 'interactive')),
  text_body TEXT,
  media_url TEXT,
  media_type TEXT,
  whatsapp_message_id TEXT NOT NULL, -- Meta's message ID; used for duplicate protection
  status TEXT NOT NULL DEFAULT 'sent'
    CHECK (status IN ('sent', 'delivered', 'read', 'failed')),
  provider_message_id TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_conversation
  ON whatsapp_messages(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_company_direction
  ON whatsapp_messages(company_id, direction, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_whatsapp_messages_company_meta_id
  ON whatsapp_messages(company_id, whatsapp_message_id);

-- Enable RLS (deny-by-default for anon/authenticated; service_role bypasses)
ALTER TABLE whatsapp_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_messages ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
