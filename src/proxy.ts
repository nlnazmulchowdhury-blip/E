import { NextResponse } from "next/server";
import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

export function proxy(...args: any[]) {
  try {
    return (NextAuth(authConfig).auth as any)(...args);
  } catch {
    // পুরোনো/অমিল সিক্রেটের কুকি ডিক্রিপ্ট ব্যর্থ হলে অতিথি হিসেবে চলি।
    try {
      const request = args[0];
      const pathname = request?.nextUrl?.pathname ?? "";
      if (
        pathname.startsWith("/admin") ||
        pathname.startsWith("/seller") ||
        pathname.startsWith("/account") ||
        pathname.startsWith("/checkout")
      ) {
        const url = new URL("/login", request.url);
        url.searchParams.set("callbackUrl", pathname);
        return NextResponse.redirect(url);
      }
    } catch {
      // ignore and fall through
    }
    return NextResponse.next();
  }
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};