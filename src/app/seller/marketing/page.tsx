import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Megaphone,
  ShoppingBag,
  Truck,
  Wallet,
} from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, formatDate, dateLocaleFor } from "@/lib/format";
import { type CampaignStatus } from "@/lib/campaigns";
import {
  campaignPerformanceSummary,
  getSellerCampaigns,
} from "@/lib/seller-marketing";
import { CampaignForm } from "@/components/seller/campaign-form";
import { FreeDeliveryManager } from "@/components/seller/free-delivery-manager";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("SellerMarketing");
  return { title: t("title") };
}

function toBdInput(date: Date) {
  return new Date(date.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

function defaultCampaignDateInputs() {
  const now = Date.now();
  return {
    start: toBdInput(new Date(now)),
    end: toBdInput(new Date(now + 7 * 24 * 60 * 60 * 1000)),
  };
}

function statusVariant(status: CampaignStatus) {
  if (status === "ACTIVE") return "default" as const;
  if (status === "REJECTED") return "destructive" as const;
  if (status === "PENDING_APPROVAL") return "outline" as const;
  return "secondary" as const;
}

export default async function SellerMarketingPage() {
  const t = await getTranslations("SellerMarketing");
  const tType = await getTranslations("CampaignType");
  const tStatus = await getTranslations("CampaignStatus");
  const dateLocale = dateLocaleFor(await getLocale());
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const [products, campaigns] = await Promise.all([
    prisma.product.findMany({
      where: { sellerId: profile.id, deletedAt: null },
      select: { id: true, title: true, freeDelivery: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    getSellerCampaigns(profile.id),
  ]);

  const summary = campaignPerformanceSummary(campaigns);
  const scheduled = campaigns
    .filter((campaign) => campaign.status === "SCHEDULED" || campaign.status === "PENDING_APPROVAL")
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

  const { start: defaultStart, end: defaultEnd } = defaultCampaignDateInputs();

  const performanceCards = [
    { label: t("totalCampaigns"), value: summary.totalCampaigns, icon: Megaphone },
    { label: t("active"), value: summary.activeCampaigns, icon: CheckCircle2 },
    { label: t("scheduled"), value: summary.scheduledCampaigns, icon: CalendarClock },
    { label: t("pendingApproval"), value: summary.pendingRequests, icon: Clock3 },
    { label: t("unitsSold"), value: summary.totalUnits, icon: ShoppingBag },
    { label: t("campaignRevenue"), value: formatBDT(summary.totalRevenue), icon: Wallet },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">{t("heading")}</h1>
      </div>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <Megaphone className="size-5 text-primary" />
          <h2 className="font-semibold">{t("createCampaign")}</h2>
        </div>
        <div className="rounded-xl border bg-card p-4 sm:p-5">
          <CampaignForm
            products={products}
            defaultStart={defaultStart}
            defaultEnd={defaultEnd}
          />
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <Truck className="size-5 text-primary" />
          <h2 className="font-semibold">{t("freeDeliveryTitle")}</h2>
        </div>
        <p className="mb-3 text-sm text-muted-foreground">{t("freeDeliveryDesc")}</p>
        <FreeDeliveryManager products={products} />
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <BarChart3 className="size-5 text-primary" />
          <h2 className="font-semibold">{t("campaignPerformance")}</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {performanceCards.map((card) => (
            <div key={card.label} className="rounded-xl border bg-card p-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <card.icon className="size-4" />
                <span className="text-xs font-medium">{card.label}</span>
              </div>
              <p className="mt-2 text-2xl font-bold">{card.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("campaignCol")}</TableHead>
                <TableHead>{t("typeCol")}</TableHead>
                <TableHead>{t("statusCol")}</TableHead>
                <TableHead>{t("scheduleCol")}</TableHead>
                <TableHead>{t("unitsCol")}</TableHead>
                <TableHead className="text-right">{t("revenueCol")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    <Megaphone className="mx-auto mb-2 size-8 opacity-40" />
                    {t("noCampaigns")}
                  </TableCell>
                </TableRow>
              )}
              {campaigns.map((campaign) => (
                <TableRow key={campaign.id}>
                  <TableCell>
                    <p className="font-medium">{campaign.title}</p>
                    {campaign.productTitle && (
                      <p className="text-xs text-muted-foreground">{campaign.productTitle}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">{tType(`label.${campaign.type}`)}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(campaign.status)}>
                      {tStatus.has(campaign.status) ? tStatus(campaign.status) : campaign.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDate(campaign.startsAt, dateLocale)} → {formatDate(campaign.endsAt, dateLocale)}
                  </TableCell>
                  <TableCell>{campaign.units}</TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatBDT(campaign.revenue)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <CalendarClock className="size-5 text-primary" />
          <h2 className="font-semibold">{t("scheduledCampaign")}</h2>
        </div>

        {scheduled.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            {t("noScheduled")}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {scheduled.map((campaign) => (
              <div key={campaign.id} className="rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{campaign.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {tType(`label.${campaign.type}`)}
                      {campaign.productTitle ? ` • ${campaign.productTitle}` : ""}
                    </p>
                  </div>
                  <Badge variant={statusVariant(campaign.status)}>
                    {tStatus.has(campaign.status) ? tStatus(campaign.status) : campaign.status}
                  </Badge>
                </div>
                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                  <p>{t("starts", { date: formatDate(campaign.startsAt, dateLocale) })}</p>
                  <p>{t("ends", { date: formatDate(campaign.endsAt, dateLocale) })}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
