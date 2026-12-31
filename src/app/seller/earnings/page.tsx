import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Clock3,
  ReceiptText,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, formatDate, dateLocaleFor } from "@/lib/format";
import { WithdrawalForm } from "@/components/seller/withdrawal-form";
import { SettlementCalculator } from "@/components/seller/settlement-calculator";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { readVerifiedHistory } from "@/lib/payment-otp";
import { cn } from "cn";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerEarnings");
  return { title: t("title") };
}

// ৳ চিহ্নটির রেখা পরের অঙ্কের গায়ে লেগে যায় — সরু স্পেস দিলে সংখ্যাটা পরিষ্কার দেখায়
const money = (value: number) => formatBDT(value).replace("৳", "৳\u2009");

const DAY_MS = 86_400_000;



function dateFormatters(locale: string) {
  return {
    day: new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short" }),
    date: new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", year: "numeric" }),
    month: new Intl.DateTimeFormat(locale, { month: "short" }),
  };
}

type Row = { amount: number; createdAt: Date };
type Point = { label: string; value: number };

function niceMax(value: number) {
  if (value <= 0) return 100;
  const power = 10 ** Math.floor(Math.log10(value));
  const scaled = value / power;
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  return step * power;
}

function compactMoney(value: number) {
  if (value >= 1_000_000) return `৳${Math.round(value / 1_000_000)}m`;
  if (value >= 1_000) return `৳${Math.round(value / 1_000)}k`;
  return `৳${Math.round(value)}`;
}

/** সময়সীমাকে কয়েকটি ভাগে ভাগ করে প্রতিটি ভাগের কমিশন যোগ করা হয় */
function buildRangePoints(rows: Row[], start: Date, end: Date, locale = "bn-BD"): Point[] {
  const { day: dayFmt, month: monthFmt } = dateFormatters(locale);
  const dayCount = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / DAY_MS));
  const buckets: { start: number; end: number; label: string }[] = [];

  if (dayCount <= 31) {
    const first = new Date(start);
    first.setHours(0, 0, 0, 0);
    const total = Math.max(1, Math.ceil((end.getTime() - first.getTime()) / DAY_MS));
    for (let index = 0; index < total; index += 1) {
      const from = new Date(first.getTime() + index * DAY_MS);
      buckets.push({
        start: from.getTime(),
        end: from.getTime() + DAY_MS,
        label: dayFmt.format(from),
      });
    }
  } else if (dayCount <= 120) {
    const first = new Date(start);
    first.setHours(0, 0, 0, 0);
    const total = Math.ceil(dayCount / 7);
    for (let index = 0; index < total; index += 1) {
      const from = new Date(first.getTime() + index * 7 * DAY_MS);
      buckets.push({
        start: from.getTime(),
        end: from.getTime() + 7 * DAY_MS,
        label: dayFmt.format(from),
      });
    }
  } else {
    let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
    while (cursor.getTime() <= end.getTime()) {
      const next = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      buckets.push({ start: cursor.getTime(), end: next.getTime(), label: monthFmt.format(cursor) });
      cursor = next;
    }
    if (buckets.length === 0) {
      buckets.push({
        start: start.getTime(),
        end: end.getTime() + DAY_MS,
        label: monthFmt.format(start),
      });
    }
  }

  const values = buckets.map(() => 0);
  for (const row of rows) {
    const time = row.createdAt.getTime();
    const index = buckets.findIndex((bucket) => time >= bucket.start && time < bucket.end);
    if (index >= 0) values[index] += row.amount;
  }

  return buckets.map((bucket, index) => ({ label: bucket.label, value: values[index] }));
}

