import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowsRotate,
  faBagShopping,
  faCalendarDays,
  faChartColumn,
  faWallet,
} from "@fortawesome/free-solid-svg-icons";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatBDT, formatDate } from "@/lib/format";
import { WithdrawalForm } from "@/components/seller/withdrawal-form";
import { readVerifiedHistory } from "@/lib/payment-otp";
import { cn } from "cn";

export const dynamic = "force-dynamic";

export const metadata = { title: "আয় ও ওয়ালেট" };

// ৳ চিহ্নটির রেখা পরের অঙ্কের গায়ে লেগে যায় — সরু স্পেস দিলে সংখ্যাটা পরিষ্কার দেখায়
const money = (value: number) => formatBDT(value).replace("৳", "৳\u2009");

const DAY_MS = 86_400_000;

type Period = "7d" | "30d" | "90d" | "1y";

const PERIODS: { key: Period; label: string; short: string }[] = [
  { key: "7d", label: "শেষ ৭ দিন", short: "7D" },
  { key: "30d", label: "শেষ ৩০ দিন", short: "30D" },
  { key: "90d", label: "শেষ ৩ মাস", short: "3M" },
  { key: "1y", label: "শেষ ১ বছর", short: "1Y" },
];

const WD_STATUS_LABELS: Record<string, string> = {
  PENDING: "অনুমোদন অপেক্ষায়",
  APPROVED: "অনুমোদিত",
  PAID: "পরিশোধিত",
  REJECTED: "বাতিল",
};

const METHOD_LABELS: Record<string, string> = {
  BKASH: "বিকাশ",
  NAGAD: "নগদ",
  ROCKET: "রকেট",
  UPAY: "উপায়",
  BANK: "ব্যাংক",
};

const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" });
const monthFmt = new Intl.DateTimeFormat("en-GB", { month: "short" });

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

/** নির্বাচিত সময়কে সমান ভাগে ভাগ করে প্রতিটি ভাগের কমিশন যোগ করা হয় */
function buildPoints(rows: Row[], period: Period, now: Date) {
  const count = period === "7d" ? 7 : period === "30d" ? 30 : period === "90d" ? 13 : 12;
  const monthly = period === "1y";
  const stepDays = period === "90d" ? 7 : 1;

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const buckets = Array.from({ length: count }, (_, index) => {
    if (monthly) {
      const start = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1);
      const end = new Date(now.getFullYear(), now.getMonth() - (count - 2 - index), 1);
      return { start: start.getTime(), end: end.getTime(), label: monthFmt.format(start) };
    }
    const start = new Date(today.getTime() - (count - 1 - index) * stepDays * DAY_MS);
    return {
      start: start.getTime(),
      end: start.getTime() + stepDays * DAY_MS,
      label: dayFmt.format(start),
    };
  });

  const values = buckets.map(() => 0);
  for (const row of rows) {
    const time = row.createdAt.getTime();
    const index = buckets.findIndex((bucket) => time >= bucket.start && time < bucket.end);
    if (index >= 0) values[index] += row.amount;
  }

  const points: Point[] = buckets.map((bucket, index) => ({
    label: bucket.label,
    value: values[index],
  }));
  return { points, start: new Date(buckets[0].start) };
}

function changePercent(current: number, previous: number) {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

function TrendPill({ value }: { value: number }) {
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-semibold",
        up ? "bg-emerald-100/80 text-emerald-700" : "bg-rose-100/80 text-rose-600"
      )}
    >
      <Icon className="size-3" />
      {Math.abs(value).toFixed(0)}%
    </span>
  );
}

