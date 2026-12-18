import type { NextAuthConfig } from "next-auth";
import { NextResponse } from "next/server";

export const authConfig = {
  session: { strategy: "jwt" },
  logger: {
    // পুরোনো/অমিল সিক্রেটের কুকি ডিক্রিপ্ট ব্যর্থ হলে JWTSessionError আসে।
    // এটা ব্যবহারকারীর জন্য ক্ষতিকর নয় (অতিথি হিসেবে চলে), তাই লগ নয়েজ এড়াতে উপেক্ষা করি।
    error(error) {
      const message = String((error as { message?: unknown })?.message ?? error ?? "");
      const name = String((error as { name?: unknown })?.name ?? "");
      if (name === "JWTSessionError" || /no matching decryption secret/i.test(message)) {
        return;
      }
      console.error("[auth][error]", error);
    },
    warn(code) {
      console.warn("[auth][warn]", code);
    },
    debug() {},
  },
  // অ্যাপ-নির্দিষ্ট কুকি নাম — localhost-এর অন্য NextAuth অ্যাপের
  // authjs.session-token কুকির সাথে সংঘর্ষ (JWTSessionError) এড়াতে
  cookies: {
    sessionToken: {
      name: "temobay.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax" as const,
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = (user as { role?: string }).role;
        token.id = user.id;
        token.permissions = (user as { permissions?: string[] | null }).permissions ?? [];
        token.status = (user as { status?: string }).status ?? "ACTIVE";
        token.staffSellerId = (user as { staffSellerId?: string | null }).staffSellerId ?? null;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as "CUSTOMER" | "SELLER" | "ADMIN" | "STAFF";
        session.user.permissions = (token.permissions as string[] | null) ?? [];
        session.user.status = token.status as string | undefined;
        session.user.staffSellerId = (token.staffSellerId as string | null) ?? null;
      }
      return session;
    },
    authorized({ auth, request }) {
      const { nextUrl } = request;

      // URL কেস-সেনসিটিভ: /ADMIN বা /Admin লিখলে ৪০৪ আসে।
      // সব প্রোটেক্টেড প্রিফিক্স ছোট হাতের হলে সেখানে রিডাইরেক্ট করি।
      const lowerPath = nextUrl.pathname.toLowerCase();
      if (lowerPath !== nextUrl.pathname) {
        if (/^\/(admin|seller|account|checkout|login)(\/|$)/.test(lowerPath)) {
          const url = nextUrl.clone();
          url.pathname = lowerPath;
          return NextResponse.redirect(url);
        }
      }

      const isLoggedIn = !!auth?.user;
      const role = auth?.user?.role as string | undefined;
      const isSuspended = auth?.user?.status === "SUSPENDED";
      const protectedPath =
        nextUrl.pathname.startsWith("/admin") ||
        nextUrl.pathname.startsWith("/seller") ||
        nextUrl.pathname.startsWith("/account") ||
        nextUrl.pathname.startsWith("/checkout");

      if (isSuspended && protectedPath) {
        return NextResponse.redirect(new URL("/access-denied", nextUrl));
      }

      if (nextUrl.pathname.startsWith("/admin")) {
        if (!isLoggedIn) {
          return NextResponse.redirect(
            new URL(`/login?callbackUrl=${encodeURIComponent(nextUrl.pathname)}`, nextUrl)
          );
        }
        if (role !== "ADMIN" && role !== "STAFF") {
          return NextResponse.redirect(new URL("/access-denied", nextUrl));
        }
        return true;
      }
      if (nextUrl.pathname.startsWith("/seller")) {
        if (!isLoggedIn) {
          return NextResponse.redirect(
            new URL(`/login?callbackUrl=${encodeURIComponent(nextUrl.pathname)}`, nextUrl)
          );
        }
        // সেলার অ্যাক্সেস রোল নয়, অনুমোদিত সেলার প্রোফাইলের উপর নির্ভর করে
        // (একজন ইউজার এডমিন ও সেলার দুটোই হতে পারে) — প্রকৃত যাচাই পেজ/লেআউটে হয়।
        return true;
      }
      if (
        nextUrl.pathname.startsWith("/account") ||
        nextUrl.pathname.startsWith("/checkout")
      ) {
        return isLoggedIn;
      }
      return true;
    },
  },
} satisfies NextAuthConfig;
