"use client";

import { useEffect, useRef, useState } from "react";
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

const MOBILE_MQ = "(max-width: 900px)";

export function ChartToolbar({
  settings,
  disabled,
  onTimeframeChange,
  onSettingsChange,
  onDownload,
}: ChartToolbarProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [tfOpen, setTfOpen] = useState(false);
  const tfRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ);
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!tfOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (tfRef.current?.contains(event.target as Node)) return;
      setTfOpen(false);
    };
    const timer = window.setTimeout(() => {
      document.addEventListener("mousedown", handleOutside);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [tfOpen]);

  const activeTf = TIMEFRAMES.find((tf) => tf.id === settings.timeframe) ?? TIMEFRAMES[0];

  const selectTimeframe = (id: ChartTimeframe) => {
    onTimeframeChange(id);
    setTfOpen(false);
  };

  return (
    <div className="dash-chart-toolbar">
      {isMobile ? (
        <div className="dash-tool-tf" ref={tfRef}>
          <button
            type="button"
            className={`dash-tool-btn dash-tool-tf-toggle${tfOpen ? " is-active" : ""}`}
            disabled={disabled}
            aria-expanded={tfOpen}
            aria-haspopup="menu"
            title="Timeframe"
            onClick={() => setTfOpen((open) => !open)}
          >
            {activeTf.label}
            <span className="dash-tool-tf-chevron" aria-hidden>
              ▾
            </span>
          </button>
          {tfOpen && (
            <div className="dash-tool-tf-menu" role="menu" aria-label="Chart timeframe">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={settings.timeframe === tf.id}
                  className={`dash-tool-btn dash-tool-tf-option${settings.timeframe === tf.id ? " is-active" : ""}`}
                  disabled={disabled}
                  onClick={() => selectTimeframe(tf.id)}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        TIMEFRAMES.map((tf) => (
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
        ))
      )}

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

      {!isMobile && (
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
      )}
    </div>
  );
}
