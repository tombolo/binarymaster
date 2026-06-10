export type ChartThemeMode = "dark" | "light";

export function getChartAppearance(theme: ChartThemeMode) {
  if (theme === "light") {
    return {
      layout: { textColor: "#64748b" },
      grid: {
        vertLines: { color: "rgba(15, 23, 42, 0.06)", visible: false },
        horzLines: { color: "rgba(15, 23, 42, 0.06)", visible: false },
      },
      rightPriceScale: { borderColor: "rgba(59, 130, 246, 0.2)" },
      timeScale: { borderColor: "rgba(59, 130, 246, 0.2)" },
      crosshair: {
        vertLine: { color: "rgba(37, 99, 235, 0.4)" },
        horzLine: { color: "rgba(37, 99, 235, 0.5)" },
      },
      series: {
        lineColor: "#2563eb",
        areaTopColor: "rgba(59, 130, 246, 0.22)",
        areaBottomColor: "rgba(59, 130, 246, 0.02)",
        markerBg: "#ffffff",
        markerBorder: "#2563eb",
        priceLineColor: "rgba(37, 99, 235, 0.45)",
        upColor: "#16a34a",
        downColor: "#dc2626",
        wickUpColor: "#16a34a",
        wickDownColor: "#dc2626",
      },
    };
  }

  return {
    layout: { textColor: "#94a3b8" },
    grid: {
      vertLines: { color: "rgba(59, 130, 246, 0.04)", visible: false },
      horzLines: { color: "rgba(59, 130, 246, 0.04)", visible: false },
    },
    rightPriceScale: { borderColor: "rgba(148, 163, 184, 0.12)" },
    timeScale: { borderColor: "rgba(148, 163, 184, 0.12)" },
    crosshair: {
      vertLine: { color: "rgba(59, 130, 246, 0.35)" },
      horzLine: { color: "rgba(59, 130, 246, 0.45)" },
    },
    series: {
      lineColor: "#3b82f6",
      areaTopColor: "rgba(59, 130, 246, 0.28)",
      areaBottomColor: "rgba(59, 130, 246, 0.02)",
      markerBg: "#0b0e14",
      markerBorder: "#3b82f6",
      priceLineColor: "rgba(59, 130, 246, 0.5)",
      upColor: "#22c55e",
      downColor: "#ef4444",
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
    },
  };
}
