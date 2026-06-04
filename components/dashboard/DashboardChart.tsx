"use client";

import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LastPriceAnimationMode,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type UTCTimestamp,
} from "lightweight-charts";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { ChartSettings } from "@/lib/dashboard/chart-settings";
import { getChartAppearance, type ChartThemeMode } from "@/lib/dashboard/chart-theme";
import type { ChartDisplayData } from "@/lib/deriv/types";

export type DashboardChartHandle = {
  downloadPng: () => void;
  downloadCsv: () => void;
};

type DashboardChartProps = {
  chartData: ChartDisplayData;
  settings: ChartSettings;
  symbol: string;
  theme?: ChartThemeMode;
  loading?: boolean;
};

function chartOptionsForWidth(width: number) {
  const compact = width < 480;
  const narrow = width < 900;
  const fontSize = compact ? 9 : narrow ? 10 : 12;

  return {
    layout: { fontSize },
    rightPriceScale: {
      scaleMargins: { top: 0.1, bottom: compact ? 0.2 : narrow ? 0.17 : 0.14 },
    },
    timeScale: {
      barSpacing: compact ? 3 : narrow ? 4 : 5,
      rightOffset: compact ? 4 : narrow ? 8 : 12,
      secondsVisible: !compact,
    },
  };
}

