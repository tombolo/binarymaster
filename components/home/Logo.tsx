type LogoProps = {
  size?: number;
  className?: string;
};

export function LogoMark({ size = 44, className = "logo-mark" }: LogoProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 44 44" fill="none">
      <polygon points="22,2 42,12 42,32 22,42 2,32 2,12" stroke="#f5c542" strokeWidth="1.5" fill="rgba(245,197,66,0.06)" />
      <polygon points="22,8 36,15.5 36,28.5 22,36 8,28.5 8,15.5" stroke="#f5c542" strokeWidth="1" fill="rgba(245,197,66,0.04)" opacity=".6" />
      <text x="22" y="28" textAnchor="middle" fontSize="16" fontWeight="700" fontFamily="ui-sans-serif,system-ui,sans-serif" fill="#f5c542">
        P
      </text>
      <circle cx="22" cy="22" r="20" stroke="rgba(245,197,66,0.2)" strokeWidth=".5" />
    </svg>
  );
}

export function LogoText() {
  return (
    <span className="logo-text">
      <span className="logo-word-pass">Pass</span>
      <span className="logo-word-trades">Trades</span>
    </span>
  );
}

export function LogoWordmark({ className = "logo-wordmark" }: { className?: string }) {
  return (
    <span className={className}>
      <span className="logo-word-pass">Pass</span>
      <span className="logo-word-trades">Trades</span>
    </span>
  );
}
