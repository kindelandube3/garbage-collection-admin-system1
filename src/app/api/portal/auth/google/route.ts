import { NextRequest, NextResponse } from "next/server";
import {
  createGoogleOAuthRequest,
  GOOGLE_OAUTH_STATE_COOKIE,
  isGoogleOAuthConfigured,
} from "@/lib/auth/googleOAuth";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/portal?error=google_not_configured", origin)
    );
  }

  try {
    const redirectUri = `${origin}/api/portal/auth/google/callback`;
    const { authUrl, signedStateCookie } = createGoogleOAuthRequest(redirectUri);

    const response = NextResponse.redirect(authUrl);
    response.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, signedStateCookie, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 10,
    });
    return response;
  } catch {
    return NextResponse.redirect(
      new URL("/portal?error=google_start_failed", origin)
    );
  }
}
