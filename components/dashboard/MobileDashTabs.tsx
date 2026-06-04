"use client";

export type MobileDashView = "positions" | "chart" | "trade";

type MobileDashTabsProps = {
  active: MobileDashView;
  openCount?: number;
  onChange: (view: MobileDashView) => void;
};

const TABS: { id: MobileDashView; label: string; icon: string }[] = [
  { id: "positions", label: "Positions", icon: "☰" },
  { id: "chart", label: "Chart", icon: "📈" },
  { id: "trade", label: "Trade", icon: "⚡" },
];

export function MobileDashTabs({ active, openCount = 0, onChange }: MobileDashTabsProps) {
  return (
    <nav className="dash-mobile-bar" aria-label="Dashboard sections">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`dash-mobile-bar-item${active === tab.id ? " is-active" : ""}`}
          aria-current={active === tab.id ? "page" : undefined}
          onClick={() => onChange(tab.id)}
        >
          <span className="dash-mobile-bar-icon" aria-hidden>
            {tab.icon}
          </span>
          <span className="dash-mobile-bar-label">{tab.label}</span>
          {tab.id === "positions" && openCount > 0 && (
            <span className="dash-mobile-bar-badge">{Math.min(openCount, 9)}</span>
          )}
        </button>
      ))}
    </nav>
  );
}
