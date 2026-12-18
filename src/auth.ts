import { cache } from "react";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { checkRateLimit } from "@/lib/rate-limit";
import { authConfig } from "@/auth.config";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

// JWT সেশন ডাটাবেজ রিসেট/সিড বদলালেও বেঁচে থাকে — পুরোনো টোকেনের user id
// আর ডাটাবেজে থাকে না, তখন cart/wishlist-এর মতো FK লেখায় 500 পড়ে।
// তাই প্রতিটি সেশন রিডে ইউজারটা ডাটাবেজে আছে কি না যাচাই করি; না থাকলে
// null ফেরানো হয়, Auth.js তখন সেশন কুকি মুছে দেয়।
// react cache() একই রিকোয়েস্টে একাধিক auth() কল হলে কোয়েরিটা একবারই চালায়।
const baseJwt = authConfig.callbacks.jwt;

const getSessionUserStatus = cache(async (userId: string): Promise<string | null> => {
  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { status: true },
  });
  return dbUser?.status ?? null;
});

const _nextAuth = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async jwt(params) {
      const token = (await baseJwt?.(params)) ?? params.token;

      // সদ্য লগইন — authorize() ইতিমধ্যে ডাটাবেজ থেকে যাচাই করেছে
      if (params.user) return token;

      const userId = (token.id as string | undefined) ?? token.sub;
      if (!userId) return token;

      const status = await getSessionUserStatus(userId);
      if (!status || status === "SUSPENDED") return null;

      token.status = status;
      return token;
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
      },
      authorize: async (credentials) => {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        // ইমেইল সবসময় ছোট হাতের অক্ষরে সংরক্ষিত — লগইনেও একইভাবে নরমালাইজ করি
        const email = parsed.data.email.trim().toLowerCase();
        const { password } = parsed.data;

        const rl = await checkRateLimit(`login:${email}`, 5, 15 * 60 * 1000);
        if (!rl.ok) return null;
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return null;

        if (user.status === "SUSPENDED") return null;

        const valid = await verifyPassword(password, user.password);
        if (!valid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          permissions: user.permissions as string[] | null,
          status: user.status,
          staffSellerId: user.staffSellerId,
        };
      },
    }),
  ],
});

export const { handlers, signIn, signOut } = _nextAuth;
const _rawAuth = _nextAuth.auth as (...args: any[]) => any;

// স্টেল/অমিল সিক্রেটের কুকি ডিক্রিপ্ট ব্যর্থ হলে JWTSessionError ছোঁড়ে,
// যা পেজ রেন্ডার ভেঙে দেয়। সেটা ধরে null ফেরাই, ফলে অ্যাপ অতিথি হিসেবে চলে।
export const auth = async (...args: any[]) => {
  try {
    return await _rawAuth(...args);
  } catch {
    return null;
  }
};
