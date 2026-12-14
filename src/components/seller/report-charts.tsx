"use client";

import { useTranslations } from "next-intl";

export const CHART_COLORS = {
  primary: "#7c3aed",
  violet: "#a855f7",
  amber: "#f59e0b",
  emerald: "#10b981",
  rose: "#f43f5e",
  sky: "#0ea5e9",
  teal: "#14b8a6",
  orange: "#fb923c",
  indigo: "#6366f1",
  slate: "#94a3b8",
};

export const CHART_PALETTE = [
  CHART_COLORS.primary,
  CHART_COLORS.emerald,
  CHART_COLORS.amber,
  CHART_COLORS.sky,
  CHART_COLORS.rose,
  CHART_COLORS.teal,
  CHART_COLORS.orange,
];

export function compactMoney(value: number) {
  if (Math.abs(value) >= 1_000_000) return `৳${(value / 1_000_000).toFixed(1)}m`;
  if (Math.abs(value) >= 1_000) return `৳${Math.round(value / 1_000)}k`;
  return `৳${Math.round(value)}`;
}

function niceMax(value: number) {
  if (value <= 0) return 100;
  const power = 10 ** Math.floor(Math.log10(value));
  const scaled = value / power;
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  return step * power;
}

const WIDTH = 720;
const HEIGHT = 250;
const PAD = { top: 20, right: 16, bottom: 32, left: 54 };

export type ChartSeries = { key: string; label: string; color: string };
export type ChartPoint = { label: string; values: number[] };

function axisRatioTicks() {
  return [0, 0.25, 0.5, 0.75, 1];
}

export function MultiLineChart({
  series,
  points,
  area = false,
  formatValue = compactMoney,
  ariaLabel,
}: {
  series: ChartSeries[];
  points: ChartPoint[];
  area?: boolean;
  formatValue?: (value: number) => string;
  ariaLabel: string;
}) {
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(0, ...points.flatMap((point) => point.values)));
  const gap = points.length > 1 ? plotWidth / (points.length - 1) : 0;
  const labelStep = points.length > 20 ? Math.ceil(points.length / 7) : points.length > 12 ? 2 : 1;
  const baseline = PAD.top + plotHeight;

  const xAt = (index: number) =>
    PAD.left + (points.length === 1 ? plotWidth / 2 : index * gap);
  const yAt = (value: number) => PAD.top + (1 - value / max) * plotHeight;

  return (
    <div>
      {series.length > 1 && (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {series.map((item) => (
            <span key={item.key} className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label}
            </span>
          ))}
        </div>
      )}
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-56 w-full"
        role="img"
        aria-label={ariaLabel}
      >
        <title>{ariaLabel}</title>
        {axisRatioTicks().map((ratio) => {
          const y = PAD.top + plotHeight * ratio;
          return (
            <g key={ratio}>
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={y}
                y2={y}
                className="stroke-border"
                strokeDasharray="4 6"
                strokeWidth="1"
              />
              <text
                x={PAD.left - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-muted-foreground text-[10px]"
              >
                {formatValue(max * (1 - ratio))}
              </text>
            </g>
          );
        })}

        {series.map((item, seriesIndex) => {
          const coords = points.map((point, index) => ({
            x: xAt(index),
            y: yAt(point.values[seriesIndex] ?? 0),
          }));
          const line = coords
            .map((coord, index) => `${index === 0 ? "M" : "L"} ${coord.x.toFixed(2)} ${coord.y.toFixed(2)}`)
            .join(" ");

          return (
            <g key={item.key}>
              {area && coords.length > 0 && (
                <path
                  d={`${line} L ${coords[coords.length - 1].x.toFixed(2)} ${baseline} L ${coords[0].x.toFixed(
                    2
                  )} ${baseline} Z`}
                  fill={item.color}
                  opacity="0.12"
                />
              )}
              <path
                d={line}
                fill="none"
                stroke={item.color}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {coords.map((coord, index) => (
                <circle
                  key={`${item.key}-${index}`}
                  cx={coord.x}
                  cy={coord.y}
                  r="2.6"
                  fill={item.color}
                />
              ))}
            </g>
          );
        })}

        {points.map((point, index) =>
          index % labelStep === 0 ? (
            <text
              key={point.label + index}
              x={xAt(index)}
              y={HEIGHT - 10}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px]"
            >
              {point.label}
            </text>
          ) : null
        )}
      </svg>
    </div>
  );
}

