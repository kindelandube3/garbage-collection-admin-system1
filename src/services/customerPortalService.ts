import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  formatCustomerNumber,
  formatYearlyCustomerNumber,
  generateSecureToken,
  generateTemporaryPassword,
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

export async function generateTemporaryCredentials(params: {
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

  let account = await findPortalAccountByCustomerId(params.companyId, params.customerId);
  let created = false;

  if (!account) {
    // Generate dynamic-year customer ID (e.g., INV-2026-0001)
    const year = new Date().getUTCFullYear();
    const prefix = (params.customerNumberPrefix || "INV").trim().toUpperCase() || "INV";
    const yearPrefix = `${prefix}-${year}`;
    const baseSeq = await getNextCustomerNumberSequence(params.companyId, yearPrefix);
    let lastError: unknown = null;

    for (let i = 0; i < 8; i += 1) {
      const candidate = formatYearlyCustomerNumber(baseSeq + i, year, prefix);
      try {
        await setCustomerNumberOnCustomer(params.companyId, params.customerId, candidate);
        account = await createPortalAccount({
          company_id: params.companyId,
          customer_id: params.customerId,
          customer_number: candidate,
          created_by_user_id: params.actorUserId,
        });
        created = true;
        lastError = null;
        break;
      } catch (e) {
        lastError = e;
      }
    }

    if (!account) {
      throw lastError instanceof Error
        ? lastError
        : new Error("Failed to generate unique customer ID.");
    }
  } else if (!customer.customer_number) {
    await setCustomerNumberOnCustomer(params.companyId, params.customerId, account.customer_number);
  }

  // Cryptographically secure temporary password — stored ONLY as scrypt hash, never plaintext
  const temporaryPassword = generateTemporaryPassword(12);
  const now = new Date().toISOString();
  const updated = await updatePortalAccount(account.id, {
    password_hash: hashPassword(temporaryPassword),
    is_active: true,
    is_activated: true,
    must_change_password: true,
    activated_at: account.activated_at || now,
  });

  await invalidatePortalTokens(account.id, "activation");
  await invalidatePortalTokens(account.id, "password_reset");

  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: params.actorUserId,
    action: created
      ? "customer_portal.temp_credentials_created"
      : "customer_portal.temp_credentials_reset",
    entityType: "customer_portal_account",
    entityId: account.id,
    metadata: {
      customerId: params.customerId,
      customerNumber: updated.customer_number,
      mustChangePassword: true,
    },
  });

  return {
    account: updated,
    customer: { ...customer, customer_number: updated.customer_number },
    temporaryPassword, // One-time issuance return only; never persisted raw
    created,
  };
}

