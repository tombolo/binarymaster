export type ChartThemeMode = "dark" | "light";

export function getChartAppearance(theme: ChartThemeMode) {
  if (theme === "light") {
    return {
      layout: { textColor: "#64748b" },
      grid: {
        vertLines: { color: "rgba(15, 23, 42, 0.07)", visible: false },
        horzLines: { color: "rgba(15, 23, 42, 0.07)", visible: false },
      },
      rightPriceScale: { borderColor: "rgba(245, 197, 66, 0.2)" },
      timeScale: { borderColor: "rgba(245, 197, 66, 0.2)" },
      crosshair: {
        vertLine: { color: "rgba(201, 151, 0, 0.4)" },
        horzLine: { color: "rgba(201, 151, 0, 0.5)" },
      },
      series: {
        lineColor: "#c99700",
        areaTopColor: "rgba(245, 197, 66, 0.22)",
        areaBottomColor: "rgba(245, 197, 66, 0.02)",
        markerBg: "#ffffff",
        markerBorder: "#c99700",
        priceLineColor: "rgba(201, 151, 0, 0.45)",
      },
    };
  }

  return {
    layout: { textColor: "#6b7a99" },
    grid: {
      vertLines: { color: "rgba(245, 197, 66, 0.04)", visible: false },
      horzLines: { color: "rgba(245, 197, 66, 0.04)", visible: false },
    },
    rightPriceScale: { borderColor: "rgba(245, 197, 66, 0.15)" },
    timeScale: { borderColor: "rgba(245, 197, 66, 0.15)" },
    crosshair: {
      vertLine: { color: "rgba(245, 197, 66, 0.35)" },
      horzLine: { color: "rgba(245, 197, 66, 0.45)" },
    },
    series: {
      lineColor: "#f5c542",
      areaTopColor: "rgba(245, 197, 66, 0.28)",
      areaBottomColor: "rgba(245, 197, 66, 0.02)",
      markerBg: "#040810",
      markerBorder: "#f5c542",
      priceLineColor: "rgba(245, 197, 66, 0.5)",
    },
  };
}
