import { NextRequest, NextResponse } from "next/server";

const AUTH_PAGES = new Set(["/login", "/register"]);

export function middleware(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  const { pathname } = req.nextUrl;
  const isAuthPage = AUTH_PAGES.has(pathname);

  if (!token && !isAuthPage) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (token && isAuthPage) {
    return NextResponse.redirect(new URL("/decks", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/decks/:path*",
    "/study/:path*",
    "/settings/:path*",
    "/login",
    "/register",
  ],
};
