-- Migration 0006: Mandatory first-login password change for temporary portal credentials
-- Idempotent and safe to run multiple times.

ALTER TABLE customer_portal_accounts
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
