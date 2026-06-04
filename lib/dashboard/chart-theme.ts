export type ChartThemeMode = "dark" | "light";

export function getChartAppearance(theme: ChartThemeMode) {
  if (theme === "light") {
    return {
      layout: { textColor: "#64748b" },
      grid: {
        vertLines: { color: "rgba(15, 23, 42, 0.07)", visible: false },
        horzLines: { color: "rgba(15, 23, 42, 0.07)", visible: false },
      },
      rightPriceScale: { borderColor: "rgba(15, 23, 42, 0.1)" },
      timeScale: { borderColor: "rgba(15, 23, 42, 0.1)" },
      crosshair: {
        vertLine: { color: "rgba(37, 99, 235, 0.4)" },
        horzLine: { color: "rgba(37, 99, 235, 0.5)" },
      },
      series: {
        lineColor: "#2563eb",
        areaTopColor: "rgba(37, 99, 235, 0.2)",
        areaBottomColor: "rgba(37, 99, 235, 0.02)",
        markerBg: "#ffffff",
        markerBorder: "#2563eb",
        priceLineColor: "rgba(37, 99, 235, 0.45)",
      },
    };
  }

  return {
    layout: { textColor: "#8b9dc3" },
    grid: {
      vertLines: { color: "rgba(255, 255, 255, 0.04)", visible: false },
      horzLines: { color: "rgba(255, 255, 255, 0.04)", visible: false },
    },
    rightPriceScale: { borderColor: "rgba(255, 255, 255, 0.08)" },
    timeScale: { borderColor: "rgba(255, 255, 255, 0.08)" },
    crosshair: {
      vertLine: { color: "rgba(59, 130, 246, 0.35)" },
      horzLine: { color: "rgba(59, 130, 246, 0.45)" },
    },
    series: {
      lineColor: "#60a5fa",
      areaTopColor: "rgba(59, 130, 246, 0.28)",
      areaBottomColor: "rgba(59, 130, 246, 0.02)",
      markerBg: "#0a0f16",
      markerBorder: "#3b82f6",
      priceLineColor: "rgba(59, 130, 246, 0.5)",
    },
  };
}