export function GroupedBarChart({
  series,
  points,
  formatValue = compactMoney,
  ariaLabel,
}: {
  series: ChartSeries[];
  points: ChartPoint[];
  formatValue?: (value: number) => string;
  ariaLabel: string;
}) {
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(0, ...points.flatMap((point) => point.values)));
  const slot = plotWidth / Math.max(points.length, 1);
  const groupGap = slot * 0.28;
  const barWidth = Math.max(3, (slot - groupGap) / Math.max(series.length, 1));
  const labelStep = points.length > 20 ? Math.ceil(points.length / 7) : points.length > 12 ? 2 : 1;
  const baseline = PAD.top + plotHeight;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {series.map((item) => (
          <span key={item.key} className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-56 w-full"
        role="img"
        aria-label={ariaLabel}
      >
        <title>{ariaLabel}</title>
        {axisRatioTicks().map((ratio) => {
          const y = PAD.top + plotHeight * ratio;
          return (
            <g key={ratio}>
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={y}
                y2={y}
                className="stroke-border"
                strokeDasharray="4 6"
                strokeWidth="1"
              />
              <text
                x={PAD.left - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-muted-foreground text-[10px]"
              >
                {formatValue(max * (1 - ratio))}
              </text>
            </g>
          );
        })}

        {points.map((point, pointIndex) =>
          point.values.map((value, seriesIndex) => {
            const height = (value / max) * plotHeight;
            const x =
              PAD.left + slot * pointIndex + groupGap / 2 + seriesIndex * barWidth;
            return (
              <rect
                key={`${point.label}-${seriesIndex}`}
                x={x}
                y={baseline - height}
                width={Math.max(barWidth - 2, 2)}
                height={Math.max(height, value > 0 ? 2 : 0)}
                rx="3"
                fill={series[seriesIndex]?.color ?? CHART_COLORS.primary}
                opacity="0.92"
              />
            );
          })
        )}

        {points.map((point, index) =>
          index % labelStep === 0 ? (
            <text
              key={point.label + index}
              x={PAD.left + slot * index + slot / 2}
              y={HEIGHT - 10}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px]"
            >
              {point.label}
            </text>
          ) : null
        )}
      </svg>
    </div>
  );
}

export function DonutChart({
  items,
  centerLabel,
  centerValue,
  ariaLabel,
}: {
  items: { label: string; value: number; color?: string }[];
  centerLabel: string;
  centerValue: string;
  ariaLabel: string;
}) {
  const tReports = useTranslations("SellerReports");
  const visible = items.filter((item) => item.value > 0);
  const total = visible.reduce((sum, item) => sum + item.value, 0);
  const radius = 70;
  const thickness = 26;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative shrink-0">
        <svg viewBox="0 0 200 200" className="size-44" role="img" aria-label={ariaLabel}>
          <title>{ariaLabel}</title>
          <circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            strokeWidth={thickness}
            className="stroke-muted"
          />
          {total > 0 &&
            visible.map((item, index) => {
              const length = (item.value / total) * circumference;
              const dash = `${Math.max(length - 2.5, 0)} ${circumference}`;
              const dashOffset = -offset;
              offset += length;
              return (
                <circle
                  key={item.label}
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke={item.color ?? CHART_PALETTE[index % CHART_PALETTE.length]}
                  strokeWidth={thickness}
                  strokeDasharray={dash}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 100 100)"
                  strokeLinecap="butt"
                />
              );
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          <span className="text-[10px] text-muted-foreground">{centerLabel}</span>
          <span className="text-lg font-bold leading-tight">{centerValue}</span>
        </div>
      </div>

      <ul className="w-full min-w-0 space-y-2 text-xs">
        {items.length === 0 && (
          <li className="text-muted-foreground">{tReports("noData")}</li>
        )}
        {items.map((item, index) => {
          const share = total > 0 ? (item.value / total) * 100 : 0;
          return (
            <li key={item.label} className="flex items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color ?? CHART_PALETTE[index % CHART_PALETTE.length] }}
              />
              <span className="min-w-0 flex-1 truncate text-muted-foreground" title={item.label}>
                {item.label}
              </span>
              <span className="shrink-0 font-medium">{share.toFixed(0)}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function HorizontalBars({
  items,
  color = CHART_COLORS.primary,
  formatValue = (value: number) => String(Math.round(value)),
}: {
  items: { label: string; value: number; meta?: string }[];
  color?: string;
  formatValue?: (value: number) => string;
}) {
  const tReports = useTranslations("SellerReports");
  const max = Math.max(1, ...items.map((item) => item.value));

  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">{tReports("noData")}</p>;
  }

  return (
    <ul className="space-y-3">
      {items.map((item, index) => (
        <li key={item.label + index} className="text-xs">
          <div className="mb-1 flex items-center justify-between gap-3">
            <span className="min-w-0 truncate font-medium" title={item.label}>
              {item.label}
            </span>
            <span className="shrink-0 text-muted-foreground">
              {formatValue(item.value)}
              {item.meta ? ` • ${item.meta}` : ""}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(3, (item.value / max) * 100)}%`,
                backgroundColor: color,
                opacity: 1 - index * 0.07,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
