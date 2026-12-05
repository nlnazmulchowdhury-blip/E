import { redirect } from "next/navigation";
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Megaphone,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatBDT, formatDate } from "@/lib/format";
import {
  CAMPAIGN_STATUS_LABELS,
  campaignTypeLabel,
  type CampaignStatus,
} from "@/lib/campaigns";
import {
  campaignPerformanceSummary,
  getSellerCampaigns,
} from "@/lib/seller-marketing";
import { CampaignForm } from "@/components/seller/campaign-form";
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
export const metadata = { title: "Marketing & Promotion" };

function toBdInput(date: Date) {
  return new Date(date.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

function statusVariant(status: CampaignStatus) {
  if (status === "ACTIVE") return "default" as const;
  if (status === "REJECTED") return "destructive" as const;
  if (status === "PENDING_APPROVAL") return "outline" as const;
  return "secondary" as const;
}

export default async function SellerMarketingPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const [products, campaigns] = await Promise.all([
    prisma.product.findMany({
      where: { sellerId: profile.id, deletedAt: null },
      select: { id: true, title: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    getSellerCampaigns(profile.id),
  ]);

  const summary = campaignPerformanceSummary(campaigns);
  const scheduled = campaigns
    .filter((campaign) => campaign.status === "SCHEDULED" || campaign.status === "PENDING_APPROVAL")
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

  const now = Date.now();
  const defaultStart = toBdInput(new Date(now));
  const defaultEnd = toBdInput(new Date(now + 7 * 24 * 60 * 60 * 1000));

  const performanceCards = [
    { label: "Total Campaigns", value: summary.totalCampaigns, icon: Megaphone },
    { label: "Active", value: summary.activeCampaigns, icon: CheckCircle2 },
    { label: "Scheduled", value: summary.scheduledCampaigns, icon: CalendarClock },
    { label: "Pending Approval", value: summary.pendingRequests, icon: Clock3 },
    { label: "Units Sold", value: summary.totalUnits, icon: ShoppingBag },
    { label: "Campaign Revenue", value: formatBDT(summary.totalRevenue), icon: Wallet },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Marketing &amp; Promotion</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          ক্যাম্পেইন তৈরি করুন, পারফরম্যান্স দেখুন এবং শিডিউল পরিচালনা করুন।
        </p>
      </div>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <Megaphone className="size-5 text-primary" />
          <h2 className="font-semibold">Create Campaign</h2>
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
          <BarChart3 className="size-5 text-primary" />
          <h2 className="font-semibold">Campaign Performance</h2>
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
                <TableHead>Campaign</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Units</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    <Megaphone className="mx-auto mb-2 size-8 opacity-40" />
                    এখনো কোনো ক্যাম্পেইন নেই — উপরে প্রথম ক্যাম্পেইন তৈরি করুন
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
                  <TableCell className="text-sm">{campaignTypeLabel(campaign.type)}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(campaign.status)}>
                      {CAMPAIGN_STATUS_LABELS[campaign.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDate(campaign.startsAt)} → {formatDate(campaign.endsAt)}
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
          <h2 className="font-semibold">Scheduled Campaign</h2>
        </div>

        {scheduled.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            কোনো শিডিউলড বা অনুমোদন-অপেক্ষমাণ ক্যাম্পেইন নেই
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {scheduled.map((campaign) => (
              <div key={campaign.id} className="rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{campaign.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {campaignTypeLabel(campaign.type)}
                      {campaign.productTitle ? ` • ${campaign.productTitle}` : ""}
                    </p>
                  </div>
                  <Badge variant={statusVariant(campaign.status)}>
                    {CAMPAIGN_STATUS_LABELS[campaign.status]}
                  </Badge>
                </div>
                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                  <p>শুরু: {formatDate(campaign.startsAt)}</p>
                  <p>শেষ: {formatDate(campaign.endsAt)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
