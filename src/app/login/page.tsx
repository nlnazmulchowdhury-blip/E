import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "লগইন" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string; callbackUrl?: string }>;
}) {
  const session = await auth();
  if (session?.user) redirect("/");

  const { registered, callbackUrl } = await searchParams;

  return (
    <div className="mx-auto flex w-full max-w-6xl items-center justify-center px-4 py-6 sm:py-12">
      <LoginForm registered={registered === "1"} callbackUrl={callbackUrl} />
    </div>
  );
}
