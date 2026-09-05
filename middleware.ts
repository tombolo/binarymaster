import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { isSoleAdminEmail } from "@/lib/auth/admin-access";
import { ADMIN_SESSION_COOKIE } from "@/lib/auth/admin-config";
import { verifyAdminSessionToken } from "@/lib/auth/admin-token";
import { SESSION_COOKIE } from "@/lib/auth/config";
import { verifySessionToken } from "@/lib/auth/token";

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = token ? await verifySessionToken(token) : null;

  const adminToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const adminCandidate = adminToken ? await verifyAdminSessionToken(adminToken) : null;
  const admin =
    adminCandidate && isSoleAdminEmail(adminCandidate.email) ? adminCandidate : null;

  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/dashboard")) {
    const tradeUrl = new URL(pathname.replace(/^\/dashboard/, "/trade"), request.url);
    tradeUrl.search = request.nextUrl.search;
    return NextResponse.redirect(tradeUrl);
  }

  if (pathname === "/admin/login") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (pathname.startsWith("/admin")) {
    if (!admin) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", "/admin");
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  }

  if (pathname.startsWith("/api/admin")) {
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.next();
  }

  if (pathname.startsWith("/trade")) {
    if (admin) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }

    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (pathname === "/login" || pathname === "/signup") {
    if (admin) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }

    if (user) {
      const redirect = request.nextUrl.searchParams.get("redirect");
      const destination =
        redirect && redirect.startsWith("/") && !redirect.startsWith("/admin")
          ? redirect
          : "/trade";
      return NextResponse.redirect(new URL(destination, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/trade",
    "/trade/:path*",
    "/dashboard",
    "/dashboard/:path*",
    "/login",
    "/signup",
    "/admin",
    "/admin/:path*",
    "/api/admin",
    "/api/admin/:path*",
  ],
};
