"use client";

export function DashboardChart() {
  return (
    <svg className="dash-chart-svg" viewBox="0 0 800 320" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="dashChartFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>
      <path
        fill="url(#dashChartFill)"
        d="M0,220 L40,200 L80,210 L120,175 L160,190 L200,150 L240,165 L280,130 L320,145 L360,110 L400,125 L440,95 L480,115 L520,80 L560,100 L600,70 L640,90 L680,55 L720,75 L760,45 L800,60 L800,320 L0,320 Z"
      />
      <path
        fill="none"
        stroke="#f0f4fc"
        strokeWidth="2"
        strokeLinejoin="round"
        d="M0,220 L40,200 L80,210 L120,175 L160,190 L200,150 L240,165 L280,130 L320,145 L360,110 L400,125 L440,95 L480,115 L520,80 L560,100 L600,70 L640,90 L680,55 L720,75 L760,45 L800,60"
      />
      <line x1="0" y1="60" x2="800" y2="60" stroke="rgba(59,130,246,0.35)" strokeDasharray="4 4" />
    </svg>
  );
}
