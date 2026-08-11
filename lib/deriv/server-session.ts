import WebSocket from "ws";
import { buildProposalRequest, parseProposalResponse } from "./proposal";
import { DERIV_WS_URL, TICK_ANALYSIS_COUNT } from "./config";
import type { DigitContractSpec } from "./contracts";
import type { ContractQuote } from "./proposal";
import { normalizeActiveSymbols } from "./symbols";
import type { DerivActiveSymbol, DerivTick, DerivWebsiteStatus, DerivWsMessage } from "./types";

type SendOptions = {
  expect?: string | string[];
  timeoutMs?: number;
};

/**
 * Short-lived Node WebSocket session to Deriv.
 * Used by API routes so browser clients inherit the server egress IP (e.g. Vercel iad1).
 */
export class DerivServerSession {
  private ws: WebSocket | null = null;
  private reqId = 1;
  private messageHandlers = new Set<(message: DerivWsMessage) => void>();
  private connectPromise: Promise<void> | null = null;
  private closed = false;

  async connect(): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN) return;
    if (this.connectPromise) return this.connectPromise;

    this.closed = false;
    this.connectPromise = new Promise((resolve, reject) => {
      const ws = new WebSocket(DERIV_WS_URL);
      let settled = false;

      ws.on("open", () => {
        this.ws = ws;
        settled = true;
        resolve();
      });

      ws.on("error", () => {
        if (!settled) {
          settled = true;
          reject(new Error("Deriv WebSocket connection failed"));
        }
      });

      ws.on("close", () => {
        if (!settled) {
          settled = true;
          reject(new Error("Deriv WebSocket connection closed"));
        }
        if (this.ws === ws) {
          this.ws = null;
        }
        this.connectPromise = null;
      });

      ws.on("message", (data) => {
        const raw = typeof data === "string" ? data : data.toString("utf8");
        const message = JSON.parse(raw) as DerivWsMessage;
        for (const handler of this.messageHandlers) {
          handler(message);
        }
      });
    });

    return this.connectPromise;
  }

  disconnect() {
    this.closed = true;
    this.ws?.close();
    this.ws = null;
    this.connectPromise = null;
    this.messageHandlers.clear();
  }

  private send(payload: Record<string, unknown>, options: SendOptions = {}): Promise<DerivWsMessage> {
    const expect = options.expect
      ? Array.isArray(options.expect)
        ? options.expect
        : [options.expect]
      : null;
    const timeoutMs = options.timeoutMs ?? 15_000;

    return new Promise((resolve, reject) => {
      const run = () => {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
          reject(new Error("Deriv WebSocket is not connected"));
          return;
        }

        const reqId = this.reqId++;
        const request = { ...payload, req_id: reqId };

        const timeout = setTimeout(() => {
          cleanup();
          reject(new Error("Deriv API request timed out"));
        }, timeoutMs);

        const handler = (message: DerivWsMessage) => {
          if (message.req_id != null && message.req_id !== reqId) return;

          if (message.error) {
            cleanup();
            reject(new Error(message.error.message));
            return;
          }

          if (expect && message.msg_type && !expect.includes(message.msg_type)) return;

          cleanup();
          resolve(message);
        };

        const cleanup = () => {
          clearTimeout(timeout);
          this.messageHandlers.delete(handler);
        };

        this.messageHandlers.add(handler);
        this.ws.send(JSON.stringify(request));
      };

      if (this.ws?.readyState === WebSocket.OPEN) {
        run();
        return;
      }

      void this.connect().then(run).catch(reject);
    });
  }

  async getWebsiteStatus(): Promise<DerivWebsiteStatus | null> {
    await this.connect();
    const response = await this.send({ website_status: 1 }, { expect: "website_status" });
    return response.website_status ?? null;
  }

  async getActiveSymbols(): Promise<DerivActiveSymbol[]> {
    await this.connect();
    const response = await this.send(
      {
        active_symbols: "brief",
      },
      { expect: "active_symbols" },
    );
    return normalizeActiveSymbols(response.active_symbols);
  }

  async explainEmptyMarkets(): Promise<string> {
    try {
      const status = await this.getWebsiteStatus();
      const country = status?.clients_country?.toUpperCase();
      if (country) {
        return `Deriv returned no tradeable markets for server location (${country}). Deploy the API to an allowed region (e.g. Vercel iad1).`;
      }
    } catch {
      /* fall through */
    }
    return "Deriv returned no tradeable markets from the server proxy.";
  }

  async getTickHistory(symbol: string, count = TICK_ANALYSIS_COUNT) {
    await this.connect();
    const response = await this.send(
      {
        ticks_history: symbol,
        adjust_start_time: 1,
        count,
        end: "latest",
        start: 1,
        style: "ticks",
      },
      { expect: "history" },
    );

    return {
      prices: response.history?.prices ?? [],
      times: response.history?.times ?? [],
    };
  }

  async getCandleHistory(symbol: string, granularity: number, count = 500) {
    await this.connect();
    const response = await this.send(
      {
        ticks_history: symbol,
        adjust_start_time: 1,
        count,
        end: "latest",
        start: 1,
        style: "candles",
        granularity,
      },
      { expect: "candles" },
    );
    return response.candles ?? [];
  }

  async subscribeTicks(symbol: string, onTick: (tick: DerivTick) => void): Promise<() => Promise<void>> {
    await this.connect();
    let subscriptionId: string | null = null;

    const tickHandler = (message: DerivWsMessage) => {
      if (this.closed) return;
      if (message.msg_type !== "tick" || !message.tick) return;

      const tickSymbol = message.tick.symbol ?? message.echo_req?.ticks;
      if (typeof tickSymbol === "string" && tickSymbol !== symbol) return;

      if (message.subscription?.id) {
        subscriptionId = message.subscription.id;
      }

      onTick(message.tick);
    };

    this.messageHandlers.add(tickHandler);

    const response = await this.send(
      {
        ticks: symbol,
        subscribe: 1,
      },
      { expect: "tick" },
    );

    if (response.subscription?.id) {
      subscriptionId = response.subscription.id;
    }

    return async () => {
      this.messageHandlers.delete(tickHandler);
      if (subscriptionId && this.ws?.readyState === WebSocket.OPEN) {
        await this.send({ forget: subscriptionId }).catch(() => {
          /* stale */
        });
      }
    };
  }

  async subscribeContractProposal(
    symbol: string,
    stake: number,
    spec: DigitContractSpec,
    durationTicks: number,
    onQuote: (quote: ContractQuote) => void,
    onError?: (message: string) => void,
  ): Promise<() => Promise<void>> {
    await this.connect();
    let subscriptionId: string | null = null;
    const expectedType = spec.contractType;

    const handler = (message: DerivWsMessage) => {
      if (this.closed) return;
      if (message.error) {
        onError?.(message.error.message);
        return;
      }
      if (message.msg_type !== "proposal" || !message.proposal) return;

      const echoedType = message.echo_req?.contract_type;
      if (echoedType && echoedType !== expectedType) return;

      if (message.subscription?.id) {
        subscriptionId = message.subscription.id;
      }

      try {
        onQuote(parseProposalResponse(message.proposal, stake));
      } catch (err) {
        onError?.(err instanceof Error ? err.message : "Invalid proposal");
      }
    };

    this.messageHandlers.add(handler);

    try {
      const response = await this.send(
        { ...buildProposalRequest(symbol, stake, spec, durationTicks), subscribe: 1 },
        { expect: "proposal", timeoutMs: 12_000 },
      );

      if (response.subscription?.id) {
        subscriptionId = response.subscription.id;
      }
      if (response.proposal) {
        onQuote(parseProposalResponse(response.proposal, stake));
      }
    } catch (err) {
      this.messageHandlers.delete(handler);
      throw err;
    }

    return async () => {
      this.messageHandlers.delete(handler);
      if (subscriptionId && this.ws?.readyState === WebSocket.OPEN) {
        await this.send({ forget: subscriptionId }).catch(() => {
          /* stale */
        });
      }
    };
  }
}