function buildSmoothPath(
  points: Point[],
  xAt: (index: number) => number,
  yAt: (value: number) => number
) {
  const n = points.length;
  if (n === 0) return "";
  if (n === 1) return `M ${xAt(0).toFixed(2)} ${yAt(points[0].value).toFixed(2)}`;
  let d = `M ${xAt(0).toFixed(2)} ${yAt(points[0].value).toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const x0 = xAt(Math.max(0, i - 1));
    const y0 = yAt(points[Math.max(0, i - 1)].value);
    const x1 = xAt(i);
    const y1 = yAt(points[i].value);
    const x2 = xAt(i + 1);
    const y2 = yAt(points[i + 1].value);
    const x3 = xAt(Math.min(n - 1, i + 2));
    const y3 = yAt(points[Math.min(n - 1, i + 2)].value);
    const cp1x = x1 + (x2 - x0) / 6;
    const cp1y = y1 + (y2 - y0) / 6;
    const cp2x = x2 - (x3 - x1) / 6;
    const cp2y = y2 - (y3 - y1) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  }
  return d;
}

function IncomeChart({
  incomePoints,
  withdrawalPoints,
  label,
}: {
  incomePoints: Point[];
  withdrawalPoints: Point[];
  label: string;
}) {
  const W = 760;
  const H = 280;
  const pad = { top: 18, right: 20, bottom: 34, left: 46 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const points = incomePoints;
  const maxRaw = Math.max(
    0,
    ...incomePoints.map((p) => p.value),
    ...withdrawalPoints.map((p) => p.value)
  );
  const max = niceMax(maxRaw);
  const baseline = pad.top + plotH;

  const xAt = (index: number) =>
    pad.left + (points.length <= 1 ? plotW / 2 : (index * plotW) / (points.length - 1));
  const yAt = (value: number) => pad.top + (1 - value / max) * plotH;

  const incomeLine = buildSmoothPath(incomePoints, xAt, yAt);
  const incomeArea = `${incomeLine} L ${xAt(incomePoints.length - 1).toFixed(2)} ${baseline} L ${xAt(0).toFixed(2)} ${baseline} Z`;
  const withdrawalLine = buildSmoothPath(withdrawalPoints, xAt, yAt);

  const labelStep = Math.ceil(points.length / 7);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-64 w-full" role="img" aria-label={label}>
      <title>{label}</title>
      <defs>
        <linearGradient id="income-area-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F4B400" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#F4B400" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="withdrawal-area-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1F2937" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#1F2937" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const y = pad.top + plotH * ratio;
        return (
          <g key={ratio}>
            <line
              x1={pad.left}
              x2={W - pad.right}
              y1={y}
              y2={y}
              className="stroke-border"
              strokeDasharray="4 6"
              strokeWidth="1"
            />
            <text
              x={pad.left - 8}
              y={y + 3}
              textAnchor="end"
              className="fill-muted-foreground text-[10px]"
            >
              {compactMoney(max * (1 - ratio))}
            </text>
          </g>
        );
      })}

      <path d={incomeArea} fill="url(#income-area-fill)" />
      <path
        d={incomeLine}
        fill="none"
        stroke="#F4B400"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d={withdrawalLine}
        fill="none"
        stroke="#1F2937"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="6 4"
      />

      {incomePoints.map((point, index) => (
        <g key={`i-${point.label}-${index}`}>
          {index % labelStep === 0 && (
            <text
              x={xAt(index)}
              y={H - 10}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px]"
            >
              {point.label}
            </text>
          )}
          <circle
            cx={xAt(index)}
            cy={yAt(point.value)}
            r="3"
            fill="#F4B400"
            stroke="#ffffff"
            strokeWidth="1.2"
          >
            <title>{`${point.label}: ${formatBDT(point.value)}`}</title>
          </circle>
        </g>
      ))}
    </svg>
  );
}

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

export default async function SellerEarningsPage({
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

  // অ্যাকাউন্ট খোলার দিন থেকে আজ পর্যন্ত — এর বাইরের তারিখ বাছা যায় না
  const accountStart = new Date(profile.createdAt);
  accountStart.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // বাছা হয়েছে এমন তারিখ — একটি দিলে ওই দিন, দুটো দিলে ওই সময়সীমা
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

  const [commissions, withdrawalList, savedNumbers, recentCommissions] = await Promise.all([
    prisma.commission.findMany({
      where: { sellerId: profile.id, createdAt: { gte: rangeStart, lte: rangeEnd } },
      select: { amount: true, createdAt: true },
    }),
    prisma.withdrawal.findMany({
      where: { sellerId: profile.id },
      orderBy: { requestedAt: "desc" },
    }),
    readVerifiedHistory(profile.id),
    prisma.commission.findMany({
      where: { sellerId: profile.id },
      include: { orderItem: { select: { title: true } } },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  // চালু নম্বরটি সবার আগে, তারপর অন্য সেভ করা নম্বরগুলো
  const numbersFor = (own: string | null, list?: string[]) =>
    Array.from(new Set([own, ...(list ?? [])].filter((item): item is string => Boolean(item))));
  const withdrawNumbers = {
    BKASH: numbersFor(profile.bkashNumber, savedNumbers.BKASH),
    NAGAD: numbersFor(profile.nagadNumber, savedNumbers.NAGAD),
    ROCKET: numbersFor(profile.rocketNumber, savedNumbers.ROCKET),
    UPAY: numbersFor(profile.upayNumber, savedNumbers.UPAY),
  };

  const rows: Row[] = commissions.map((item) => ({
    amount: Number(item.amount),
    createdAt: item.createdAt,
  }));

  const points = buildRangePoints(rows, rangeStart, rangeEnd, dateLocale);
  const inRange = (date: Date) => date >= rangeStart && date <= rangeEnd;

  const periodIncome = rows.reduce((sum, row) => sum + row.amount, 0);
  // টেবিলে কমিশন ও উত্তোলন দুটোই দেখানো হয় — গুনতেও দুটোই ধরা হয়
  const rangeWithdrawals = withdrawalList.filter((item) => inRange(item.requestedAt));
  const withdrawalRows: Row[] = rangeWithdrawals.map((item) => ({
    amount: Number(item.amount),
    createdAt: item.requestedAt,
  }));
  const withdrawalPoints = buildRangePoints(withdrawalRows, rangeStart, rangeEnd, dateLocale);
  const transactionCount = rows.length + rangeWithdrawals.length;

  const balance = Number(profile.balance);
  const pendingWithdrawals = withdrawalList.filter(
    (item) => item.status === "PENDING" || item.status === "APPROVED"
  );

  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const [pendingShips, monthlyShips] = await Promise.all([
    prisma.shipment.findMany({
      where: { status: "DELIVERED", deliveredAt: { gte: sevenDaysAgo }, order: { sellerId: profile.id } },
      include: { order: { select: { id: true, subtotal: true } } },
    }),
    prisma.shipment.findMany({
      where: { status: "DELIVERED", deliveredAt: { gte: monthStart }, order: { sellerId: profile.id } },
      include: { order: { select: { id: true, subtotal: true } } },
    }),
  ]);
  const pendingOrderIds = pendingShips.map((s) => s.order.id);
  const monthlyOrderIds = monthlyShips.map((s) => s.order.id);
  const [pendingComm, monthlyComm] = await Promise.all([
    prisma.commission.aggregate({ _sum: { amount: true }, where: { orderId: { in: pendingOrderIds } } }),
    prisma.commission.aggregate({ _sum: { amount: true }, where: { orderId: { in: monthlyOrderIds } } }),
  ]);
  const pendingBalance =
    pendingShips.reduce((s, sh) => s + Number(sh.order.subtotal), 0) -
    Number(pendingComm._sum.amount ?? 0);
  const monthlyEarnings =
    monthlyShips.reduce((s, sh) => s + Number(sh.order.subtotal), 0) -
    Number(monthlyComm._sum.amount ?? 0);
  const pendingWithdrawalTotal = pendingWithdrawals.reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );

  const kpis = [
    {
      label: t("availableBalanceLabel"),
      value: money(balance),
      note: t("availableNote"),
      icon: Wallet,
      iconTone: "bg-success-soft text-success-hover",
      valueTone: "text-success-hover",
    },
    {
      label: t("pendingBalanceLabel"),
      value: money(pendingBalance),
      note: t("pendingBalanceNote"),
      icon: Clock3,
      iconTone: "bg-primary-soft text-primary-hover",
      valueTone: "text-foreground",
    },
    {
      label: t("monthlyEarningsLabel"),
      value: money(monthlyEarnings),
      note: t("monthlyEarningsNote"),
      icon: TrendingUp,
      iconTone: "bg-primary-soft text-primary-hover",
      valueTone: "text-foreground",
    },
    {
      label: t("totalTransactions"),
      value: t("transactionCount", { count: transactionCount }),
      note: t("sinceAccount"),
      icon: ReceiptText,
      iconTone: "bg-muted text-muted-foreground",
      valueTone: "text-foreground",
    },
  ];

  // সাম্প্রতিক লেনদেন — কমিশন ও উত্তোলন মিলিয়ে সর্বশেষ ৬টি
  const recentTx = [
    ...recentCommissions.map((item) => ({
      id: `c-${item.id}`,
      date: item.createdAt,
      title: item.orderItem.title,
      meta: t("orderMeta", { id: item.orderId.slice(-6).toUpperCase() }),
      amount: Number(item.amount),
      credit: true,
      statusKey: item.status === "PAID" ? "PAID" : "PENDING",
    })),
    ...withdrawalList.slice(0, 6).map((item) => ({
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
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 6);

  const statusTone = (key: string) =>
    key === "PAID"
      ? "bg-success-soft text-success-hover"
      : key === "REJECTED"
        ? "bg-danger-soft text-danger"
        : "bg-primary-soft text-foreground";

  return (
    <div className="space-y-6">
      {/* হেডার */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold leading-tight sm:text-2xl">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("headerSubtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/seller/transactions"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/60 hover:bg-primary-soft"
          >
            {t("recentTransactions")}
            <ArrowRight className="size-3.5" />
          </Link>
          <DateRangePicker
            from={fromValue}
            to={toValue}
            basePath="/seller/earnings"
            minDate={minDay}
            maxDate={maxDay}
          />
        </div>
      </div>

      {/* মূল তথ্য */}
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
                  <p className="mt-1 text-[11px] text-muted-foreground">{item.note}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* আয়ের গ্রাফ */}
          <section className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold sm:text-base">{t("incomeChart")}</h2>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-primary" />
                  {t("totalIncome")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-foreground" />
                  {t("withdrawRequests")}
                </span>
              </div>
            </div>
            {periodIncome > 0 || withdrawalPoints.some((p) => p.value > 0) ? (
              <IncomeChart
                incomePoints={points}
                withdrawalPoints={withdrawalPoints}
                label={t("incomeChart")}
              />
            ) : (
              <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-xl bg-muted/40 text-sm text-muted-foreground">
                <BarChart3 className="size-10 opacity-40" />
                {t("noIncome")}
              </div>
            )}
          </section>

          {/* সাম্প্রতিক লেনদেন */}
          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
              <h2 className="text-sm font-semibold sm:text-base">{t("recentTransactions")}</h2>
              <Link
                href="/seller/transactions"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-hover hover:underline"
              >
                {t("viewAll")}
                <ArrowRight className="size-3" />
              </Link>
            </div>
            {recentTx.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">{t("noTransactions")}</p>
            ) : (
              <ul className="divide-y">
                {recentTx.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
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
                        {tWd.has(item.statusKey) ? tWd(item.statusKey) : item.statusKey}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="h-fit rounded-2xl border bg-card shadow-sm lg:sticky lg:top-4">
          {/* ওয়ালেট ব্যালেন্স কার্ড */}
          <section className="relative overflow-hidden rounded-t-2xl bg-primary-soft p-5">
            <div className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full bg-primary/15" />
            <div className="pointer-events-none absolute -bottom-10 -left-6 size-28 rounded-full bg-primary/10" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <Wallet className="size-4" />
                  </span>
                  <p className="text-sm font-medium text-foreground">{t("walletBalance")}</p>
                </div>
                <p className="text-3xl font-bold leading-none tracking-tight text-foreground tabular-nums">
                  {money(balance)}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">{t("availableBalance")}</p>
                <p className="mt-2 text-xs font-medium text-foreground">
                  {t("pendingRequestsNote", {
                    amount: money(pendingWithdrawalTotal),
                    count: pendingWithdrawals.length,
                  })}
                </p>
              </div>
            </div>
          </section>

          {/* উত্তোলন কার্ড */}
          <section id="withdraw" className="border-t p-5 pt-4">
            <h2 className="mb-3 text-sm font-semibold text-foreground">{t("withdrawSectionTitle")}</h2>
            <WithdrawalForm
              balance={balance}
              numbers={withdrawNumbers}
              bkashNumber={profile.bkashNumber}
              nagadNumber={profile.nagadNumber}
              rocketNumber={profile.rocketNumber}
              upayNumber={profile.upayNumber}
              bankName={profile.bankName}
              bankAccountNo={profile.bankAccountNo}
            />
          </section>

          <section className="border-t p-5 pt-4">
            <SettlementCalculator />
          </section>
        </div>
      </div>
    </div>
  );
}
