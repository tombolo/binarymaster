"use client";

import {
  AreaSeries,
  ColorType,
  CrosshairMode,
  LastPriceAnimationMode,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef } from "react";
import type { ChartPoint } from "@/lib/deriv/types";

type DashboardChartProps = {
  points: ChartPoint[];
  loading?: boolean;
};

export function DashboardChart({ points, loading }: DashboardChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Area"> | null>(null);
  const pointsLengthRef = useRef(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#080d14" },
        textColor: "#6b7a99",
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      },
      grid: {
        vertLines: { color: "rgba(255, 255, 255, 0.03)" },
        horzLines: { color: "rgba(255, 255, 255, 0.03)" },
      },
      rightPriceScale: {
        borderColor: "rgba(255, 255, 255, 0.07)",
        scaleMargins: { top: 0.12, bottom: 0.12 },
      },
      timeScale: {
        borderColor: "rgba(255, 255, 255, 0.07)",
        timeVisible: true,
        secondsVisible: true,
        rightOffset: 8,
        barSpacing: 3,
        fixLeftEdge: false,
        fixRightEdge: false,
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "rgba(255, 255, 255, 0.2)", width: 1, style: 2 },
        horzLine: { color: "rgba(59, 130, 246, 0.5)", width: 1, style: 2 },
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: { mouseWheel: true, pinch: true },
    });

    const series = chart.addSeries(AreaSeries, {
      lineColor: "#f0f4fc",
      topColor: "rgba(255, 255, 255, 0.1)",
      bottomColor: "rgba(255, 255, 255, 0)",
      lineWidth: 2,
      crosshairMarkerRadius: 4,
      crosshairMarkerBorderColor: "#3b82f6",
      crosshairMarkerBackgroundColor: "#080d14",
      lastValueVisible: true,
      priceLineVisible: true,
      priceLineColor: "rgba(59, 130, 246, 0.45)",
      priceLineStyle: 2,
      lastPriceAnimation: LastPriceAnimationMode.Continuous,
    });

    chartRef.current = chart;
    seriesRef.current = series;
    pointsLengthRef.current = 0;

    const resizeObserver = new ResizeObserver(() => {
      chart.timeScale().scrollToRealTime();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      pointsLengthRef.current = 0;
    };
  }, []);

  useEffect(() => {
    const series = seriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart || points.length === 0) return;

    const formatted = points.map((point) => ({
      time: point.time as UTCTimestamp,
      value: point.value,
    }));

    if (points.length < pointsLengthRef.current) {
      series.setData(formatted);
    } else if (points.length === pointsLengthRef.current + 1) {
      series.update(formatted[formatted.length - 1]);
    } else {
      series.setData(formatted);
    }

    pointsLengthRef.current = points.length;
    chart.timeScale().scrollToRealTime();
  }, [points]);

  return (
    <div className="dash-chart-live-wrap">
      <div ref={containerRef} className="dash-chart-live" aria-label="Live price chart" />
      {loading && <div className="dash-chart-loading">Loading market data…</div>}
    </div>
  );
}
