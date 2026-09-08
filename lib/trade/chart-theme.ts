export type ChartThemeMode = "dark" | "light";

export function getChartAppearance(theme: ChartThemeMode) {
  if (theme === "light") {
    return {
      layout: { textColor: "#5b7268" },
      grid: {
        vertLines: { color: "rgba(10, 31, 22, 0.06)", visible: false },
        horzLines: { color: "rgba(10, 31, 22, 0.06)", visible: false },
      },
      rightPriceScale: { borderColor: "rgba(16, 185, 129, 0.2)" },
      timeScale: { borderColor: "rgba(16, 185, 129, 0.2)" },
      crosshair: {
        vertLine: { color: "rgba(5, 150, 105, 0.4)" },
        horzLine: { color: "rgba(5, 150, 105, 0.5)" },
      },
      series: {
        lineColor: "#059669",
        areaTopColor: "rgba(16, 185, 129, 0.22)",
        areaBottomColor: "rgba(16, 185, 129, 0.02)",
        markerBg: "#ffffff",
        markerBorder: "#059669",
        priceLineColor: "rgba(5, 150, 105, 0.45)",
        upColor: "#16a34a",
        downColor: "#dc2626",
        wickUpColor: "#16a34a",
        wickDownColor: "#dc2626",
      },
    };
  }

  return {
    layout: { textColor: "#94a3a0" },
    grid: {
      vertLines: { color: "rgba(16, 185, 129, 0.04)", visible: false },
      horzLines: { color: "rgba(16, 185, 129, 0.04)", visible: false },
    },
    rightPriceScale: { borderColor: "rgba(148, 163, 160, 0.12)" },
    timeScale: { borderColor: "rgba(148, 163, 160, 0.12)" },
    crosshair: {
      vertLine: { color: "rgba(16, 185, 129, 0.35)" },
      horzLine: { color: "rgba(16, 185, 129, 0.45)" },
    },
    series: {
      lineColor: "#10b981",
      areaTopColor: "rgba(16, 185, 129, 0.28)",
      areaBottomColor: "rgba(16, 185, 129, 0.02)",
      markerBg: "#060a08",
      markerBorder: "#10b981",
      priceLineColor: "rgba(16, 185, 129, 0.5)",
      upColor: "#22c55e",
      downColor: "#ef4444",
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
    },
  };
}
