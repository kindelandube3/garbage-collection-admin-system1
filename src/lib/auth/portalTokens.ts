import crypto from "crypto";

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function normalizeCustomerNumber(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}

export function isValidCustomerNumber(input: string): boolean {
  // Allow formats like INVC-000001 or other configured prefixes (letters/numbers/hyphen).
  return /^[A-Z0-9][A-Z0-9-]{3,31}$/.test(normalizeCustomerNumber(input));
}

export function formatCustomerNumber(sequence: number, prefix = "INVC"): string {
  const safePrefix = prefix.trim().toUpperCase().replace(/[^A-Z0-9]/g, "") || "INVC";
  const num = Math.max(1, Math.floor(sequence));
  return `${safePrefix}-${String(num).padStart(6, "0")}`;
}
