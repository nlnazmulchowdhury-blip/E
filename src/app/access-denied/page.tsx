import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldX, Clock, Ban } from "lucide-react";
import { auth, signOut } from "@/auth";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata = { title: "অ্যাক্সেস নেই" };

// সেলার লগইন সফল হলেও প্রোফাইল অনুমোদিত না হলে এই পেজে আসে। শুধু
// "অ্যাক্সেস নেই" দেখালে মনে হয় লগইনই হয়নি — তাই প্রকৃত কারণ দেখানো হয়।
async function sellerNotice(userId: string, role: string) {
  if (role === "ADMIN") return null;
  const profile = await prisma.sellerProfile.findUnique({
    where: { userId },
    select: { status: true, deletedAt: true, rejectionReason: true, shop: { select: { name: true } } },
  });
  if (!profile) return null;
  if (profile.deletedAt || profile.status === "SUSPENDED") {
    return {
      icon: "ban" as const,
      title: "আপনার সেলার অ্যাকাউন্ট স্থগিত আছে",
      body: "সেলার প্যানেল ব্যবহার করতে সাপোর্টে যোগাযোগ করুন।",
    };
  }
  if (profile.status === "PENDING") {
    return {
      icon: "clock" as const,
      title: "লগইন সফল হয়েছে — সেলার আবেদন এখনো অনুমোদনের অপেক্ষায়",
      body: `${
        profile.shop?.name ? `"${profile.shop.name}" শপের` : "আপনার"
      } আবেদন অ্যাডমিন দেখছেন। অনুমোদন পেলে সেলার প্যানেল খুলে যাবে।`,
    };
  }
  if (profile.status === "REJECTED") {
    return {
      icon: "ban" as const,
      title: "আপনার সেলার আবেদন অনুমোদিত হয়নি",
      body: profile.rejectionReason
        ? `কারণ: ${profile.rejectionReason}`
        : "তথ্য ঠিক করে আবার আবেদন করতে পারেন।",
    };
  }
  return null;
}

export default async function AccessDeniedPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const notice = await sellerNotice(session.user.id, session.user.role ?? "CUSTOMER");
  const Icon = notice?.icon === "clock" ? Clock : notice?.icon === "ban" ? Ban : ShieldX;

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 py-12 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <Icon className="size-8" />
      </span>
      <h1 className="text-2xl font-bold">
        {notice ? notice.title : "আপনার এই পেজে অ্যাক্সেস নেই"}
      </h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {notice ? notice.body : "এই পেজটি শুধুমাত্র অনুমোদিত ইউজারদের জন্য।"}
        {" আপনি "}
        <span className="font-medium">{session.user.name ?? session.user.email}</span> হিসেবে লগইন
        আছেন — অন্য অ্যাকাউন্টে ঢুকতে হলে আগে লগআউট করুন।
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {notice && (
          <Button asChild>
            <Link href="/become-seller">সেলার আবেদন দেখুন</Link>
          </Button>
        )}
        <Button asChild variant={notice ? "outline" : "default"}>
          <Link href="/">হোম পেজে যান</Link>
        </Button>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <Button type="submit" variant="outline" className="cursor-pointer">
            লগআউট করে অন্য অ্যাকাউন্টে লগইন করুন
          </Button>
        </form>
      </div>
    </div>
  );
}
