export type DerivActiveSymbol = {
  symbol: string;
  display_name: string;
  market: string;
  submarket: string;
};

/** Raw active_symbols row from the Options public WebSocket (new field names). */
export type DerivActiveSymbolRaw = {
  symbol?: string;
  display_name?: string;
  underlying_symbol?: string;
  underlying_symbol_name?: string;
  market?: string;
  submarket?: string;
};

export type DerivMarket = {
  symbol: string;
  displayName: string;
};

export type DerivTick = {
  quote: number;
  epoch: number;
  symbol?: string;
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

export type DerivProposal = {
  id?: string;
  ask_price?: number | string;
  payout?: number | string;
  display_value?: number | string;
  spot?: number | string;
};

export type DerivWebsiteStatus = {
  clients_country?: string;
  site_status?: string;
  message?: string;
};

export type DerivWsMessage = {
  msg_type?: string;
  req_id?: number;
  error?: { code?: string; message: string };
  active_symbols?: DerivActiveSymbolRaw[];
  history?: { prices?: number[]; times?: number[] };
  candles?: Array<{ epoch?: number; open?: number; high?: number; low?: number; close?: number }>;
  tick?: DerivTick;
  proposal?: DerivProposal;
  subscription?: { id: string };
  website_status?: DerivWebsiteStatus;
  echo_req?: {
    ticks?: string;
    ticks_history?: string;
    contract_type?: string;
    symbol?: string;
    underlying_symbol?: string;
  };
};
