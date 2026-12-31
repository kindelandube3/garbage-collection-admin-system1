import { NextRequest, NextResponse } from "next/server";
import {
  CUSTOMER_SESSION_COOKIE_NAME,
  CUSTOMER_SESSION_DURATION_SECONDS,
  signCustomerSessionToken,
} from "@/lib/auth/customerSession";
import {
  exchangeGoogleCodeForProfile,
  GOOGLE_OAUTH_STATE_COOKIE,
  verifyGoogleOAuthStateCookie,
} from "@/lib/auth/googleOAuth";
import { findOrCreateGooglePortalCustomer } from "@/services/customerPortalService";

function redirectWithError(origin: string, code: string) {
  const res = NextResponse.redirect(new URL(`/portal?error=${encodeURIComponent(code)}`, origin));
  res.cookies.delete(GOOGLE_OAUTH_STATE_COOKIE);
  return res;
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const search = request.nextUrl.searchParams;

  // Handle user-cancelled or Google-denied authentication gracefully
  const oauthError = search.get("error");
  if (oauthError) {
    return redirectWithError(
      origin,
      oauthError === "access_denied" ? "google_cancelled" : "google_auth_failed"
    );
  }

  const code = search.get("code") || "";
  const stateParam = search.get("state") || "";
  const stateCookie = request.cookies.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;
  const verifiedState = verifyGoogleOAuthStateCookie(stateCookie);

  if (!code || !stateParam || !verifiedState || verifiedState.state !== stateParam) {
    return redirectWithError(origin, "google_invalid_state");
  }

  try {
    const redirectUri = `${origin}/api/portal/auth/google/callback`;
    const profile = await exchangeGoogleCodeForProfile({
      code,
      codeVerifier: verifiedState.codeVerifier,
      redirectUri,
    });

    const account = await findOrCreateGooglePortalCustomer({
      googleSub: profile.sub,
      email: profile.email,
      fullName: profile.fullName,
      avatarUrl: profile.avatarUrl,
    });

    const sessionToken = await signCustomerSessionToken({
      accountId: account.accountId,
      customerId: account.customerId,
      companyId: account.companyId,
      customerNumber: account.customerNumber,
      fullName: account.fullName,
      mustChangePassword: false,
    });

    const response = NextResponse.redirect(new URL("/portal/account", origin));
    response.cookies.delete(GOOGLE_OAUTH_STATE_COOKIE);
    response.cookies.set(CUSTOMER_SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: CUSTOMER_SESSION_DURATION_SECONDS,
    });
    return response;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.toLowerCase().includes("deactivated")) {
      return redirectWithError(origin, "account_deactivated");
    }
    return redirectWithError(origin, "google_auth_failed");
  }
}
