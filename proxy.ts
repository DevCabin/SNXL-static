import { NextRequest, NextResponse } from "next/server";
import { authIsConfigured, getAuth } from "@/lib/auth/server";

// Neon returns an OAuth verifier on the preview sign-in page. Exchange it
// for the HttpOnly session cookie before the Server Component reads session.
export function proxy(request: NextRequest) {
  if (!authIsConfigured()) return NextResponse.next();
  return getAuth().middleware({
    loginUrl: "/challenge",
    publicRoutes: ["/challenge/sign-in"],
  })(request);
}

// The public storefront and practice round should never require login.
export const config = {
  matcher: ["/challenge/sign-in"],
};
