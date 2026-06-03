"use client";

import type { ChartSettings, ChartTimeframe } from "@/lib/dashboard/chart-settings";
import { nextSeriesType } from "@/lib/dashboard/chart-settings";

type ChartToolbarProps = {
  settings: ChartSettings;
  disabled?: boolean;
  onTimeframeChange: (timeframe: ChartTimeframe) => void;
  onSettingsChange: (patch: Partial<ChartSettings>) => void;
  onDownload: () => void;
};

const TIMEFRAMES: { id: ChartTimeframe; label: string }[] = [
  { id: "tick", label: "1T" },
  { id: "1m", label: "1M" },
  { id: "5m", label: "5M" },
];

export function ChartToolbar({
  settings,
  disabled,
  onTimeframeChange,
  onSettingsChange,
  onDownload,
}: ChartToolbarProps) {
  return (
    <div className="dash-chart-toolbar">
      {TIMEFRAMES.map((tf) => (
        <button
          key={tf.id}
          type="button"
          className={`dash-tool-btn${settings.timeframe === tf.id ? " is-active" : ""}`}
          disabled={disabled}
          onClick={() => onTimeframeChange(tf.id)}
          title={`${tf.label} timeframe`}
        >
          {tf.label}
        </button>
      ))}

      <button
        type="button"
        className={`dash-tool-btn${settings.drawMode ? " is-active" : ""}`}
        disabled={disabled}
        aria-label="Draw horizontal lines"
        aria-pressed={settings.drawMode}
        title="Click chart to draw price lines"
        onClick={() => onSettingsChange({ drawMode: !settings.drawMode })}
      >
        ✎
      </button>

      <button
        type="button"
        className="dash-tool-btn"
        disabled={disabled}
        aria-label="Change chart type"
        title={`Chart type: ${settings.seriesType}`}
        onClick={() => {
          const next = nextSeriesType(settings.seriesType);
          if (next === "candle" && settings.timeframe === "tick") {
            onTimeframeChange("1m");
            onSettingsChange({ seriesType: "candle" });
            return;
          }
          onSettingsChange({ seriesType: next });
        }}
      >
        {settings.seriesType === "candle" ? "▥" : settings.seriesType === "line" ? "∕" : "▤"}
      </button>

      <button
        type="button"
        className={`dash-tool-btn${settings.crosshairEnabled ? " is-active" : ""}`}
        disabled={disabled}
        aria-label="Toggle crosshair"
        aria-pressed={settings.crosshairEnabled}
        title="Toggle crosshair"
        onClick={() => onSettingsChange({ crosshairEnabled: !settings.crosshairEnabled })}
      >
        ⊕
      </button>

      <button
        type="button"
        className="dash-tool-btn"
        disabled={disabled}
        aria-label="Download chart"
        title="Download chart PNG"
        onClick={onDownload}
      >
        ↓
      </button>
    </div>
  );
}