function IncomeChart({ points }: { points: Point[] }) {
  const W = 760;
  const H = 280;
  const pad = { top: 30, right: 20, bottom: 34, left: 58 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const max = niceMax(Math.max(0, ...points.map((point) => point.value)));
  const baseline = pad.top + plotH;

  const xAt = (index: number) =>
    pad.left + (points.length <= 1 ? plotW / 2 : (index * plotW) / (points.length - 1));
  const yAt = (value: number) => pad.top + (1 - value / max) * plotH;

  const line = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${xAt(index).toFixed(2)} ${yAt(point.value).toFixed(2)}`)
    .join(" ");
  const area = `${line} L ${xAt(points.length - 1).toFixed(2)} ${baseline} L ${xAt(0).toFixed(2)} ${baseline} Z`;

  const labelStep = Math.ceil(points.length / 7);
  const lastIndex = points.length - 1;
  const lastText = compactMoney(points[lastIndex].value);
  const pillWidth = lastText.length * 8 + 18;
  const pillX = Math.min(xAt(lastIndex) - pillWidth / 2, W - pad.right - pillWidth);
  const pillY = Math.max(yAt(points[lastIndex].value) - 34, 4);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-64 w-full" role="img" aria-label="আয়ের গ্রাফ">
      <title>আয়ের গ্রাফ</title>
      <defs>
        <linearGradient id="income-area-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5a623" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#f5a623" stopOpacity="0.02" />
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
              strokeDasharray="3 6"
              strokeWidth="1"
            />
            <text
              x={pad.left - 10}
              y={y + 3}
              textAnchor="end"
              className="fill-muted-foreground text-[10px]"
            >
              {compactMoney(max * (1 - ratio))}
            </text>
          </g>
        );
      })}

      <path d={area} fill="url(#income-area-fill)" />
      <path
        d={line}
        fill="none"
        stroke="#f5a623"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {points.map((point, index) => (
        <g key={`${point.label}-${index}`}>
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
            r="2.6"
            fill="#f5a623"
            stroke="#ffffff"
            strokeWidth="1.2"
          >
            <title>{`${point.label}: ${formatBDT(point.value)}`}</title>
          </circle>
        </g>
      ))}

      {points[lastIndex].value > 0 && (
        <g>
          <rect x={pillX} y={pillY} width={pillWidth} height="24" rx="12" fill="#f5a623" />
          <text
            x={pillX + pillWidth / 2}
            y={pillY + 16}
            textAnchor="middle"
            className="fill-[#1a2b4a] text-[11px] font-bold"
          >
            {lastText}
          </text>
        </g>
      )}
    </svg>
  );
}

type Transaction = {
  id: string;
  date: Date;
  title: string;
  meta: string;
  amount: number;
  credit: boolean;
  status: string;
};

export default async function SellerEarningsPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; all?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({ where: { userId: session.user.id } });
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  const sp = await searchParams;
  const period: Period = PERIODS.some((item) => item.key === sp.period) ? (sp.period as Period) : "30d";
  const showAll = sp.all === "1";
  const now = new Date();
  // ১ বছরের হিসাব আর তার আগের বছরের তুলনা — তাই ২ বছরের পুরোনো কমিশন লাগে না
  const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate());

  const [commissions, withdrawalList, recentCommissions, savedNumbers] = await Promise.all([
    prisma.commission.findMany({
      where: { sellerId: profile.id, createdAt: { gte: twoYearsAgo } },
      select: { amount: true, createdAt: true },
    }),
    prisma.withdrawal.findMany({
      where: { sellerId: profile.id },
      orderBy: { requestedAt: "desc" },
    }),
    prisma.commission.findMany({
      where: { sellerId: profile.id },
      include: { orderItem: true },
      orderBy: { createdAt: "desc" },
      take: 50,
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

  const { points, start } = buildPoints(rows, period, now);
  const rangeLength = now.getTime() - start.getTime();
  const previousStart = new Date(start.getTime() - rangeLength);

  const currentRows = rows.filter((row) => row.createdAt >= start);
  const previousRows = rows.filter(
    (row) => row.createdAt >= previousStart && row.createdAt < start
  );

  const periodIncome = currentRows.reduce((sum, row) => sum + row.amount, 0);
  const previousIncome = previousRows.reduce((sum, row) => sum + row.amount, 0);
  // টেবিলে কমিশন ও উত্তোলন দুটোই দেখানো হয় — গুনতেও দুটোই ধরা হয়
  const rangeWithdrawals = withdrawalList.filter((item) => item.requestedAt >= start);
  const previousWithdrawals = withdrawalList.filter(
    (item) => item.requestedAt >= previousStart && item.requestedAt < start
  );
  const incomeTrend = changePercent(periodIncome, previousIncome);
  const transactionCount = currentRows.length + rangeWithdrawals.length;
  const countTrend = changePercent(
    transactionCount,
    previousRows.length + previousWithdrawals.length
  );

  const balance = Number(profile.balance);
  const pendingWithdrawals = withdrawalList.filter(
    (item) => item.status === "PENDING" || item.status === "APPROVED"
  );
  const pendingWithdrawalTotal = pendingWithdrawals.reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );

  const stats = [
    {
      label: "মোট আয়",
      value: money(periodIncome),
      note: "নির্বাচিত সময়ের কমিশন",
      icon: faBagShopping,
      tone: "border bg-card",
      iconTone: "bg-primary/10 text-primary",
      trend: periodIncome > 0 ? incomeTrend : null,
    },
    {
      label: "ওয়ালেট ব্যালেন্স",
      value: money(balance),
      note: "উত্তোলনযোগ্য টাকা",
      icon: faWallet,
      tone: "border bg-card",
      iconTone: "bg-primary/10 text-primary",
      trend: null,
    },
    {
      label: "উত্তোলন অনুরোধ",
      value: money(pendingWithdrawalTotal),
      note: `পেন্ডিং (${pendingWithdrawals.length}টি)`,
      icon: faArrowsRotate,
      tone: "border bg-card",
      iconTone: "bg-primary/10 text-primary",
      trend: null,
    },
    {
      label: "মোট লেনদেন",
      value: `${transactionCount}টি`,
      note: "নির্বাচিত সময়ে",
      icon: faChartColumn,
      tone: "border bg-card",
      iconTone: "bg-primary/10 text-primary",
      trend: transactionCount > 0 ? countTrend : null,
    },
  ];

  const transactions: Transaction[] = [
    ...recentCommissions.map((item) => ({
      id: `c-${item.id}`,
      date: item.createdAt,
      title: item.orderItem.title,
      meta: `অর্ডার #${item.orderId.slice(-6).toUpperCase()}`,
      amount: Number(item.amount),
      credit: true,
      status: item.status === "PAID" ? "পরিশোধিত" : "পেন্ডিং",
    })),
    ...withdrawalList.map((item) => ({
      id: `w-${item.id}`,
      date: item.requestedAt,
      title: `উত্তোলন (${METHOD_LABELS[item.method] ?? item.method})`,
      meta: `রিকোয়েস্ট #${item.id.slice(-6).toUpperCase()}`,
      amount: Number(item.amount),
      credit: false,
      status: WD_STATUS_LABELS[item.status] ?? item.status,
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  const visibleTransactions = showAll ? transactions : transactions.slice(0, 8);
  const periodLabel = PERIODS.find((item) => item.key === period)?.label ?? "";
  const listHref = period === "30d" ? "/seller/earnings" : `/seller/earnings?period=${period}`;

  return (
    <div className="space-y-6">
      {/* হেডার */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#fbbf24] to-[#f59e0b] text-white shadow-sm">
            <FontAwesomeIcon icon={faWallet} className="size-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold leading-tight">Income &amp; Wallet</h1>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border bg-card px-3 py-2 text-sm font-medium">
          <FontAwesomeIcon icon={faCalendarDays} className="size-4 text-muted-foreground" />
          {periodLabel}
        </div>
      </div>

      {/* স্ট্যাট টাইল */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className={cn("rounded-2xl p-4", stat.tone)}>
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-xl shadow-sm",
                  stat.iconTone
                )}
              >
                <FontAwesomeIcon icon={stat.icon} className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-600">{stat.label}</p>
                <p className="mt-1 whitespace-nowrap text-2xl font-bold leading-none tracking-tight tabular-nums">
                  {stat.value}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {stat.trend !== null && <TrendPill value={stat.trend} />}
                  <span className="text-[11px] text-slate-500">{stat.note}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* আয়ের গ্রাফ */}
          <section className="rounded-2xl border bg-card p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FontAwesomeIcon icon={faChartColumn} className="size-4 text-[#f5a623]" />
                <h2 className="whitespace-nowrap font-semibold">আয়ের গ্রাফ</h2>
              </div>
              <div className="flex items-center gap-1 rounded-full bg-muted p-1">
                {PERIODS.map((item) => (
                  <Link
                    key={item.key}
                    href={item.key === "30d" ? "/seller/earnings" : `/seller/earnings?period=${item.key}`}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition",
                      item.key === period
                        ? "bg-[#f5a623] text-[#1a2b4a] shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {item.short}
                  </Link>
                ))}
              </div>
            </div>
            {periodIncome > 0 ? (
              <IncomeChart points={points} />
            ) : (
              <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-xl bg-muted/40 text-sm text-muted-foreground">
                <FontAwesomeIcon icon={faChartColumn} className="size-10 opacity-40" />
                এই সময়ে কোনো আয় নেই
              </div>
            )}
          </section>

          {/* সাম্প্রতিক লেনদেন */}
          <section className="rounded-2xl border bg-card">
            <div className="flex items-center justify-between gap-3 p-5 pb-3">
              <div className="flex items-center gap-2">
                <FontAwesomeIcon icon={faArrowsRotate} className="size-4 text-muted-foreground" />
                <h2 className="whitespace-nowrap font-semibold">সাম্প্রতিক লেনদেন</h2>
              </div>
              {transactions.length > 8 && (
                <Link
                  href={showAll ? listHref : `${listHref}${listHref.includes("?") ? "&" : "?"}all=1`}
                  className="text-xs font-medium text-[#2563eb] hover:underline"
                >
                  {showAll ? "কম দেখুন" : "সবকিছু দেখুন"} →
                </Link>
              )}
            </div>
            {visibleTransactions.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-muted-foreground">এখনো কোনো লেনদেন হয়নি</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-y bg-muted/40 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                      <th className="px-5 py-2 font-medium">তারিখ</th>
                      <th className="px-3 py-2 font-medium">বিবরণ</th>
                      <th className="px-3 py-2 text-right font-medium">পরিমাণ</th>
                      <th className="px-5 py-2 text-right font-medium">স্ট্যাটাস</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {visibleTransactions.map((item) => (
                      <tr key={item.id}>
                        <td className="whitespace-nowrap px-5 py-3 text-xs text-muted-foreground">
                          {formatDate(item.date)}
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-medium">{item.title}</p>
                          <p className="text-[11px] text-muted-foreground">{item.meta}</p>
                        </td>
                        <td
                          className={cn(
                            "whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums",
                            item.credit ? "text-emerald-600" : "text-rose-600"
                          )}
                        >
                          {item.credit ? "+" : "−"}
                          {money(item.amount)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium",
                              item.status === "পরিশোধিত"
                                ? "bg-emerald-50 text-emerald-700"
                                : item.status === "বাতিল"
                                  ? "bg-rose-50 text-rose-600"
                                  : "bg-amber-50 text-amber-700"
                            )}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="relative rounded-2xl bg-[linear-gradient(150deg,#14213d_0%,#1a2b4a_60%,#22375e_100%)] text-white shadow-lg">
          {/* ওয়ালেট ব্যালেন্স কার্ড */}
          <section className="relative overflow-hidden rounded-t-2xl p-5">
            <div className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full bg-white/5" />
            <div className="pointer-events-none absolute -bottom-10 -left-6 size-28 rounded-full bg-[#fcb800]/10" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-white/10">
                    <FontAwesomeIcon icon={faWallet} className="size-4" />
                  </span>
                  <p className="text-sm font-medium">ওয়ালেট ব্যালেন্স</p>
                </div>
                <p className="text-3xl font-bold leading-none tracking-tight tabular-nums">
                  {money(balance)}
                </p>
                <p className="mt-1 text-[11px] text-white/60">উপলব্ধ ব্যালেন্স</p>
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

        </div>
      </div>
    </div>
  );
}
