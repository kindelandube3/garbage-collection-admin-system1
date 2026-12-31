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
  // Allow formats like INVC-000001, INV-2026-0001, or other configured prefixes (letters/numbers/hyphen).
  return /^[A-Z0-9][A-Z0-9-]{3,31}$/.test(normalizeCustomerNumber(input));
}

export function formatCustomerNumber(sequence: number, prefix = "INVC"): string {
  const safePrefix = prefix.trim().toUpperCase().replace(/[^A-Z0-9]/g, "") || "INVC";
  const num = Math.max(1, Math.floor(sequence));
  return `${safePrefix}-${String(num).padStart(6, "0")}`;
}

/**
 * Generates a collision-resistant yearly customer ID such as INV-2026-0001.
 * Year defaults dynamically to the current UTC year (never hardcoded).
 */
export function formatYearlyCustomerNumber(
  sequence: number,
  year: number = new Date().getUTCFullYear(),
  prefix = "INV"
): string {
  const safePrefix = prefix.trim().toUpperCase().replace(/[^A-Z0-9]/g, "") || "INV";
  const safeYear = Number.isInteger(year) && year >= 2000 && year <= 9999
    ? year
    : new Date().getUTCFullYear();
  const num = Math.max(1, Math.floor(sequence));
  return `${safePrefix}-${safeYear}-${String(num).padStart(4, "0")}`;
}

/**
 * Cryptographically secure temporary password generator using crypto.randomInt.
 * Guarantees at least one uppercase, lowercase, digit, and symbol while avoiding
 * visually ambiguous characters (0/O, 1/I/l).
 */
export function generateTemporaryPassword(length = 12): string {
  const safeLen = Math.max(10, Math.min(32, Math.floor(length)));
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*-_";
  const all = upper + lower + digits + symbols;

  const chars: string[] = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];

  while (chars.length < safeLen) {
    chars.push(all[crypto.randomInt(all.length)]);
  }

  // Fisher-Yates shuffle using CSPRNG
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join("");
}
