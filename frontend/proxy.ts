import { NextRequest, NextResponse } from "next/server";

const AUTH_PAGES = new Set(["/login", "/register"]);

/**
 * Coarse navigation gate only. Both cookies are httpOnly and cannot be read by
 * JavaScript, but middleware runs on the server so it can see them.
 *
 * - `fl_access`  short-lived access token (15 min, path=/)
 * - `fl_session` non-sensitive hint that a refresh token exists (path=/)
 * - `fl_refresh` long-lived refresh token (30 days, scoped to /api/auth)
 *
 * If only the refresh token is left the user is still signed in; the client
 * exchanges it for a new access token on the first API call.
 */
export function proxy(req: NextRequest) {
  const accessToken = req.cookies.get("fl_access")?.value;
  const sessionHint = req.cookies.get("fl_session")?.value;
  const hasSession = Boolean(accessToken || sessionHint);

  const { pathname } = req.nextUrl;
  const isAuthPage = AUTH_PAGES.has(pathname);

  if (!hasSession && !isAuthPage) {
    const loginUrl = new URL("/login", req.url);
    if (pathname !== "/") loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (hasSession && isAuthPage) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/decks/:path*",
    "/study/:path*",
    "/paths",
    "/paths/:path*",
    "/analytics",
    "/analytics/:path*",
    "/onboarding",
    "/settings/:path*",
    "/login",
    "/register",
  ],
};
