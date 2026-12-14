import { getTranslations } from "next-intl/server";
import type { AnalyticsPoint } from "@/lib/seller-analytics";

const WIDTH = 640;
const HEIGHT = 230;
const PAD = { top: 18, right: 14, bottom: 30, left: 48 };

function niceMax(value: number) {
  if (value <= 0) return 100;
  const power = 10 ** Math.floor(Math.log10(value));
  const scaled = value / power;
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  return step * power;
}

function compactMoney(value: number) {
  if (value >= 1_000_000) return `৳${(value / 1_000_000).toFixed(1)}m`;
  if (value >= 1_000) return `৳${Math.round(value / 1_000)}k`;
  return `৳${Math.round(value)}`;
}

function labelEvery(points: AnalyticsPoint[]) {
  if (points.length > 20) return Math.ceil(points.length / 7);
  if (points.length > 12) return 2;
  return 1;
}

/** প্রতি পয়েন্টে বিক্রির পরিমাণ সরাসরি লেখা হয়, তাই প্রতিদিনের সংখ্যা স্পষ্ট বোঝা যায় */
export async function SalesLineChart({ points }: { points: AnalyticsPoint[] }) {
  const t = await getTranslations("SellerAnalytics");
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(...points.map((p) => p.sales), 0));
  const gap = points.length > 1 ? plotWidth / (points.length - 1) : 0;
  const step = labelEvery(points);
  const baseline = PAD.top + plotHeight;
  const showValues = points.length <= 12;

  const coords = points.map((point, index) => ({
    x: PAD.left + (points.length === 1 ? plotWidth / 2 : index * gap),
    y: PAD.top + (1 - point.sales / max) * plotHeight,
  }));

  const line = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
    .join(" ");
  const area =
    coords.length > 0
      ? `${line} L ${coords[coords.length - 1].x.toFixed(2)} ${baseline} L ${coords[0].x.toFixed(2)} ${baseline} Z`
      : "";

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-56 w-full"
      role="img"
      aria-label={t("salesChartLabel")}
    >
      <title>{t("salesChartLabel")}</title>
      <defs>
        <linearGradient id="analytics-sales-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-primary, #6366f1)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--color-primary, #6366f1)" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const y = PAD.top + plotHeight * ratio;
        const value = max * (1 - ratio);
        return (
          <g key={ratio}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y}
              y2={y}
              className="stroke-border"
              strokeDasharray="4 5"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={y + 3}
              textAnchor="end"
              className="fill-muted-foreground text-[10px]"
            >
              {compactMoney(value)}
            </text>
          </g>
        );
      })}

      {area && <path d={area} fill="url(#analytics-sales-fill)" />}
      {line && (
        <path
          d={line}
          fill="none"
          className="stroke-primary"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {coords.map((coord, index) => (
        <g key={points[index].label + index}>
          <circle cx={coord.x} cy={coord.y} r="3" className="fill-primary">
            <title>{`${points[index].label}: ${compactMoney(points[index].sales)} • ${t("orderCountShort", { count: points[index].orders })}`}</title>
          </circle>
          {showValues && points[index].sales > 0 && (
            <text
              x={coord.x}
              y={Math.max(coord.y - 8, PAD.top + 8)}
              textAnchor="middle"
              className="fill-foreground text-[10px] font-semibold"
            >
              {compactMoney(points[index].sales)}
            </text>
          )}
          {index % step === 0 && (
            <text
              x={coord.x}
              y={HEIGHT - 9}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px]"
            >
              {points[index].label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export async function OrdersBarChart({ points }: { points: AnalyticsPoint[] }) {
  const t = await getTranslations("SellerAnalytics");
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(...points.map((p) => p.orders), 0));
  const slot = plotWidth / Math.max(points.length, 1);
  const barWidth = Math.max(3, Math.min(22, slot * 0.55));
  const step = labelEvery(points);
  const baseline = PAD.top + plotHeight;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-56 w-full"
      role="img"
      aria-label={t("ordersGrowthChart")}
    >
      <title>{t("ordersGrowthChart")}</title>
      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const y = PAD.top + plotHeight * ratio;
        const value = Math.round(max * (1 - ratio));
        return (
          <g key={ratio}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y}
              y2={y}
              className="stroke-border"
              strokeDasharray="4 5"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={y + 3}
              textAnchor="end"
              className="fill-muted-foreground text-[10px]"
            >
              {value}
            </text>
          </g>
        );
      })}

      {points.map((point, index) => {
        const x = PAD.left + slot * index + (slot - barWidth) / 2;
        const height = (point.orders / max) * plotHeight;
        return (
          <g key={point.label + index}>
            <rect
              x={x}
              y={baseline - height}
              width={barWidth}
              height={Math.max(height, point.orders > 0 ? 2 : 0)}
              rx="3"
              className="fill-primary/80"
            />
            {point.orders > 0 && (
              <text
                x={x + barWidth / 2}
                y={baseline - height - 4}
                textAnchor="middle"
                className="fill-muted-foreground text-[10px]"
              >
                {point.orders}
              </text>
            )}
            {index % step === 0 && (
              <text
                x={PAD.left + slot * index + slot / 2}
                y={HEIGHT - 9}
                textAnchor="middle"
                className="fill-muted-foreground text-[10px]"
              >
                {point.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

const STATUS_SERIES = [
  { key: "pending", labelKey: "legendPending", color: "#f59e0b" },
  { key: "processing", labelKey: "legendProcessing", color: "#6366f1" },
  { key: "delivered", labelKey: "legendDelivered", color: "#10b981" },
] as const;

/** Pending / Processing / Delivered আলাদা করে পাশাপাশি বার */
export async function OrdersStatusChart({ points }: { points: AnalyticsPoint[] }) {
  const t = await getTranslations("SellerAnalytics");
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const max = niceMax(
    Math.max(
      ...points.map((p) => Math.max(p.pending, p.processing, p.delivered)),
      0
    )
  );
  const slot = plotWidth / Math.max(points.length, 1);
  const groupWidth = Math.min(slot * 0.72, 36);
  const barWidth = Math.max(2, groupWidth / STATUS_SERIES.length - 1);
  const step = labelEvery(points);
  const baseline = PAD.top + plotHeight;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-56 w-full"
      role="img"
      aria-label={t("ordersGrowthChart")}
    >
      <title>{t("ordersGrowthChart")}</title>
      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const y = PAD.top + plotHeight * ratio;
        const value = Math.round(max * (1 - ratio));
        return (
          <g key={ratio}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y}
              y2={y}
              className="stroke-border"
              strokeDasharray="4 5"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={y + 3}
              textAnchor="end"
              className="fill-muted-foreground text-[10px]"
            >
              {value}
            </text>
          </g>
        );
      })}

      {points.map((point, index) => {
        const groupStart = PAD.left + slot * index + (slot - groupWidth) / 2;
        return (
          <g key={point.label + index}>
            {STATUS_SERIES.map((serie, serieIndex) => {
              const value = point[serie.key];
              const height = (value / max) * plotHeight;
              return (
                <rect
                  key={serie.key}
                  x={groupStart + serieIndex * (barWidth + 1)}
                  y={baseline - height}
                  width={barWidth}
                  height={Math.max(height, value > 0 ? 2 : 0)}
                  rx="2"
                  fill={serie.color}
                  fillOpacity="0.85"
                >
                  <title>{`${point.label} • ${t(serie.labelKey)}: ${value}`}</title>
                </rect>
              );
            })}
            {index % step === 0 && (
              <text
                x={PAD.left + slot * index + slot / 2}
                y={HEIGHT - 9}
                textAnchor="middle"
                className="fill-muted-foreground text-[10px]"
              >
                {point.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export async function CancelledOrdersChart({ points }: { points: AnalyticsPoint[] }) {
  const t = await getTranslations("SellerAnalytics");
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(...points.map((p) => p.cancelled), 0));
  const slot = plotWidth / Math.max(points.length, 1);
  const barWidth = Math.max(3, Math.min(22, slot * 0.55));
  const step = labelEvery(points);
  const baseline = PAD.top + plotHeight;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-56 w-full"
      role="img"
      aria-label={t("cancellationChart")}
    >
      <title>{t("cancellationChart")}</title>
      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const y = PAD.top + plotHeight * ratio;
        const value = Math.round(max * (1 - ratio));
        return (
          <g key={ratio}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y}
              y2={y}
              className="stroke-border"
              strokeDasharray="4 5"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={y + 3}
              textAnchor="end"
              className="fill-muted-foreground text-[10px]"
            >
              {value}
            </text>
          </g>
        );
      })}

      {points.map((point, index) => {
        const x = PAD.left + slot * index + (slot - barWidth) / 2;
        const height = (point.cancelled / max) * plotHeight;
        return (
          <g key={point.label + index}>
            <rect
              x={x}
              y={baseline - height}
              width={barWidth}
              height={Math.max(height, point.cancelled > 0 ? 2 : 0)}
              rx="3"
              fill="#ef4444"
              fillOpacity="0.85"
            >
              <title>{`${point.label}: ${point.cancelled}`}</title>
            </rect>
            {point.cancelled > 0 && (
              <text
                x={x + barWidth / 2}
                y={baseline - height - 4}
                textAnchor="middle"
                className="fill-muted-foreground text-[10px]"
              >
                {point.cancelled}
              </text>
            )}
            {index % step === 0 && (
              <text
                x={PAD.left + slot * index + slot / 2}
                y={HEIGHT - 9}
                textAnchor="middle"
                className="fill-muted-foreground text-[10px]"
              >
                {point.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export async function OrderStatusLegend() {
  const t = await getTranslations("SellerAnalytics");
  return (
    <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
      {STATUS_SERIES.map((serie) => (
        <span key={serie.key} className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-sm"
            style={{ backgroundColor: serie.color, opacity: 0.85 }}
          />
          {t(serie.labelKey)}
        </span>
      ))}
    </div>
  );
}
