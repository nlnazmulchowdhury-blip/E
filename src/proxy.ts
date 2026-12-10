import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

export function proxy(...args: any[]) {
  return (NextAuth(authConfig).auth as any)(...args);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|.*\..*).*)"],
};
