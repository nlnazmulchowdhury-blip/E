import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, formatDate, dateLocaleFor } from "@/lib/format";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ReceiptText,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { cn } from "cn";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerEarnings");
  return { title: t("recentTransactions") };
}

const money = (value: number) => formatBDT(value).replace("৳", "৳\u2009");

type Transaction = {
  id: string;
  date: Date;
  title: string;
  meta: string;
  amount: number;
  credit: boolean;
  statusKey: string;
};

const isoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** "YYYY-MM-DD" লেখা তারিখকে দিনের শুরু বা শেষ সময়ে বদলায় */
function parseDay(value: string | undefined, edge: "start" | "end") {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  if (edge === "end") date.setHours(23, 59, 59, 999);
  return date;
}

export default async function SellerTransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const t = await getTranslations("SellerEarnings");
  const tWd = await getTranslations("WithdrawStatus");
  const tMethod = await getTranslations("PaymentMethodName");
  const dateLocale = dateLocaleFor(await getLocale());
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  const sp = await searchParams;

  const accountStart = new Date(profile.createdAt);
  accountStart.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const parsedFrom = parseDay(sp.from, "start");
  const parsedTo = parseDay(sp.to, "end");
  const validFrom =
    parsedFrom && parsedFrom >= accountStart && parsedFrom <= today ? parsedFrom : null;
  const validTo = parsedTo && parsedTo >= accountStart && parsedTo <= today ? parsedTo : null;

  let rangeStart: Date;
  let rangeEnd: Date;
  if (validFrom && validTo) {
    if (validTo < validFrom) {
      rangeStart = new Date(validTo);
      rangeStart.setHours(0, 0, 0, 0);
      rangeEnd = new Date(validFrom);
      rangeEnd.setHours(23, 59, 59, 999);
    } else {
      rangeStart = new Date(validFrom);
      rangeStart.setHours(0, 0, 0, 0);
      rangeEnd = new Date(validTo);
      rangeEnd.setHours(23, 59, 59, 999);
    }
  } else if (validFrom) {
    rangeStart = new Date(validFrom);
    rangeStart.setHours(0, 0, 0, 0);
    rangeEnd = new Date(validFrom);
    rangeEnd.setHours(23, 59, 59, 999);
  } else if (validTo) {
    rangeStart = new Date(validTo);
    rangeStart.setHours(0, 0, 0, 0);
    rangeEnd = new Date(validTo);
    rangeEnd.setHours(23, 59, 59, 999);
  } else {
    rangeStart = accountStart;
    rangeEnd = new Date();
  }

  const minDay = isoDay(accountStart);
  const maxDay = isoDay(today);
  const fromValue = validFrom ? isoDay(validFrom) : validTo ? isoDay(validTo) : "";
  const toValue = validTo ? isoDay(validTo) : validFrom ? isoDay(validFrom) : "";

  const [commissions, withdrawalList] = await Promise.all([
    prisma.commission.findMany({
      where: { sellerId: profile.id, createdAt: { gte: rangeStart, lte: rangeEnd } },
      include: { orderItem: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.withdrawal.findMany({
      where: { sellerId: profile.id, requestedAt: { gte: rangeStart, lte: rangeEnd } },
      orderBy: { requestedAt: "desc" },
    }),
  ]);

  const transactions: Transaction[] = [
    ...commissions.map((item) => ({
      id: `c-${item.id}`,
      date: item.createdAt,
      title: item.orderItem.title,
      meta: t("orderMeta", { id: item.orderId.slice(-6).toUpperCase() }),
      amount: Number(item.amount),
      credit: true,
      statusKey: item.status === "PAID" ? "PAID" : "PENDING",
    })),
    ...withdrawalList.map((item) => ({
      id: `w-${item.id}`,
      date: item.requestedAt,
      title: t("withdrawalTitle", {
        method: tMethod.has(item.method) ? tMethod(item.method) : item.method,
      }),
      meta: t("requestMeta", { id: item.id.slice(-6).toUpperCase() }),
      amount: Number(item.amount),
      credit: false,
      statusKey: item.status,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  const totalIn = transactions.filter((item) => item.credit).reduce((sum, item) => sum + item.amount, 0);
  const totalOut = transactions.filter((item) => !item.credit).reduce((sum, item) => sum + item.amount, 0);
  const net = totalIn - totalOut;

  const kpis = [
    {
      label: t("totalIncome"),
      value: money(totalIn),
      icon: TrendingUp,
      iconTone: "bg-success-soft text-success-hover",
      valueTone: "text-success-hover",
    },
    {
      label: t("totalWithdrawn"),
      value: money(totalOut),
      icon: TrendingDown,
      iconTone: "bg-danger-soft text-danger",
      valueTone: "text-danger",
    },
    {
      label: t("netAmount"),
      value: money(net),
      icon: Wallet,
      iconTone: "bg-primary-soft text-primary-hover",
      valueTone: net < 0 ? "text-danger" : "text-foreground",
    },
    {
      label: t("totalTransactions"),
      value: t("transactionCount", { count: transactions.length }),
      icon: ReceiptText,
      iconTone: "bg-muted text-muted-foreground",
      valueTone: "text-foreground",
    },
  ];

  const statusTone = (key: string) =>
    key === "PAID"
      ? "bg-success-soft text-success-hover"
      : key === "REJECTED"
        ? "bg-danger-soft text-danger"
        : "bg-primary-soft text-foreground";

  const statusLabel = (key: string) => (tWd.has(key) ? tWd(key) : key);

  return (
    <div className="space-y-6">
      {/* হেডার */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold leading-tight sm:text-2xl">{t("recentTransactions")}</h1>
        <div className="min-w-0 max-w-full">
          <DateRangePicker
            from={fromValue}
            to={toValue}
            basePath="/seller/transactions"
            minDate={minDay}
            maxDate={maxDay}
          />
        </div>
      </div>

      {/* সারসংক্ষেপ */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    item.iconTone
                  )}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
                  <p
                    className={cn(
                      "mt-1 whitespace-nowrap text-xl font-bold leading-tight tracking-tight tabular-nums sm:text-2xl",
                      item.valueTone
                    )}
                  >
                    {item.value}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* লেনদেনের তালিকা */}
      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
          <h2 className="text-sm font-semibold sm:text-base">{t("allTransactions")}</h2>
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
            {transactions.length}
          </span>
        </div>
        {transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-5 py-12 text-center text-sm text-muted-foreground">
            <ReceiptText className="size-10 opacity-40" />
            {fromValue ? t("noTransactionsRange") : t("noTransactions")}
          </div>
        ) : (
          <>
            {/* ফোনে কার্ড আকারে */}
            <ul className="divide-y md:hidden">
              {transactions.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-full",
                        item.credit
                          ? "bg-success-soft text-success-hover"
                          : "bg-primary-soft text-primary-hover"
                      )}
                    >
                      {item.credit ? (
                        <ArrowDownLeft className="size-4" />
                      ) : (
                        <ArrowUpRight className="size-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="wrap-anywhere text-sm font-medium">{item.title}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {item.meta} · {formatDate(item.date, dateLocale)}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={cn(
                        "whitespace-nowrap text-sm font-semibold tabular-nums",
                        item.credit ? "text-success" : "text-danger"
                      )}
                    >
                      {item.credit ? "+" : "−"}
                      {money(item.amount)}
                    </p>
                    <span
                      className={cn(
                        "mt-1 inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium",
                        statusTone(item.statusKey)
                      )}
                    >
                      {statusLabel(item.statusKey)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            {/* ট্যাব/ডেস্কটপে টেবিল */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                    <th className="px-5 py-2.5 font-medium">{t("colDate")}</th>
                    <th className="px-3 py-2.5 font-medium">{t("colDetail")}</th>
                    <th className="px-3 py-2.5 text-right font-medium">{t("colAmount")}</th>
                    <th className="px-5 py-2.5 text-right font-medium">{t("colStatus")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {transactions.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-muted/30">
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted-foreground">
                        {formatDate(item.date, dateLocale)}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              "flex size-9 shrink-0 items-center justify-center rounded-full",
                              item.credit
                                ? "bg-success-soft text-success-hover"
                                : "bg-primary-soft text-primary-hover"
                            )}
                          >
                            {item.credit ? (
                              <ArrowDownLeft className="size-4" />
                            ) : (
                              <ArrowUpRight className="size-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="wrap-anywhere font-medium">{item.title}</p>
                            <p className="text-[11px] text-muted-foreground">{item.meta}</p>
                          </div>
                        </div>
                      </td>
                      <td
                        className={cn(
                          "whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums",
                          item.credit ? "text-success" : "text-danger"
                        )}
                      >
                        {item.credit ? "+" : "−"}
                        {money(item.amount)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span
                          className={cn(
                            "inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium",
                            statusTone(item.statusKey)
                          )}
                        >
                          {statusLabel(item.statusKey)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