export async function changePortalPassword(params: {
  accountId: string;
  companyId: string;
  customerId: string;
  currentPassword: string;
  newPassword: string;
}) {
  const currentPassword = params.currentPassword || "";
  const newPassword = params.newPassword || "";
  if (!currentPassword) throw new ValidationError("Current password is required.");
  if (newPassword.length < 8) throw new ValidationError("New password must be at least 8 characters.");
  if (newPassword.length > 128) throw new ValidationError("New password must be 128 characters or fewer.");
  if (newPassword === currentPassword) {
    throw new ValidationError("New password must be different from your current password.");
  }

  const supabase = getSupabaseServerClient();
  const { data, error } = await supabase
    .from("customer_portal_accounts")
    .select("id, company_id, customer_id, customer_number, password_hash, is_active")
    .eq("id", params.accountId)
    .eq("company_id", params.companyId)
    .eq("customer_id", params.customerId)
    .maybeSingle();

  if (error || !data) throw new ValidationError("Portal account not found.");
  if (!data.is_active) throw new ValidationError("This portal account is deactivated.");
  if (!data.password_hash || !verifyPassword(currentPassword, String(data.password_hash))) {
    throw new ValidationError("Current password is incorrect.");
  }

  const updated = await updatePortalAccount(String(data.id), {
    password_hash: hashPassword(newPassword),
    must_change_password: false,
    is_activated: true,
  });

  await invalidatePortalTokens(String(data.id), "activation");
  await invalidatePortalTokens(String(data.id), "password_reset");

  await recordAuditSafe({
    companyId: params.companyId,
    actorUserId: null,
    action: "customer_portal.password_changed",
    entityType: "customer_portal_account",
    entityId: String(data.id),
    metadata: { customerId: params.customerId },
  });

  return { ok: true, account: updated };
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
    must_change_password: false,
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
    must_change_password: Boolean(data.must_change_password),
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
    mustChangePassword: account.must_change_password,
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

/**
 * Finds or creates a customer + portal account from a verified Google OAuth 2.0 profile.
 * - Never trusts unverified emails (caller must enforce email_verified === true).
 * - Never creates duplicate records for returning Google users or admin-created customers with the same verified email.
 * - Registers new customers directly in the main `customers` table with `service_status = 'pending_activation'`
 *   (account registration is strictly separate from paid waste collection service activation).
 */
export async function findOrCreateGooglePortalCustomer(params: {
  googleSub: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
}) {
  const googleSub = params.googleSub.trim();
  const email = params.email.trim().toLowerCase();
  const fullName = params.fullName.trim() || email.split("@")[0] || "Customer";
  if (!googleSub || !email) {
    throw new ValidationError("Verified Google identity and email are required.");
  }

  const supabase = getSupabaseServerClient();
  const now = new Date().toISOString();

  // 1. Returning Google customer by google_sub (zero duplicates)
  const { data: existingBySub } = await supabase
    .from("customer_portal_accounts")
    .select("*, customers(full_name, whatsapp_number, address)")
    .eq("google_sub", googleSub)
    .maybeSingle();

  if (existingBySub) {
    if (!existingBySub.is_active) {
      throw new ValidationError("This portal account has been deactivated. Contact your service provider.");
    }
    await updatePortalAccount(String(existingBySub.id), {
      last_login_at: now,
      avatar_url: params.avatarUrl,
      google_email: email,
    });
    if (params.avatarUrl) {
      await supabase
        .from("customers")
        .update({ avatar_url: params.avatarUrl, updated_at: now })
        .eq("id", existingBySub.customer_id);
    }
    await recordAuditSafe({
      companyId: String(existingBySub.company_id),
      actorUserId: null,
      action: "customer_portal.google_login",
      entityType: "customer_portal_account",
      entityId: String(existingBySub.id),
      metadata: { customerId: String(existingBySub.customer_id) },
    });
    const customerName =
      (existingBySub.customers as { full_name?: string } | null)?.full_name || fullName;
    return {
      accountId: String(existingBySub.id),
      companyId: String(existingBySub.company_id),
      customerId: String(existingBySub.customer_id),
      customerNumber: String(existingBySub.customer_number),
      fullName: customerName,
      created: false,
    };
  }

  // 2. Resolve active company
  let companyId = process.env.DEFAULT_COMPANY_ID?.trim() || "";
  if (!companyId) {
    const { data: company } = await supabase
      .from("companies")
      .select("id")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (!company?.id) throw new Error("No company is configured in the database.");
    companyId = String(company.id);
  }

  // 3. Secure account linking: check if an admin already created a customer with this verified email
  const { data: existingCustomer } = await supabase
    .from("customers")
    .select("id, company_id, full_name, customer_number, is_active, billing_name")
    .eq("company_id", companyId)
    .ilike("email", email)
    .maybeSingle();

  const year = new Date().getUTCFullYear();
  const yearPrefix = `INV-${year}`;

  if (existingCustomer) {
    const existingPortal = await findPortalAccountByCustomerId(
      companyId,
      String(existingCustomer.id)
    );
    if (existingPortal && !existingPortal.is_active) {
      throw new ValidationError("This portal account has been deactivated. Contact your service provider.");
    }

    let portalAccount = existingPortal;
    if (!portalAccount) {
      const baseSeq = await getNextCustomerNumberSequence(companyId, yearPrefix);
      for (let i = 0; i < 8; i += 1) {
        const candidate =
          existingCustomer.customer_number ||
          formatYearlyCustomerNumber(baseSeq + i, year, "INV");
        try {
          await setCustomerNumberOnCustomer(companyId, String(existingCustomer.id), candidate);
          portalAccount = await createPortalAccount({
            company_id: companyId,
            customer_id: String(existingCustomer.id),
            customer_number: candidate,
            created_by_user_id: null,
          });
          break;
        } catch {
          // retry on collision
        }
      }
      if (!portalAccount) throw new Error("Failed to link customer portal account.");
    }

    await supabase
      .from("customers")
      .update({
        auth_provider: "google",
        google_sub: googleSub,
        avatar_url: params.avatarUrl,
        billing_name: existingCustomer.billing_name || existingCustomer.full_name || fullName,
        updated_at: now,
      })
      .eq("id", existingCustomer.id);

    const linked = await updatePortalAccount(portalAccount.id, {
      auth_provider: "google",
      google_sub: googleSub,
      google_email: email,
      avatar_url: params.avatarUrl,
      is_active: true,
      is_activated: true,
      must_change_password: false,
      activated_at: portalAccount.activated_at || now,
      last_login_at: now,
    });

    await recordAuditSafe({
      companyId,
      actorUserId: null,
      action: "customer_portal.google_account_linked",
      entityType: "customer_portal_account",
      entityId: linked.id,
      metadata: { customerId: String(existingCustomer.id), customerNumber: linked.customer_number },
    });

    return {
      accountId: linked.id,
      companyId,
      customerId: String(existingCustomer.id),
      customerNumber: linked.customer_number,
      fullName: String(existingCustomer.full_name || fullName),
      created: false,
    };
  }

  // 4. Brand-new Google customer registration in main `customers` table
  const baseSeq = await getNextCustomerNumberSequence(companyId, yearPrefix);
  let newCustomerId = "";
  let assignedNumber = "";
  let lastErr: unknown = null;

  for (let i = 0; i < 8; i += 1) {
    const candidate = formatYearlyCustomerNumber(baseSeq + i, year, "INV");
    const { data: inserted, error: insErr } = await supabase
      .from("customers")
      .insert({
        company_id: companyId,
        area_id: null,
        plan_id: null,
        full_name: fullName,
        billing_name: fullName,
        email,
        whatsapp_number: "",
        address: "",
        avatar_url: params.avatarUrl,
        auth_provider: "google",
        google_sub: googleSub,
        customer_number: candidate,
        is_active: true,
        service_status: "pending_activation",
        whatsapp_opt_out: false,
      })
      .select("id, customer_number")
      .single();

    if (!insErr && inserted?.id) {
      newCustomerId = String(inserted.id);
      assignedNumber = String(inserted.customer_number || candidate);
      lastErr = null;
      break;
    }
    lastErr = insErr;
  }

  if (!newCustomerId || !assignedNumber) {
    throw lastErr instanceof Error
      ? lastErr
      : new Error("Failed to register Google customer account.");
  }

  const createdPortal = await createPortalAccount({
    company_id: companyId,
    customer_id: newCustomerId,
    customer_number: assignedNumber,
    created_by_user_id: null,
  });

  const activatedPortal = await updatePortalAccount(createdPortal.id, {
    auth_provider: "google",
    google_sub: googleSub,
    google_email: email,
    avatar_url: params.avatarUrl,
    is_active: true,
    is_activated: true,
    must_change_password: false,
    activated_at: now,
    last_login_at: now,
  });

  await recordAuditSafe({
    companyId,
    actorUserId: null,
    action: "customer_portal.google_registered",
    entityType: "customer_portal_account",
    entityId: activatedPortal.id,
    metadata: { customerId: newCustomerId, customerNumber: assignedNumber, email },
  });

  return {
    accountId: activatedPortal.id,
    companyId,
    customerId: newCustomerId,
    customerNumber: assignedNumber,
    fullName,
    created: true,
  };
}