function downloadBlob(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const DashboardChart = forwardRef<DashboardChartHandle, DashboardChartProps>(
  function DashboardChart({ chartData, settings, symbol, theme = "dark", loading }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const seriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
    const seriesKindRef = useRef<"area" | "line" | "candle" | null>(null);
    const pointsLengthRef = useRef(0);
    const chartDataRef = useRef(chartData);
    const drawModeRef = useRef(settings.drawMode);

    chartDataRef.current = chartData;
    drawModeRef.current = settings.drawMode;

    useImperativeHandle(ref, () => ({
      downloadPng: () => {
        const canvas = containerRef.current?.querySelector("canvas");
        if (!canvas) return;
        const link = document.createElement("a");
        link.download = `${symbol}-chart.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
      },
      downloadCsv: () => {
        const data = chartDataRef.current;
        if (data.mode === "line") {
          const rows = ["time,price", ...data.points.map((p) => `${p.time},${p.value}`)];
          downloadBlob(`${symbol}-ticks.csv`, rows.join("\n"), "text/csv");
          return;
        }
        const rows = [
          "time,open,high,low,close",
          ...data.points.map((p) => `${p.time},${p.open},${p.high},${p.low},${p.close}`),
        ];
        downloadBlob(`${symbol}-candles.csv`, rows.join("\n"), "text/csv");
      },
    }));

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const initialWidth = container.clientWidth || window.innerWidth;
      const responsive = chartOptionsForWidth(initialWidth);

      const appearance = getChartAppearance(theme);

      const chart = createChart(container, {
        autoSize: true,
        layout: {
          background: { type: ColorType.Solid, color: "transparent" },
          textColor: appearance.layout.textColor,
          fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          fontSize: responsive.layout.fontSize,
          attributionLogo: false,
        } as Record<string, unknown>,
        grid: appearance.grid,
        rightPriceScale: {
          borderColor: appearance.rightPriceScale.borderColor,
          ...responsive.rightPriceScale,
        },
        timeScale: {
          borderColor: appearance.timeScale.borderColor,
          timeVisible: true,
          minBarSpacing: 2,
          fixLeftEdge: false,
          fixRightEdge: true,
          ...responsive.timeScale,
        },
        crosshair: {
          mode: CrosshairMode.Normal,
          vertLine: {
            color: appearance.crosshair.vertLine.color,
            width: 1,
            style: LineStyle.Dashed,
          },
          horzLine: {
            color: appearance.crosshair.horzLine.color,
            width: 1,
            style: LineStyle.Dashed,
          },
        },
        handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true },
        handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true },
      });

      chartRef.current = chart;

      const resizeObserver = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect.width ?? container.clientWidth;
        chart.applyOptions(chartOptionsForWidth(width));
        chart.timeScale().scrollToRealTime();
      });
      resizeObserver.observe(container);

      const clickHandler = (param: { point?: { x: number; y: number } }) => {
        if (!drawModeRef.current || !param.point || !seriesRef.current) return;
        const price = seriesRef.current.coordinateToPrice(param.point.y);
        if (price == null) return;
        seriesRef.current.createPriceLine({
          price,
          color: "#f59e0b",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "Line",
        });
      };

      chart.subscribeClick(clickHandler);

      return () => {
        chart.unsubscribeClick(clickHandler);
        resizeObserver.disconnect();
        chart.remove();
        chartRef.current = null;
        seriesRef.current = null;
        seriesKindRef.current = null;
        pointsLengthRef.current = 0;
      };
    }, []);

    useEffect(() => {
      const chart = chartRef.current;
      if (!chart) return;

      const appearance = getChartAppearance(theme);
      chart.applyOptions({
        layout: { textColor: appearance.layout.textColor },
        grid: appearance.grid,
        rightPriceScale: { borderColor: appearance.rightPriceScale.borderColor },
        timeScale: { borderColor: appearance.timeScale.borderColor },
        crosshair: {
          mode: settings.crosshairEnabled ? CrosshairMode.Normal : CrosshairMode.Hidden,
          vertLine: { color: appearance.crosshair.vertLine.color },
          horzLine: { color: appearance.crosshair.horzLine.color },
        },
      });

      const series = seriesRef.current;
      const kind = seriesKindRef.current;
      if (!series || !kind) return;

      const narrow = (containerRef.current?.clientWidth ?? 900) < 900;
      const { series: colors } = appearance;

      if (kind === "line") {
        series.applyOptions({
          color: colors.lineColor,
          crosshairMarkerBorderColor: colors.markerBorder,
          crosshairMarkerBackgroundColor: colors.markerBg,
        });
      } else if (kind === "area") {
        series.applyOptions({
          lineColor: colors.lineColor,
          topColor: colors.areaTopColor,
          bottomColor: colors.areaBottomColor,
          crosshairMarkerBorderColor: colors.markerBorder,
          crosshairMarkerBackgroundColor: colors.markerBg,
          priceLineColor: colors.priceLineColor,
        });
      }
    }, [settings.crosshairEnabled, theme]);

    useEffect(() => {
      const chart = chartRef.current;
      if (!chart) return;

      const useCandles = chartData.mode === "candle" && settings.seriesType === "candle";
      const kind: "area" | "line" | "candle" = useCandles
        ? "candle"
        : settings.seriesType === "line"
          ? "line"
          : "area";

      if (seriesKindRef.current !== kind) {
        if (seriesRef.current) {
          chart.removeSeries(seriesRef.current);
        }

        const colors = getChartAppearance(theme).series;

        if (kind === "candle") {
          seriesRef.current = chart.addSeries(CandlestickSeries, {
            upColor: "#22c55e",
            downColor: "#ef4444",
            borderUpColor: "#22c55e",
            borderDownColor: "#ef4444",
            wickUpColor: "#22c55e",
            wickDownColor: "#ef4444",
          });
        } else if (kind === "line") {
          const narrow = (containerRef.current?.clientWidth ?? 900) < 900;
          seriesRef.current = chart.addSeries(LineSeries, {
            color: colors.lineColor,
            lineWidth: narrow ? 1 : 2,
            crosshairMarkerRadius: narrow ? 3 : 5,
            crosshairMarkerBorderColor: colors.markerBorder,
            crosshairMarkerBackgroundColor: colors.markerBg,
            lastPriceAnimation: LastPriceAnimationMode.Continuous,
          });
        } else {
          const narrow = (containerRef.current?.clientWidth ?? 900) < 900;
          seriesRef.current = chart.addSeries(AreaSeries, {
            lineColor: colors.lineColor,
            topColor: colors.areaTopColor,
            bottomColor: colors.areaBottomColor,
            lineWidth: narrow ? 1 : 2,
            crosshairMarkerRadius: narrow ? 3 : 5,
            crosshairMarkerBorderColor: colors.markerBorder,
            crosshairMarkerBackgroundColor: colors.markerBg,
            lastValueVisible: true,
            priceLineVisible: true,
            priceLineColor: colors.priceLineColor,
            priceLineStyle: LineStyle.Dashed,
            lastPriceAnimation: LastPriceAnimationMode.Continuous,
          });
        }

        seriesKindRef.current = kind;
        pointsLengthRef.current = 0;
      }

      const series = seriesRef.current;
      if (!series) return;
      if (chartData.points.length === 0) return;

      if (kind === "candle" && chartData.mode === "candle") {
        const formatted = chartData.points.map((point) => ({
          time: point.time as UTCTimestamp,
          open: point.open,
          high: point.high,
          low: point.low,
          close: point.close,
        }));

        if (formatted.length < pointsLengthRef.current) {
          series.setData(formatted);
        } else if (formatted.length === pointsLengthRef.current + 1) {
          series.update(formatted[formatted.length - 1]);
        } else {
          series.setData(formatted);
        }

        pointsLengthRef.current = formatted.length;
      } else {
        const source =
          chartData.mode === "line"
            ? chartData.points.map((point) => ({ time: point.time, value: point.value }))
            : chartData.points.map((point) => ({ time: point.time, value: point.close }));

        const formatted = source.map((point) => ({
          time: point.time as UTCTimestamp,
          value: point.value,
        }));

        if (formatted.length === 0) return;

        if (formatted.length < pointsLengthRef.current) {
          series.setData(formatted);
        } else if (formatted.length === pointsLengthRef.current + 1) {
          series.update(formatted[formatted.length - 1]);
        } else {
          series.setData(formatted);
        }

        pointsLengthRef.current = formatted.length;
      }

      chart.timeScale().scrollToRealTime();
    }, [chartData, settings.seriesType, theme]);

    return (
      <div className="dash-chart-live-wrap">
        <div ref={containerRef} className="dash-chart-live" aria-label="Live price chart" />
        {loading && <div className="dash-chart-loading">Loading market data…</div>}
      </div>
    );
  },
);
