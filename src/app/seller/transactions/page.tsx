import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, formatDate, dateLocaleFor } from "@/lib/format";
import { DateRangePicker } from "@/components/ui/date-range-picker";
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

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold leading-tight sm:text-2xl">
          {t("recentTransactions")}
        </h1>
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

      <section className="rounded-2xl border bg-card">
        {transactions.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground sm:px-5">
            {fromValue ? t("noTransactionsRange") : t("noTransactions")}
          </p>
        ) : (
          <>
            {/* ফোনে কার্ড আকারে */}
            <ul className="divide-y md:hidden">
              {transactions.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="wrap-anywhere text-sm font-medium">{item.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {item.meta} · {formatDate(item.date, dateLocale)}
                    </p>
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
                        "mt-1 inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium",
                        item.statusKey === "PAID"
                          ? "bg-success-soft text-success-hover"
                          : item.statusKey === "REJECTED"
                            ? "bg-danger-soft text-danger"
                            : "bg-primary text-warning-hover"
                      )}
                    >
                      {tWd.has(item.statusKey) ? tWd(item.statusKey) : item.statusKey}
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
                    <th className="px-5 py-2 font-medium">{t("colDate")}</th>
                    <th className="px-3 py-2 font-medium">{t("colDetail")}</th>
                    <th className="px-3 py-2 text-right font-medium">{t("colAmount")}</th>
                    <th className="px-5 py-2 text-right font-medium">{t("colStatus")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {transactions.map((item) => (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted-foreground">
                        {formatDate(item.date, dateLocale)}
                      </td>
                      <td className="px-3 py-3">
                        <p className="wrap-anywhere font-medium">{item.title}</p>
                        <p className="text-[11px] text-muted-foreground">{item.meta}</p>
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
                            item.statusKey === "PAID"
                              ? "bg-success-soft text-success-hover"
                              : item.statusKey === "REJECTED"
                                ? "bg-danger-soft text-danger"
                                : "bg-primary text-warning-hover"
                          )}
                        >
                          {tWd.has(item.statusKey) ? tWd(item.statusKey) : item.statusKey}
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
