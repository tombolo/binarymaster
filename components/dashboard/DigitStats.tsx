type DigitTone = "high" | "low" | "neutral";

export type DigitStat = {
  n: number;
  pct: number;
  tone: DigitTone;
  active?: boolean;
};

const ARC_COLORS: Record<DigitTone, string> = {
  high: "#22c55e",
  low: "#ef4444",
  neutral: "#64748b",
};

type DigitRingProps = {
  stat: DigitStat;
};

function DigitRing({ stat }: DigitRingProps) {
  const { n, pct, tone, active } = stat;
  const size = active ? 50 : 44;
  const stroke = 3;
  const r = (size - stroke) / 2 - 0.5;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  const arcLength = circumference * 0.38;

  return (
    <div className={`dash-digit${active ? " is-active" : ""}`}>
      <div className="dash-digit-ring" style={{ width: size, height: size }}>
        <svg
          className="dash-digit-svg"
          viewBox={`0 0 ${size} ${size}`}
          width={size}
          height={size}
          aria-hidden
        >
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="#f8fafc"
            stroke="#e2e8f0"
            strokeWidth={stroke}
          />
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={ARC_COLORS[tone]}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference - arcLength}`}
            transform={`rotate(90 ${cx} ${cy})`}
          />
        </svg>
        <span className="dash-digit-num">{n}</span>
        <span className="dash-digit-pct">{pct.toFixed(1)}%</span>
      </div>
      {active && <span className="dash-digit-marker" aria-hidden />}
    </div>
  );
}

type DigitStatsProps = {
  stats: DigitStat[];
};

export function DigitStats({ stats }: DigitStatsProps) {
  return (
    <div className="dash-digits" aria-label="Digit statistics">
      <div className="dash-digits-row">
        {stats.map((stat) => (
          <DigitRing key={stat.n} stat={stat} />
        ))}
      </div>
      <button type="button" className="dash-digits-info" aria-label="About digit statistics">
        i
      </button>
    </div>
  );
}
