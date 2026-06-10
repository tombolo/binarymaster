import { STATS_GRID } from "./data";

export function StatsGrid() {
  return (
    <section className="stats-grid-section" id="stats">
      <div className="section-inner">
        <div className="stats-grid">
          {STATS_GRID.map((stat) => (
            <div key={stat.label} className="stat-item">
              <span className="stat-icon" aria-hidden>
                {stat.icon}
              </span>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
