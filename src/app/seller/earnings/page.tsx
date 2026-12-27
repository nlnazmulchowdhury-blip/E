import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowsRotate,
  faChartColumn,
  faWallet,
} from "@fortawesome/free-solid-svg-icons";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, dateLocaleFor } from "@/lib/format";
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
          <stop offset="0%" stopColor="#6B7280" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#6B7280" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="withdrawal-area-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F4B400" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#F4B400" stopOpacity="0.02" />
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
        stroke="#6B7280"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d={withdrawalLine}
        fill="none"
        stroke="#F4B400"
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
            fill="#6B7280"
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

  const [commissions, withdrawalList, savedNumbers] = await Promise.all([
    prisma.commission.findMany({
      where: { sellerId: profile.id, createdAt: { gte: rangeStart, lte: rangeEnd } },
      select: { amount: true, createdAt: true },
    }),
    prisma.withdrawal.findMany({
      where: { sellerId: profile.id },
      orderBy: { requestedAt: "desc" },
    }),
    readVerifiedHistory(profile.id),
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

  const stats = [
    {
      label: t("walletBalance"),
      value: money(balance),
      note: t("walletBalanceNote"),
      icon: faWallet,
      tone: "border bg-card",
      iconTone: "text-primary",
    },
    {
      label: t("withdrawRequests"),
      value: money(pendingWithdrawalTotal),
      note: t("pendingCount", { count: pendingWithdrawals.length }),
      icon: faArrowsRotate,
      tone: "border bg-card",
      iconTone: "text-primary",
    },
    {
      label: t("totalTransactions"),
      value: t("transactionCount", { count: transactionCount }),
      note: t("sinceAccount"),
      icon: faChartColumn,
      useBarChartFill: true,
      tone: "border bg-card",
      iconTone: "text-primary",
    },
  ];


  return (
    <div className="space-y-6">
      {/* হেডার */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold leading-tight">{t("title")}</h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/seller/transactions"
            className="inline-flex items-center gap-1 rounded-full border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            {t("recentTransactions")} →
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

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border bg-success-soft p-4">
          <p className="text-xs font-medium text-success-hover">Available Balance</p>
          <p className="mt-1 text-2xl font-bold text-success-hover">{money(balance)}</p>
          <p className="mt-1 text-[11px] text-success">এখন তুলতে পারবেন</p>
        </div>
        <div className="rounded-2xl border bg-primary p-4">
          <p className="text-xs font-medium text-warning-hover">Pending Balance</p>
          <p className="mt-1 text-2xl font-bold text-warning-hover">{money(pendingBalance)}</p>
          <p className="mt-1 text-[11px] text-warning-hover">Delivered, ৭ দিন হয়নি</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Total Earnings (এই মাসে)</p>
          <p className="mt-1 text-2xl font-bold">{money(monthlyEarnings)}</p>
        </div>
      </div>

      {/* স্ট্যাট টাইল */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className={cn("rounded-2xl p-4", stat.tone)}>
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-xl shadow-sm",
                  stat.iconTone
                )}
              >
                {stat.useBarChartFill ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    fill="currentColor"
                    viewBox="0 0 16 16"
                    className="size-5"
                    aria-hidden="true"
                  >
                    <path d="M1 11a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1zm5-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zm5-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1z" />
                  </svg>
                ) : (
                  <FontAwesomeIcon icon={stat.icon} className="size-5" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
                <p className="mt-1 whitespace-nowrap text-2xl font-bold leading-none tracking-tight tabular-nums">
                  {stat.value}
                </p>
                <p className="mt-2 text-[11px] text-muted-foreground">{stat.note}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* আয়ের গ্রাফ */}
          <section className="rounded-2xl border bg-card p-5">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{t("incomeChart")}</h2>
              </div>
            </div>
            <div className="mb-3 flex items-center justify-center gap-6 text-xs">
              <span className="inline-flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-[#6B7280]" />
                {t("totalIncome")}
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-[#F4B400]" />
                {t("withdrawRequests")}
              </span>
            </div>
            {periodIncome > 0 || withdrawalPoints.some((p) => p.value > 0) ? (
              <IncomeChart
                incomePoints={points}
                withdrawalPoints={withdrawalPoints}
                label={t("incomeChart")}
              />
            ) : (
              <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-xl bg-muted/40 text-sm text-muted-foreground">
                <FontAwesomeIcon icon={faChartColumn} className="size-10 opacity-40" />
                {t("noIncome")}
              </div>
            )}
          </section>
        </div>

        <div className="relative rounded-2xl bg-[linear-gradient(150deg,#14213d_0%,#1a2b4a_60%,#22375e_100%)] text-white shadow-lg">
          {/* ওয়ালেট ব্যালেন্স কার্ড */}
          <section className="relative overflow-hidden rounded-t-2xl p-5">
            <div className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full bg-white/5" />
            <div className="pointer-events-none absolute -bottom-10 -left-6 size-28 rounded-full bg-[#F4B400]/10" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-white/10">
                    <FontAwesomeIcon icon={faWallet} className="size-4" />
                  </span>
                  <p className="text-sm font-medium">{t("walletBalance")}</p>
                </div>
                <p className="text-3xl font-bold leading-none tracking-tight tabular-nums">
                  {money(balance)}
                </p>
                <p className="mt-1 text-[11px] text-white/60">{t("availableBalance")}</p>
              </div>
            </div>
          </section>

          {/* উত্তোলন কার্ড */}
          <section id="withdraw" className="border-t border-white/10 p-5 pt-4">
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

          <section className="border-t border-white/10 p-5 pt-4">
            <SettlementCalculator />
          </section>

        </div>
      </div>
    </div>
  );
}
