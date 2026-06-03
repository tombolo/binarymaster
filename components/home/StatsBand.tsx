import { BAND_STATS } from "./data";
import { Counter } from "./Counter";
import { StaggerItem, StaggerReveal } from "./ScrollReveal";

export function StatsBand() {
  return (
    <StaggerReveal as="div" id="stats" className="stats-band" stagger={100} variant="up">
      {BAND_STATS.map((s, i) => (
        <StaggerItem key={s.d} index={i} className="stat-block">
          <div className="stat-num">
            <Counter
              target={s.n}
              suffix={s.s}
              prefix={s.prefix}
              format={s.compact ? "compact" : "full"}
              duration={s.dur}
              delay={i * 140}
            />
          </div>
          <div className="stat-desc">{s.d}</div>
        </StaggerItem>
      ))}
    </StaggerReveal>
  );
}
