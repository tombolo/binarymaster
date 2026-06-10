type LogoProps = {
  size?: number;
  className?: string;
};

export function LogoMark({ size = 40, className = "logo-mark" }: LogoProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden>
      <rect width="40" height="40" rx="10" fill="url(#logoGrad)" />
      <path
        d="M10 26 L16 18 L22 22 L30 12"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M26 12 H30 V16"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <defs>
        <linearGradient id="logoGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#14b8a6" />
          <stop offset="1" stopColor="#3b82f6" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function LogoText() {
  return (
    <span className="logo-text">
      Pass<span className="logo-text-accent">Trades</span>
    </span>
  );
}

export function LogoWordmark({ className = "logo-wordmark" }: { className?: string }) {
  return (
    <span className={className}>
      Pass<span className="logo-text-accent">Trades</span>
    </span>
  );
}
