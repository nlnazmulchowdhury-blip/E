// সেলার ড্যাশবোর্ডের চার্ট — অ্যাম্বার (বিক্রয়) ও স্কাই (অর্ডার) রঙ; ফ্ল্যাট এরিয়া, কোনো গ্র্যাডিয়েন্ট বা অ্যানিমেশন নেই

export type SalesChartPoint = {
  label: string;
  sales: number;
  orders: number;
};

const SALES_COLOR = "#f59e0b";
const ORDERS_COLOR = "#0ea5e9";

function niceMax(value: number) {
  if (value <= 0) return 10;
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

type Coord = { x: number; y: number };

// মসৃণ বক্ররেখার SVG পাথ (Catmull-Rom → cubic Bezier)
function smoothPath(coords: Coord[]) {
  if (coords.length === 0) return "";
  if (coords.length === 1) {
    return `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  }
  let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i - 1] ?? coords[i];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(
      2
    )}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

// কার্ডের কোণে ছোট ট্রেন্ড লাইন — রঙ প্রপ থেকে আসে
export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const w = 96;
  const h = 28;
  const data = values.length > 1 ? values : [0, ...values, 0];
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const step = w / Math.max(data.length - 1, 1);
  const coords: Coord[] = data.map((v, i) => ({
    x: i * step,
    y: h - 2 - ((v - min) / range) * (h - 5),
  }));
  const line = smoothPath(coords);
  const area = `${line} L ${w} ${h} L 0 ${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-7 w-24 shrink-0" aria-hidden="true">
      <path d={area} fill={color} opacity="0.1" />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type ChartDims = {
  width: number;
  height: number;
  pad: { top: number; right: number; bottom: number; left: number };
};

// একই চার্ট দুই সাইজে — ফোনে ছোট viewBox (লেবেল পড়ার মতো বড় থাকে), বড় স্ক্রিনে চওড়া
function ChartSvg({
  points,
  ariaLabel,
  dims,
  maxLabels,
  compact = false,
}: {
  points: SalesChartPoint[];
  ariaLabel: string;
  dims: ChartDims;
  maxLabels: number;
  compact?: boolean;
}) {
  const { width: WIDTH, height: HEIGHT, pad: PAD } = dims;
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const baseline = PAD.top + plotHeight;
  const n = points.length;

  const maxSales = niceMax(Math.max(...points.map((p) => p.sales), 0));
  const maxOrders = niceMax(Math.max(...points.map((p) => p.orders), 0));

  const xAt = (i: number) =>
    PAD.left + (n <= 1 ? plotWidth / 2 : (i / (n - 1)) * plotWidth);
  const ySales = (v: number) => PAD.top + (1 - v / maxSales) * plotHeight;
  const yOrders = (v: number) => PAD.top + (1 - v / maxOrders) * plotHeight;

  const salesCoords: Coord[] = points.map((p, i) => ({ x: xAt(i), y: ySales(p.sales) }));
  const orderCoords: Coord[] = points.map((p, i) => ({ x: xAt(i), y: yOrders(p.orders) }));

  const salesLine = smoothPath(salesCoords);
  const ordersLine = smoothPath(orderCoords);
  const salesArea =
    salesCoords.length > 0
      ? `${salesLine} L ${salesCoords[salesCoords.length - 1].x.toFixed(2)} ${baseline} L ${salesCoords[0].x.toFixed(2)} ${baseline} Z`
      : "";

  const labelStep = n > maxLabels ? Math.ceil(n / maxLabels) : 1;
  const lastIndex = n - 1;
  // শেষ দিনের লেবেল সবসময় থাকে; তার খুব কাছে পড়া ধাপের লেবেল বাদ দিই যেন ওভারল্যাপ না হয়
  const showLabel = (i: number) =>
    i === lastIndex || (i % labelStep === 0 && lastIndex - i >= labelStep);
  const textClass = compact
    ? "fill-muted-foreground text-[11px]"
    : "fill-muted-foreground text-[10px]";

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="block h-auto w-full"
      role="img"
      aria-label={ariaLabel}
    >
      <title>{ariaLabel}</title>

      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const y = PAD.top + plotHeight * ratio;
        return (
          <g key={ratio}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y}
              y2={y}
              className="stroke-border"
              strokeWidth="1"
            />
            <text
              x={PAD.left - (compact ? 6 : 10)}
              y={y + 3.5}
              textAnchor="end"
              className={textClass}
            >
              {compactMoney(maxSales * (1 - ratio))}
            </text>
            <text
              x={WIDTH - PAD.right + (compact ? 6 : 10)}
              y={y + 3.5}
              textAnchor="start"
              className={textClass}
            >
              {Math.round(maxOrders * (1 - ratio))}
            </text>
          </g>
        );
      })}

      {salesArea && <path d={salesArea} fill={SALES_COLOR} opacity="0.12" />}
      {salesLine && (
        <path
          d={salesLine}
          fill="none"
          stroke={SALES_COLOR}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {ordersLine && (
        <path
          d={ordersLine}
          fill="none"
          stroke={ORDERS_COLOR}
          strokeWidth="1.5"
          strokeDasharray="4 4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {points.map((p, i) =>
        showLabel(i) ? (
          <text
            key={`${p.label}-${i}`}
            x={xAt(i)}
            y={HEIGHT - (compact ? 7 : 10)}
            textAnchor={i === 0 ? "start" : i === lastIndex ? "end" : "middle"}
            className={textClass}
          >
            {p.label}
          </text>
        ) : null
      )}

      {/* শেষ দিনের পয়েন্ট হাইলাইট */}
      {salesCoords.length > 0 && (
        <circle
          cx={salesCoords[salesCoords.length - 1].x}
          cy={salesCoords[salesCoords.length - 1].y}
          r="4"
          fill={SALES_COLOR}
          className="stroke-card"
          strokeWidth="2"
        />
      )}
      {orderCoords.length > 0 && (
        <circle
          cx={orderCoords[orderCoords.length - 1].x}
          cy={orderCoords[orderCoords.length - 1].y}
          r="3"
          fill={ORDERS_COLOR}
          className="stroke-card"
          strokeWidth="2"
        />
      )}
    </svg>
  );
}

export function SalesAreaChart({
  points,
  salesLabel,
  ordersLabel,
  ariaLabel,
}: {
  points: SalesChartPoint[];
  salesLabel: string;
  ordersLabel: string;
  ariaLabel: string;
}) {
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ backgroundColor: SALES_COLOR }} />
          {salesLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ backgroundColor: ORDERS_COLOR }} />
          {ordersLabel}
        </span>
      </div>

      {/* ফোন: ছোট viewBox — লেবেল বড় থাকে, চার্ট পুরো জায়গা নেয় */}
      <div className="sm:hidden">
        <ChartSvg
          points={points}
          ariaLabel={ariaLabel}
          dims={{ width: 340, height: 220, pad: { top: 14, right: 26, bottom: 26, left: 40 } }}
          maxLabels={4}
          compact
        />
      </div>
      {/* ট্যাব/ডেস্কটপ: চওড়া viewBox */}
      <div className="hidden sm:block">
        <ChartSvg
          points={points}
          ariaLabel={ariaLabel}
          dims={{ width: 760, height: 300, pad: { top: 22, right: 44, bottom: 34, left: 56 } }}
          maxLabels={6}
        />
      </div>
    </div>
  );
}
