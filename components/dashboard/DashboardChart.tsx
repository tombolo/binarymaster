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

const BASE_PRICE = 9492.15;
const TICK_MS = 1000;
const HISTORY_POINTS = 240;

type DashboardChartProps = {
  onPriceUpdate?: (price: number, change: number, changePct: number) => void;
};

function randomWalkStep() {
  return (Math.random() - 0.48) * 1.8;
}

export function DashboardChart({ onPriceUpdate }: DashboardChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onPriceUpdateRef = useRef(onPriceUpdate);

  onPriceUpdateRef.current = onPriceUpdate;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart: IChartApi = createChart(container, {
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
        scaleMargins: { top: 0.12, bottom: 0.08 },
      },
      timeScale: {
        borderColor: "rgba(255, 255, 255, 0.07)",
        timeVisible: true,
        secondsVisible: true,
        rightOffset: 8,
        barSpacing: 6,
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

    const series: ISeriesApi<"Area"> = chart.addSeries(AreaSeries, {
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

    const startSec = Math.floor(Date.now() / 1000) - HISTORY_POINTS;
    let price = BASE_PRICE;
    const openPrice = BASE_PRICE;
    const history: { time: UTCTimestamp; value: number }[] = [];

    for (let i = 0; i < HISTORY_POINTS; i++) {
      price += randomWalkStep();
      history.push({ time: (startSec + i) as UTCTimestamp, value: price });
    }

    series.setData(history);
    chart.timeScale().scrollToRealTime();

    onPriceUpdateRef.current?.(price, price - openPrice, ((price - openPrice) / openPrice) * 100);

    let tick = startSec + HISTORY_POINTS;
    const interval = window.setInterval(() => {
      price += randomWalkStep();
      tick += 1;
      series.update({ time: tick as UTCTimestamp, value: price });
      chart.timeScale().scrollToRealTime();
      onPriceUpdateRef.current?.(price, price - openPrice, ((price - openPrice) / openPrice) * 100);
    }, TICK_MS);

    const resizeObserver = new ResizeObserver(() => {
      chart.timeScale().scrollToRealTime();
    });
    resizeObserver.observe(container);

    return () => {
      window.clearInterval(interval);
      resizeObserver.disconnect();
      chart.remove();
    };
  }, []);

  return <div ref={containerRef} className="dash-chart-live" aria-label="Live price chart" />;
}
