type MiniChartProps = {
  variant?: "default" | "compact";
  className?: string;
};

export function MiniChart({ variant = "default", className = "" }: MiniChartProps) {
  const h = variant === "compact" ? 72 : 100;
  const w = variant === "compact" ? 200 : 280;

  const candles = [
    { x: 12, top: 55, bot: 70, up: false },
    { x: 32, top: 48, bot: 62, up: true },
    { x: 52, top: 40, bot: 55, up: true },
    { x: 72, top: 35, bot: 48, up: true },
    { x: 92, top: 42, bot: 52, up: false },
    { x: 112, top: 28, bot: 42, up: true },
    { x: 132, top: 22, bot: 35, up: true },
    { x: 152, top: 30, bot: 40, up: false },
    { x: 172, top: 18, bot: 32, up: true },
    { x: 192, top: 24, bot: 34, up: false },
    { x: 212, top: 14, bot: 26, up: true },
    { x: 232, top: 20, bot: 28, up: true },
  ];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={`mini-chart ${className}`.trim()}
      aria-hidden
    >
      <defs>
        <linearGradient id="miniChartLine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#f5c542" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#00e5a0" />
        </linearGradient>
      </defs>
      {[0.33, 0.66].map((t, i) => (
        <line key={i} x1={0} y1={h * t} x2={w} y2={h * t} stroke="rgba(255,255,255,0.04)" />
      ))}
      <path
        d={`M 8 ${h - 20} Q 60 ${h - 45} 120 ${h - 55} T ${w - 8} ${h - 75}`}
        fill="none"
        stroke="url(#miniChartLine)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {candles.map((c, i) => (
        <g key={i}>
          <line
            x1={c.x + 6}
            y1={c.top - 4}
            x2={c.x + 6}
            y2={c.bot + 4}
            stroke={c.up ? "#00e5a0" : "#ff4d6d"}
            strokeWidth="1.5"
            opacity="0.7"
          />
          <rect
            x={c.x}
            y={c.top}
            width={12}
            height={Math.max(c.bot - c.top, 3)}
            fill={c.up ? "#00e5a0" : "#ff4d6d"}
            rx="1"
            opacity="0.9"
          />
        </g>
      ))}
      <circle cx={w - 24} cy={h - 72} r="4" fill="#00e5a0">
        <animate attributeName="opacity" values="1;0.4;1" dur="2s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}
