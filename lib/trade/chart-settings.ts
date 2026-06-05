export type ChartTimeframe = "tick" | "1m" | "5m";
export type ChartSeriesType = "area" | "line" | "candle";

export type ChartSettings = {
  timeframe: ChartTimeframe;
  seriesType: ChartSeriesType;
  crosshairEnabled: boolean;
  drawMode: boolean;
};

export const DEFAULT_CHART_SETTINGS: ChartSettings = {
  timeframe: "tick",
  seriesType: "area",
  crosshairEnabled: true,
  drawMode: false,
};

export function timeframeToGranularity(timeframe: ChartTimeframe): number | null {
  if (timeframe === "1m") return 60;
  if (timeframe === "5m") return 300;
  return null;
}

export function nextSeriesType(current: ChartSeriesType): ChartSeriesType {
  if (current === "area") return "line";
  if (current === "line") return "candle";
  return "area";
}
