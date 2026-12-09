const MARKER_POINTS: { x: number; y: number }[] = [
  { x: 82, y: 150 },
  { x: 138, y: 149 },
  { x: 210, y: 104 },
  { x: 305, y: 68 },
];

// ডেলিভারি রুটের ডেকোরেটিভ ম্যাপ — হোমপেজের ট্র্যাকিং কার্ড ও
// "আমার অর্ডার" পেজের প্রতিটি কার্ড একই আর্ট ব্যবহার করে।
export function RouteMap({
  stage,
  muted = false,
  className = "absolute inset-0 size-full",
}: {
  stage: number;
  muted?: boolean;
  className?: string;
}) {
  const marker = MARKER_POINTS[stage] ?? MARKER_POINTS[0];
  const routeColor = muted ? "#c3cbd6" : "#f5a623";

  return (
    <svg
      viewBox="0 0 400 200"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <rect width="400" height="200" fill="#edf0e4" />
      <g fill="#e2e8d6">
        <rect x="-10" y="-10" width="130" height="66" rx="8" />
        <rect x="170" y="118" width="86" height="90" rx="8" />
        <rect x="300" y="118" width="110" height="90" rx="8" />
        <rect x="18" y="122" width="64" height="86" rx="8" />
      </g>
      <g stroke="#ffffff" strokeWidth="10" strokeLinecap="round" fill="none">
        <path d="M-10 108 H410" />
        <path d="M158 -10 V210" />
        <path d="M276 -10 V210" />
        <path d="M-10 60 H410" />
      </g>
      <g stroke="#f3efe6" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M-10 150 H410" />
        <path d="M214 -10 V94" />
        <path d="M336 40 V210" />
      </g>
      <g stroke="#d8dfc8" strokeWidth="1.5" fill="none">
        <path d="M0 176 H158" />
        <path d="M276 34 H410" />
      </g>

      {/* রুট */}
      <path
        d="M56 150 H120 L168 104 H232 L286 66 H322"
        fill="none"
        stroke={routeColor}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.92"
      />

      {/* পিকআপ পয়েন্ট */}
      <circle cx="56" cy="150" r="10" fill={routeColor} opacity="0.22" />
      <circle cx="56" cy="150" r="5" fill={routeColor} stroke="#ffffff" strokeWidth="2" />

      {/* ডেলিভারি পয়েন্ট */}
      <rect x="308" y="42" width="30" height="30" rx="10" fill="#1a2b4a" />
      <g fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round">
        <path d="M314 57h18" />
        <path d="M323 48v18" />
        <path d="M314 57l9-9 9 9" />
      </g>

      {/* কুরিয়ার মার্কার */}
      <g transform={`translate(${marker.x} ${marker.y})`}>
        <circle r="11" fill="#ffffff" />
        <circle r="7.5" fill={routeColor} />
        <circle r="2.4" fill="#ffffff" />
      </g>
    </svg>
  );
}
