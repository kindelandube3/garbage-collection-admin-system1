export const CUSTOMER_SESSION_COOKIE_NAME = "gc_customer_session";
export const CUSTOMER_SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface CustomerSessionPayload {
  accountId: string;
  customerId: string;
  companyId: string;
  customerNumber: string;
  fullName: string;
  mustChangePassword?: boolean;
  exp: number;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be set in environment variables (at least 16 characters).");
  }
  return secret;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLength = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLength));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function getHmacKey(): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  // Domain-separated key so staff session tokens can never verify as customer tokens (and vice versa).
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(`customer-portal-session:${getAuthSecret()}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signCustomerSessionToken(
  data: Omit<CustomerSessionPayload, "exp">
): Promise<string> {
  const payload: CustomerSessionPayload = {
    ...data,
    exp: Math.floor(Date.now() / 1000) + CUSTOMER_SESSION_DURATION_SECONDS,
  };
  const encoder = new TextEncoder();
  const payloadEncoded = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await getHmacKey();
  const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(payloadEncoded));
  const signatureEncoded = bytesToBase64Url(new Uint8Array(signatureBuffer));
  return `${payloadEncoded}.${signatureEncoded}`;
}

export async function verifyCustomerSessionToken(
  token: string | undefined
): Promise<CustomerSessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadEncoded, signatureEncoded] = parts;
  if (!payloadEncoded || !signatureEncoded) return null;
  try {
    const key = await getHmacKey();
    const encoder = new TextEncoder();
    const signatureBytes = base64UrlToBytes(signatureEncoded);
    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes as BufferSource,
      encoder.encode(payloadEncoded)
    );
    if (!isValid) return null;
    const decodedJson = new TextDecoder().decode(base64UrlToBytes(payloadEncoded));
    const payload = JSON.parse(decodedJson) as CustomerSessionPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (!payload.accountId || !payload.customerId || !payload.companyId || !payload.customerNumber) return null;
    return payload;
  } catch {
    return null;
  }
}
