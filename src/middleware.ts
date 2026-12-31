import { NextRequest, NextResponse } from "next/server";
import { canRoleAccessPath } from "@/lib/auth/roles";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import {
  CUSTOMER_SESSION_COOKIE_NAME,
  verifyCustomerSessionToken,
} from "@/lib/auth/customerSession";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/tracking",
  "/schedules",
  "/requests",
  "/areas",
  "/fleet",
  "/drivers",
  "/customers",
  "/complaints",
  "/disposal",
  "/bills",
  "/plans",
  "/finance",
  "/operations",
  "/analytics",
  "/notifications",
  "/messages",
  "/whatsapp-inbox",
  "/settings",
  "/admin",
];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  // Staff login
  if (pathname === "/login" && session) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // Customer portal auth
  if (pathname === "/portal" || pathname.startsWith("/portal/")) {
    const customerToken = request.cookies.get(CUSTOMER_SESSION_COOKIE_NAME)?.value;
    const customerSession = await verifyCustomerSessionToken(customerToken);
    const isPortalLogin = pathname === "/portal";
    const isPortalChangePassword = pathname === "/portal/change-password";
    const isPortalPublic =
      pathname === "/portal/activate" ||
      pathname === "/portal/reset" ||
      pathname.startsWith("/portal/activate/") ||
      pathname.startsWith("/portal/reset/");

    if (isPortalLogin && customerSession) {
      return NextResponse.redirect(
        new URL(
          customerSession.mustChangePassword ? "/portal/change-password" : "/portal/account",
          request.url
        )
      );
    }
    if (!isPortalLogin && !isPortalPublic && !customerSession) {
      const loginUrl = new URL("/portal", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    // Enforce mandatory first-login password change: cannot bypass to /portal/account.
    if (customerSession?.mustChangePassword && !isPortalChangePassword && !isPortalPublic) {
      return NextResponse.redirect(new URL("/portal/change-password", request.url));
    }
    // If logged in as customer, allow. (API routes under /api/portal handle their own auth)
    return NextResponse.next();
  }

  if (isProtectedPath(pathname)) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (!canRoleAccessPath(session.role, pathname)) {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/portal",
    "/portal/:path*",
    "/dashboard/:path*",
    "/tracking/:path*",
    "/schedules/:path*",
    "/requests/:path*",
    "/areas/:path*",
    "/fleet/:path*",
    "/drivers/:path*",
    "/customers/:path*",
    "/complaints/:path*",
    "/disposal/:path*",
    "/bills/:path*",
    "/plans/:path*",
    "/finance/:path*",
    "/operations/:path*",
    "/analytics/:path*",
    "/notifications/:path*",
    "/messages/:path*",
    "/whatsapp-inbox/:path*",
    "/settings/:path*",
    "/admin/:path*",
  ],
};
