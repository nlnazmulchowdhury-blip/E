import { NextResponse, type NextRequest } from "next/server";
import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

export async function proxy(request: NextRequest, ...rest: unknown[]) {
  // সেলার লেআউটে বর্তমান পথ জানার জন্য হেডার — কোন মডিউল বন্ধ তার যাচাই হবে
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);

  try {
    const result = await (NextAuth(authConfig).auth as any)(request, ...rest);
    if (result instanceof Response) {
      // পাস-থ্রু হলে হেডারসহ পরের ধাপে পাঠাই; রিডাইরেক্ট হলে সেটাই ফেরত দিই
      if (result.headers.get("x-middleware-next") === "1") {
        const forwarded = NextResponse.next({ request: { headers: requestHeaders } });
        for (const cookie of result.headers.getSetCookie()) {
          forwarded.headers.append("set-cookie", cookie);
        }
        return forwarded;
      }
      return result;
    }
    return NextResponse.next({ request: { headers: requestHeaders } });
  } catch {
    // পুরোনো/অমিল সিক্রেটের কুকি ডিক্রিপ্ট ব্যর্থ হলে অতিথি হিসেবে চলি।
    try {
      const pathname = request.nextUrl.pathname ?? "";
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
    return NextResponse.next({ request: { headers: requestHeaders } });
  }
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
