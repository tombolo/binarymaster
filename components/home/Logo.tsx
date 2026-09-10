import { BRAND_ACCENT, BRAND_PRIMARY } from "@/lib/brand";

type LogoProps = {
  size?: number;
  className?: string;
};

export function LogoMark({ size = 40, className = "logo-mark" }: LogoProps) {
  const gradId = `logoGrad-${size}`;
  const glowId = `logoGlow-${size}`;

  return (
    <svg className={className} width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden>
      <rect width="40" height="40" rx="11" fill={`url(#${gradId})`} />
      <rect
        width="40"
        height="40"
        rx="11"
        fill={`url(#${glowId})`}
        opacity="0.55"
      />
      <path
        d="M20 8 L28.5 13 V23 L20 28 L11.5 23 V13 Z"
        stroke="white"
        strokeWidth="1.5"
        strokeLinejoin="round"
        opacity="0.95"
      />
      <circle cx="20" cy="18" r="3.2" fill="white" />
      <path
        d="M20 14.8 V11.5 M24.8 16.2 L27.5 14.8 M24.8 19.8 L27.5 21.2 M20 24.2 V27.5 M15.2 19.8 L12.5 21.2 M15.2 16.2 L12.5 14.8"
        stroke="white"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.85"
      />
      <defs>
        <linearGradient id={gradId} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#a5b4fc" />
          <stop offset="0.45" stopColor="#6366f1" />
          <stop offset="1" stopColor="#e8c547" />
        </linearGradient>
        <radialGradient id={glowId} cx="0.3" cy="0.2" r="0.9">
          <stop stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

export function LogoText() {
  return (
    <span className="logo-text">
      <span className="logo-text-primary">{BRAND_PRIMARY}</span>
      <span className="logo-text-accent">{BRAND_ACCENT}</span>
    </span>
  );
}

export function LogoWordmark({ className = "logo-wordmark" }: { className?: string }) {
  return (
    <span className={className}>
      <span className="logo-text-primary">{BRAND_PRIMARY}</span>{" "}
      <span className="logo-text-accent">{BRAND_ACCENT}</span>
    </span>
  );
}
