import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Reachable without signing in. Everything else needs a valid session cookie.
const PUBLIC_PATHS = new Set(["/login", "/api/auth"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  // A missing AUTH_SECRET must lock the system, never open it
  const secret = process.env.AUTH_SECRET;
  const session = request.cookies.get("yyt_session")?.value;
  if (secret && session === secret) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "請先登入" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // Skip build assets and images directly under public/ (the image optimizer
  // requests those without cookies). Never exclude /api here.
  matcher: ["/((?!_next/static/|_next/image|[^/]+\\.(?:png|svg|ico)$).*)"],
};
