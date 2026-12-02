import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

export default NextAuth(authConfig).auth;

export const config = {
  // সব পেজ রুটে চলে, যাতে /ADMIN-এর মতো বড় হাতের লেখা ঠিক করা যায়;
  // স্ট্যাটিক ফাইল ও api রুট বাদ।
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
