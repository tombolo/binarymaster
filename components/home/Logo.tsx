import {
  BRAND_ACCENT,
  BRAND_INITIALS,
  BRAND_LOGO_URL,
  BRAND_NAME,
  BRAND_PRIMARY,
} from "@/lib/brand";

type LogoProps = {
  size?: number;
  className?: string;
};

export function LogoMark({ size = 40, className = "logo-mark" }: LogoProps) {
  if (BRAND_LOGO_URL) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- tenant logo URL from env
      <img
        className={className}
        src={BRAND_LOGO_URL}
        alt=""
        width={size}
        height={size}
        aria-hidden
        style={{ objectFit: "contain" }}
      />
    );
  }

  const gradId = `logoGrad-${size}`;
  const glowId = `logoGlow-${size}`;
  const initials = BRAND_INITIALS.slice(0, 2);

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
      <rect
        x="1.4"
        y="1.4"
        width="37.2"
        height="37.2"
        rx="10"
        stroke="white"
        strokeOpacity="0.28"
      />
      <text
        x="20"
        y="25.6"
        textAnchor="middle"
        fill="white"
        fontSize="13.5"
        fontWeight="800"
        fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
        letterSpacing="-0.04em"
      >
        {initials}
      </text>
      <title>{BRAND_NAME}</title>
      <defs>
        <linearGradient id={gradId} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38bdf8" />
          <stop offset="0.45" stopColor="#2563eb" />
          <stop offset="1" stopColor="#f4b84a" />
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
      {BRAND_ACCENT ? <span className="logo-text-accent">{BRAND_ACCENT}</span> : null}
    </span>
  );
}

export function LogoWordmark({ className = "logo-wordmark" }: { className?: string }) {
  return (
    <span className={className}>
      <span className="logo-text-primary">{BRAND_PRIMARY}</span>
      {BRAND_ACCENT ? <span className="logo-text-accent">{BRAND_ACCENT}</span> : null}
    </span>
  );
}
