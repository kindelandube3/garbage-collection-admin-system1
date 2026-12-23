import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  formatCustomerNumber,
  generateSecureToken,
  hashToken,
  isValidCustomerNumber,
  normalizeCustomerNumber,
} from "@/lib/auth/portalTokens";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { recordAuditSafe } from "@/services/auditService";
import { ValidationError } from "@/services/areaService";
import {
  createPortalAccount,
  createPortalToken,
  findPortalAccountByCustomerId,
  findPortalAccountById,
  findValidPortalToken,
  getNextCustomerNumberSequence,
  invalidatePortalTokens,
  listPortalAccounts,
  markPortalTokenUsed,
  setCustomerNumberOnCustomer,
  updatePortalAccount,
} from "@/repositories/customerPortalRepository";

const TOKEN_TTL_HOURS = 72;

function makeExpiry(hours = TOKEN_TTL_HOURS) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

export async function listCustomerPortalAccounts(companyId: string) {
  return listPortalAccounts(companyId);
}

export async function ensureCustomerPortalAccount(params: {
  companyId: string;
  customerId: string;
  actorUserId: string;
  customerNumberPrefix?: string;
}) {
  const supabase = getSupabaseServerClient();
  const { data: customer, error } = await supabase
    .from("customers")
    .select("id, company_id, full_name, whatsapp_number, address, customer_number")
    .eq("company_id", params.companyId)
    .eq("id", params.customerId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load customer: ${error.message}`);
  if (!customer) throw new ValidationError("Customer not found.");

  const existing = await findPortalAccountByCustomerId(params.companyId, params.customerId);
  if (existing) {
    // Ensure customer row has the same number
    if (!customer.customer_number) {
      await setCustomerNumberOnCustomer(params.companyId, params.customerId, existing.customer_number);
    }
    return { account: existing, customer, created: false };
  }

  // Generate unique customer number (retry on collision)
  const prefix = (params.customerNumberPrefix || "INVC").trim().toUpperCase() || "INVC";
  let account = null;
  let lastError: unknown = null;
  const baseSeq = await getNextCustomerNumberSequence(params.companyId, prefix);
  for (let i = 0; i < 5; i++) {
    const candidate = formatCustomerNumber(baseSeq + i, prefix);
    try {
      // Also persist number on customer row first (unique index guards)
      await setCustomerNumberOnCustomer(params.companyId, params.customerId, candidate);
      account = await createPortalAccount({
        company_id: params.companyId,
        customer_id: params.customerId,
        customer_number: candidate,
        created_by_user_id: params.actorUserId,
      });
      lastError = null;
      break;
    } catch (e) {
      lastError = e;
      // collision: try next
    }
  }
  if (!account) throw (lastError instanceof Error ? lastError : new Error("Failed to generate unique customer number."));

  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: params.actorUserId,
    action: "customer_portal.account_created",
    entityType: "customer_portal_account",
    entityId: account.id,
    metadata: { customerId: params.customerId, customerNumber: account.customer_number },
  });

  return { account, customer: { ...customer, customer_number: account.customer_number }, created: true };
}

export async function createPortalInvitation(params: {
  companyId: string;
  customerId: string;
  actorUserId: string;
  purpose: "activation" | "password_reset";
  customerNumberPrefix?: string;
}) {
  const ensured = await ensureCustomerPortalAccount({
    companyId: params.companyId,
    customerId: params.customerId,
    actorUserId: params.actorUserId,
    customerNumberPrefix: params.customerNumberPrefix,
  });

  const token = generateSecureToken(32);
  const tokenHash = hashToken(token);
  await invalidatePortalTokens(ensured.account.id, params.purpose);
  await createPortalToken({
    company_id: params.companyId,
    customer_id: params.customerId,
    account_id: ensured.account.id,
    purpose: params.purpose,
    token_hash: tokenHash,
    expires_at: makeExpiry(TOKEN_TTL_HOURS),
    created_by_user_id: params.actorUserId,
  });

  await updatePortalAccount(ensured.account.id, { invitation_sent_at: new Date().toISOString() });

  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: params.actorUserId,
    action: params.purpose === "activation" ? "customer_portal.invitation_created" : "customer_portal.reset_created",
    entityType: "customer_portal_account",
    entityId: ensured.account.id,
    metadata: { customerId: params.customerId, purpose: params.purpose },
  });

  return {
    account: { ...ensured.account, invitation_sent_at: new Date().toISOString() },
    customer: ensured.customer,
    created: ensured.created,
    token, // returned to admin only (never logged/persisted raw)
    expiresAt: makeExpiry(TOKEN_TTL_HOURS),
  };
}

export async function createDirectPortalAccount(params: {
  companyId: string;
  customerId: string;
  actorUserId: string;
  password: string;
  customerNumberPrefix?: string;
}) {
  const password = params.password || "";
  if (password.length < 8) throw new ValidationError("Password must be at least 8 characters.");
  if (password.length > 128) throw new ValidationError("Password must be 128 characters or fewer.");

  const ensured = await ensureCustomerPortalAccount({
    companyId: params.companyId,
    customerId: params.customerId,
    actorUserId: params.actorUserId,
    customerNumberPrefix: params.customerNumberPrefix,
  });

  const now = new Date().toISOString();
  const updated = await updatePortalAccount(ensured.account.id, {
    password_hash: hashPassword(password),
    is_activated: true,
    activated_at: ensured.account.activated_at || now,
  });

  // Once the admin sets a password directly, any outstanding activation/reset links become invalid.
  await invalidatePortalTokens(ensured.account.id, "activation");
  await invalidatePortalTokens(ensured.account.id, "password_reset");

  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: params.actorUserId,
    action: "customer_portal.direct_password_set",
    entityType: "customer_portal_account",
    entityId: ensured.account.id,
    metadata: { customerId: params.customerId, created: ensured.created },
  });

  return { account: updated, customer: ensured.customer, created: ensured.created };
}

export async function activateOrResetPortalAccount(params: {
  token: string;
  password: string;
  purpose: "activation" | "password_reset";
}) {
  const token = (params.token || "").trim();
  const password = params.password || "";
  if (!token) throw new ValidationError("Activation/reset token is missing.");
  if (password.length < 8) throw new ValidationError("Password must be at least 8 characters.");

  const tokenRow = await findValidPortalToken(hashToken(token), params.purpose);
  if (!tokenRow) throw new ValidationError("This link is invalid or has expired. Please request a new one.");

  const account = await findPortalAccountById(tokenRow.account_id);
  if (!account) throw new ValidationError("Portal account not found.");
  if (!account.is_active) throw new ValidationError("This portal account is deactivated. Contact your service provider.");

  const passwordHash = hashPassword(password);
  await updatePortalAccount(account.id, {
    password_hash: passwordHash,
    is_activated: true,
    activated_at: account.activated_at || new Date().toISOString(),
  });
  await markPortalTokenUsed(tokenRow.id);
  await invalidatePortalTokens(account.id, params.purpose);

  await recordAuditSafe({
    companyId: account.company_id,
    actorUserId: null,
    action: params.purpose === "activation" ? "customer_portal.activated" : "customer_portal.password_reset",
    entityType: "customer_portal_account",
    entityId: account.id,
    metadata: { customerId: account.customer_id },
  });

  return { ok: true, customerNumber: account.customer_number };
}

export async function authenticateCustomerPortal(params: { customerNumber: string; password: string }) {
  const customerNumber = normalizeCustomerNumber(params.customerNumber || "");
  const password = params.password || "";
  if (!customerNumber || !password) return null;
  if (!isValidCustomerNumber(customerNumber)) return null;

  // Lookup by normalized number. We need company scope - but customer number is unique per company and we don't know company.
  // We use the global unique lookup by customer_number across accounts and then enforce account active/activated.
  // For extra safety, we also require exact match.
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_portal_accounts")
    .select("*, customers(full_name, whatsapp_number, address)")
    .eq("customer_number", customerNumber)
    .maybeSingle();
  if (error || !data) return null;

  const account = {
    id: String(data.id),
    company_id: String(data.company_id),
    customer_id: String(data.customer_id),
    customer_number: String(data.customer_number),
    password_hash: (data.password_hash as string | null) ?? null,
    is_active: Boolean(data.is_active),
    is_activated: Boolean(data.is_activated),
    customer_name: ((data.customers as { full_name?: string } | null)?.full_name) || "",
  };

  if (!account.is_active || !account.is_activated || !account.password_hash) return null;
  const ok = verifyPassword(password, account.password_hash);
  if (!ok) return null;

  await updatePortalAccount(account.id, { last_login_at: new Date().toISOString() });

  await recordAuditSafe({
    companyId: account.company_id,
    actorUserId: null,
    action: "customer_portal.login",
    entityType: "customer_portal_account",
    entityId: account.id,
    metadata: { customerId: account.customer_id },
  });

  return {
    accountId: account.id,
    companyId: account.company_id,
    customerId: account.customer_id,
    customerNumber: account.customer_number,
    fullName: account.customer_name,
  };
}

export async function setPortalAccountActive(params: {
  companyId: string;
  customerId: string;
  actorUserId: string;
  isActive: boolean;
}) {
  const account = await findPortalAccountByCustomerId(params.companyId, params.customerId);
  if (!account) throw new ValidationError("Portal account not found for this customer.");
  const updated = await updatePortalAccount(account.id, { is_active: params.isActive });
  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: params.actorUserId,
    action: params.isActive ? "customer_portal.enabled" : "customer_portal.disabled",
    entityType: "customer_portal_account",
    entityId: account.id,
    metadata: { customerId: params.customerId },
  });
  return updated;
}

export async function getPortalAccountForCustomer(companyId: string, customerId: string) {
  return findPortalAccountByCustomerId(companyId, customerId);
}

export async function getPortalAccountByNumber(customerNumber: string) {
  const normalized = normalizeCustomerNumber(customerNumber);
  if (!isValidCustomerNumber(normalized)) return null;
  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_portal_accounts")
    .select("*, customers(full_name, whatsapp_number, address)")
    .eq("customer_number", normalized)
    .maybeSingle();
  if (error || !data) return null;
  return data;
}
