-- Migration 0005: enforce globally unique customer numbers for portal login
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_portal_accounts_customer_number_global
  ON customer_portal_accounts(customer_number);
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_customer_number_global
  ON customers(customer_number)
  WHERE customer_number IS NOT NULL;
