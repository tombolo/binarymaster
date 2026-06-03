export type DerivActiveSymbol = {
  symbol: string;
  display_name: string;
  market: string;
  submarket: string;
};

export type DerivMarket = {
  symbol: string;
  displayName: string;
};

export type DerivTick = {
  quote: number;
  epoch: number;
};

export type ChartPoint = {
  time: number;
  value: number;
};

export type CandlePoint = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

export type ChartDisplayData =
  | { mode: "line"; points: ChartPoint[] }
  | { mode: "candle"; points: CandlePoint[] };

export type DerivWsMessage = {
  msg_type?: string;
  error?: { message: string };
  active_symbols?: DerivActiveSymbol[];
  history?: { prices?: number[]; times?: number[] };
  candles?: Array<{ epoch?: number; open?: number; high?: number; low?: number; close?: number }>;
  tick?: DerivTick;
  subscription?: { id: string };
  echo_req?: { ticks?: string; ticks_history?: string };
};
