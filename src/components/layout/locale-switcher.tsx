"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { setLocaleAction } from "@/lib/actions/locale";
import { cn } from "@/lib/utils";

const options = [
  { code: "bn", label: "বাং" },
  { code: "en", label: "EN" },
];

export function LocaleSwitcher({ tone = "light" }: { tone?: "light" | "dark" }) {
  const locale = useLocale();
  const router = useRouter();

  async function switchTo(next: string) {
    if (next === locale) return;
    await setLocaleAction(next);
    router.refresh();
  }

  return (
    <div
      className={cn(
        "flex items-center overflow-hidden rounded-lg border text-xs font-semibold",
        tone === "dark" && "border-white/20"
      )}
    >
      {options.map((o) => (
        <button
          key={o.code}
          type="button"
          onClick={() => switchTo(o.code)}
          aria-pressed={o.code === locale}
          className={cn(
            "cursor-pointer px-2.5 py-1.5 transition-colors",
            o.code === locale
              ? tone === "dark"
                ? "bg-primary text-navy"
                : "bg-navy text-white"
              : tone === "dark"
                ? "text-white/75 hover:bg-white/10"
                : "text-muted-foreground hover:bg-muted"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
