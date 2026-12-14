import { Construction } from "lucide-react";
import { getTranslations } from "next-intl/server";

export async function ComingSoon({ title }: { title: string }) {
  const t = await getTranslations("SellerCommon");
  return (
    <div className="rounded-xl border bg-card p-8 text-center">
      <Construction className="mx-auto size-10 text-muted-foreground" />
      <h1 className="mt-4 text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("comingSoon")}
      </p>
    </div>
  );
}
