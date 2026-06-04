"use client";

export type MobileDashView = "trade" | "positions";

type MobileDashTabsProps = {
  active: MobileDashView;
  openCount?: number;
  onChange: (view: MobileDashView) => void;
};

const TABS: { id: MobileDashView; label: string }[] = [
  { id: "trade", label: "Trade" },
  { id: "positions", label: "Positions" },
];

function TradeIcon() {
  return (
    <svg className="dash-mobile-bar-svg" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 18V6l8 4 8-4v12l-8-4-8 4Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M12 10v8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function PositionsIcon() {
  return (
    <svg className="dash-mobile-bar-svg" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 7h14M5 12h14M5 17h10"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="18" cy="17" r="2.5" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export function MobileDashTabs({ active, openCount = 0, onChange }: MobileDashTabsProps) {
  return (
    <nav className="dash-mobile-bar" aria-label="Dashboard sections">
      <div className="dash-mobile-bar-inner">
        {TABS.map((tab) => {
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`dash-mobile-bar-item${isActive ? " is-active" : ""}`}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onChange(tab.id)}
            >
              <span className="dash-mobile-bar-icon-wrap">
                {tab.id === "trade" ? <TradeIcon /> : <PositionsIcon />}
                {tab.id === "positions" && openCount > 0 && (
                  <span className="dash-mobile-bar-badge" aria-label={`${openCount} open positions`}>
                    {openCount > 9 ? "9+" : openCount}
                  </span>
                )}
              </span>
              <span className="dash-mobile-bar-label">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
