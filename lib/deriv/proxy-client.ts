import { TICK_ANALYSIS_COUNT, getDerivApiBase } from "./config";
import type { DigitContractSpec } from "./contracts";
import type { ContractQuote } from "./proposal";
import type { DerivActiveSymbol, DerivTick } from "./types";

type CandleRaw = {
  epoch?: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
};

/**
 * Browser client that talks to our /api/deriv/* proxy (server → Deriv WebSocket).
 * Bypasses client-IP geo blocks by using the deployment region's egress.
 */
export class DerivProxyClient {
  private connectionListeners = new Set<(connected: boolean) => void>();
  private reconnectListeners = new Set<() => void>();
  private tickSource: EventSource | null = null;
  private proposalSources = new Set<EventSource>();
  private connected = false;
  private intentionalDisconnect = false;

  private apiUrl(path: string, params?: Record<string, string | number | undefined>) {
    const base = getDerivApiBase();
    const url = new URL(path, base || (typeof window !== "undefined" ? window.location.origin : "http://localhost"));
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === "") continue;
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  onConnectionChange(handler: (connected: boolean) => void) {
    this.connectionListeners.add(handler);
    handler(this.connected);
    return () => this.connectionListeners.delete(handler);
  }

  onReconnect(handler: () => void) {
    this.reconnectListeners.add(handler);
    return () => this.reconnectListeners.delete(handler);
  }

  private setConnected(connected: boolean) {
    if (this.connected === connected) return;
    this.connected = connected;
    for (const handler of this.connectionListeners) {
      handler(connected);
    }
  }

  private notifyReconnect() {
    for (const handler of this.reconnectListeners) {
      handler();
    }
  }

  isConnected() {
    return this.connected;
  }

  async connect(): Promise<void> {
    this.intentionalDisconnect = false;
    const res = await fetch(this.apiUrl("/api/deriv/markets"), { cache: "no-store" });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? "Failed to reach Deriv proxy");
    }
    this.setConnected(true);
  }

  disconnect() {
    this.intentionalDisconnect = true;
    this.tickSource?.close();
    this.tickSource = null;
    for (const source of this.proposalSources) {
      source.close();
    }
    this.proposalSources.clear();
    this.setConnected(false);
  }

  async ping(): Promise<void> {
    const res = await fetch(this.apiUrl("/api/deriv/markets"), { cache: "no-store" });
    if (!res.ok) {
      throw new Error("Deriv proxy ping failed");
    }
    this.setConnected(true);
  }

  async forgetAll() {
    this.tickSource?.close();
    this.tickSource = null;
    for (const source of this.proposalSources) {
      source.close();
    }
    this.proposalSources.clear();
  }

  async getActiveSymbols(): Promise<DerivActiveSymbol[]> {
    const res = await fetch(this.apiUrl("/api/deriv/markets"), { cache: "no-store" });
    const body = (await res.json()) as {
      markets?: Array<{ symbol: string; displayName: string }>;
      error?: string;
    };

    if (!res.ok) {
      throw new Error(body.error ?? "Failed to load markets");
    }

    return (body.markets ?? []).map((market) => ({
      symbol: market.symbol,
      display_name: market.displayName,
      market: "synthetic_index",
      submarket: "random_index",
    }));
  }

  async explainEmptyMarkets(): Promise<string> {
    try {
      const res = await fetch(this.apiUrl("/api/deriv/markets"), { cache: "no-store" });
      const body = (await res.json()) as { error?: string };
      if (body.error) return body.error;
    } catch {
      /* fall through */
    }
    return "Deriv proxy returned no tradeable markets.";
  }

  async getTickHistory(symbol: string, count = TICK_ANALYSIS_COUNT, _skipForget = false) {
    const res = await fetch(
      this.apiUrl("/api/deriv/history", { symbol, style: "ticks", count }),
      { cache: "no-store" },
    );
    const body = (await res.json()) as { prices?: number[]; times?: number[]; error?: string };
    if (!res.ok) {
      throw new Error(body.error ?? "Failed to load tick history");
    }
    return {
      prices: body.prices ?? [],
      times: body.times ?? [],
    };
  }

  async getCandleHistory(
    symbol: string,
    granularity: number,
    count = 500,
    _skipForget = false,
  ): Promise<CandleRaw[]> {
    const res = await fetch(
      this.apiUrl("/api/deriv/history", {
        symbol,
        style: "candles",
        count,
        granularity,
      }),
      { cache: "no-store" },
    );
    const body = (await res.json()) as { candles?: CandleRaw[]; error?: string };
    if (!res.ok) {
      throw new Error(body.error ?? "Failed to load candle history");
    }
    return body.candles ?? [];
  }

  async subscribeTicks(symbol: string, onTick: (tick: DerivTick) => void) {
    this.tickSource?.close();

    const source = new EventSource(this.apiUrl("/api/deriv/ticks", { symbol }));
    this.tickSource = source;
    this.setConnected(true);

    source.addEventListener("tick", (event) => {
      const message = event as MessageEvent<string>;
      try {
        onTick(JSON.parse(message.data) as DerivTick);
      } catch {
        /* ignore malformed */
      }
    });

    source.addEventListener("error", (event) => {
      const message = event as MessageEvent<string>;
      if (typeof message.data === "string" && message.data) {
        try {
          const payload = JSON.parse(message.data) as { message?: string };
          if (payload.message) {
            console.warn("[deriv-proxy]", payload.message);
          }
        } catch {
          /* ignore */
        }
      }
    });

    source.onopen = () => {
      this.setConnected(true);
    };

    source.onerror = () => {
      if (this.intentionalDisconnect) return;
      if (this.tickSource !== source) return;
      // Stop EventSource auto-retry; the market hook reloads history + resubscribes.
      this.tickSource = null;
      source.close();
      this.setConnected(false);
      this.notifyReconnect();
    };

    return async () => {
      if (this.tickSource === source) {
        this.tickSource = null;
      }
      source.close();
    };
  }

  subscribeContractProposal(
    symbol: string,
    stake: number,
    spec: DigitContractSpec,
    durationTicks: number,
    onQuote: (quote: ContractQuote) => void,
    onError?: (message: string) => void,
  ): Promise<() => void> {
    const source = new EventSource(
      this.apiUrl("/api/deriv/proposal", {
        symbol,
        stake,
        duration: durationTicks,
        contract_type: spec.contractType,
        barrier: spec.barrier,
      }),
    );
    this.proposalSources.add(source);

    source.addEventListener("quote", (event) => {
      const message = event as MessageEvent<string>;
      try {
        onQuote(JSON.parse(message.data) as ContractQuote);
      } catch (err) {
        onError?.(err instanceof Error ? err.message : "Invalid proposal");
      }
    });

    source.addEventListener("error", (event) => {
      const message = event as MessageEvent<string>;
      if (typeof message.data === "string" && message.data) {
        try {
          const payload = JSON.parse(message.data) as { message?: string };
          if (payload.message) onError?.(payload.message);
        } catch {
          /* ignore */
        }
      }
    });

    return Promise.resolve(async () => {
      this.proposalSources.delete(source);
      source.close();
    });
  }
}
