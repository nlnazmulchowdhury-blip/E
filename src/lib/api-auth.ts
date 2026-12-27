// API রুটের জন্য অথেনটিকেশন/পারমিশন চেক — সেশন না থাকলে 401, অনুমতি না থাকলে 403।
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/permissions";
import { type StaffPermission } from "@/lib/staff-permissions";

export type ApiAuthResult =
  | { userId: string; error?: undefined }
  | { userId?: undefined; error: NextResponse };

export async function requireApiPermission(perm: StaffPermission): Promise<ApiAuthResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: NextResponse.json({ error: "লগইন প্রয়োজন" }, { status: 401 }) };
  }
  if (!hasPermission(session.user, perm)) {
    return { error: NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 }) };
  }
  return { userId: session.user.id };
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new Error("invalid");
    }
    return body as Record<string, unknown>;
  } catch {
    throw new Error("সঠিক JSON বডি পাঠান");
  }
}

// সার্ভিসের ত্রুটি → JSON রেসপন্স (CategoryServiceError হলে তার status)
export function apiErrorResponse(error: unknown): NextResponse {
  const status =
    error && typeof error === "object" && "status" in error && typeof (error as { status: unknown }).status === "number"
      ? (error as { status: number }).status
      : 400;
  const message = error instanceof Error ? error.message : "কিছু একটা ভুল হয়েছে";
  return NextResponse.json({ error: message }, { status });
}
