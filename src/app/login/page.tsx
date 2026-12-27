import { auth, signOut } from "@/auth";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "লগইন" };

// আগে লগইন থাকলে এই পেজ সরাসরি হোমে পাঠিয়ে দিত। ফলে অ্যাডমিন লগইন থাকা
// ব্রাউজারে সেলার অ্যাকাউন্টে লগইন করা যেত না — ফর্মটাই দেখা যেত না।
// এখন ফর্ম সবসময় দেখানো হয়; অন্য অ্যাকাউন্টে লগইন করলে সেশন বদলে যায়।
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string; callbackUrl?: string }>;
}) {
  const session = await auth();

  const { registered, callbackUrl } = await searchParams;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-3 px-4 py-6 sm:py-12">
      {session?.user && (
        <div className="flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/70 bg-card px-4 py-3 text-sm">
          <p className="text-muted-foreground">
            আপনি এখন{" "}
            <span className="font-semibold text-navy">{session.user.email}</span> হিসেবে লগইন আছেন —
            অন্য অ্যাকাউন্টে লগইন করলে এই সেশন বদলে যাবে।
          </p>
          <div className="flex items-center gap-2">
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button
                type="submit"
                className="cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition hover:bg-muted"
              >
                লগআউট
              </button>
            </form>
            <a
              href={session.user.role === "ADMIN" ? "/admin" : session.user.role === "SELLER" ? "/seller" : "/"}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-brand px-3 py-1.5 text-xs font-semibold text-navy transition hover:brightness-95"
            >
              নিজের ড্যাশবোর্ডে যান
            </a>
          </div>
        </div>
      )}
      <LoginForm registered={registered === "1"} callbackUrl={callbackUrl} />
    </div>
  );
}
