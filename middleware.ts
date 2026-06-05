import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/config";
import { verifySessionToken } from "@/lib/auth/token";

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = token ? await verifySessionToken(token) : null;
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/dashboard")) {
    const tradeUrl = new URL(pathname.replace(/^\/dashboard/, "/trade"), request.url);
    tradeUrl.search = request.nextUrl.search;
    return NextResponse.redirect(tradeUrl);
  }

  if (pathname.startsWith("/trade")) {
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (pathname === "/login" || pathname === "/signup") {
    if (user) {
      return NextResponse.redirect(new URL("/trade", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/trade", "/trade/:path*", "/dashboard", "/dashboard/:path*", "/login", "/signup"],
};
