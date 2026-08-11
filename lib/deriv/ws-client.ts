import { buildProposalRequest, parseProposalResponse } from "./proposal";
import { DERIV_WS_URL, TICK_ANALYSIS_COUNT } from "./config";
import type { DigitContractSpec } from "./contracts";
import type { ContractQuote } from "./proposal";
import { normalizeActiveSymbols } from "./symbols";
import type { DerivActiveSymbol, DerivTick, DerivWsMessage } from "./types";

type SendOptions = {
  expect?: string | string[];
  timeoutMs?: number;
};

const KEEPALIVE_MS = 25_000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const BASE_RECONNECT_DELAY_MS = 1_000;

export class DerivWsClient {
  private ws: WebSocket | null = null;
  private reqId = 1;
  private subscriptions = new Set<string>();
  private messageHandlers = new Set<(message: DerivWsMessage) => void>();
  private connectPromise: Promise<void> | null = null;
  private intentionalDisconnect = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private keepAliveTimer: ReturnType<typeof setInterval> | null = null;
  private connectionListeners = new Set<(connected: boolean) => void>();
  private reconnectListeners = new Set<() => void>();

  onMessage(handler: (message: DerivWsMessage) => void) {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onConnectionChange(handler: (connected: boolean) => void) {
    this.connectionListeners.add(handler);
    handler(this.isConnected());
    return () => this.connectionListeners.delete(handler);
  }

  onReconnect(handler: () => void) {
    this.reconnectListeners.add(handler);
    return () => this.reconnectListeners.delete(handler);
  }

  isConnected() {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  private notifyConnection(connected: boolean) {
    for (const handler of this.connectionListeners) {
      handler(connected);
    }
  }

  private notifyReconnect() {
    for (const handler of this.reconnectListeners) {
      handler();
    }
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect() {
    if (this.intentionalDisconnect || this.reconnectTimer) return;

    const delay = Math.min(
      BASE_RECONNECT_DELAY_MS * 2 ** this.reconnectAttempts,
      MAX_RECONNECT_DELAY_MS,
    );
    this.reconnectAttempts += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectPromise = null;
      void this.connect()
        .then(() => {
          this.reconnectAttempts = 0;
          this.notifyReconnect();
        })
        .catch(() => {
          this.scheduleReconnect();
        });
    }, delay);
  }

  private startKeepAlive() {
    this.stopKeepAlive();
    this.keepAliveTimer = setInterval(() => {
      void this.ping().catch(() => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.close();
        }
      });
    }, KEEPALIVE_MS);
  }

  private stopKeepAlive() {
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  async connect(): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN) return;
    if (this.connectPromise) return this.connectPromise;

    this.intentionalDisconnect = false;
    this.clearReconnectTimer();

    this.connectPromise = new Promise((resolve, reject) => {
      const ws = new WebSocket(DERIV_WS_URL);
      let settled = false;

      ws.onopen = () => {
        this.ws = ws;
        this.reconnectAttempts = 0;
        this.startKeepAlive();
        this.notifyConnection(true);
        settled = true;
        resolve();
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          reject(new Error("Deriv WebSocket connection failed"));
        }
      };

      ws.onclose = () => {
        if (!settled) {
          settled = true;
          reject(new Error("Deriv WebSocket connection closed"));
        }
        const wasOpen = this.ws === ws;
        if (wasOpen) {
          this.ws = null;
          this.subscriptions.clear();
          this.stopKeepAlive();
          this.notifyConnection(false);
        }
        this.connectPromise = null;
        if (!this.intentionalDisconnect) {
          this.scheduleReconnect();
        }
      };

      ws.onmessage = (event) => {
        const message = JSON.parse(event.data) as DerivWsMessage;
        for (const handler of this.messageHandlers) {
          handler(message);
        }
      };
    });

    return this.connectPromise;
  }

  disconnect() {
    this.intentionalDisconnect = true;
    this.clearReconnectTimer();
    this.stopKeepAlive();
    this.ws?.close();
    this.ws = null;
    this.connectPromise = null;
    this.subscriptions.clear();
    this.notifyConnection(false);
  }

  async ping(): Promise<void> {
    await this.connect();
    await this.send({ ping: 1 }, { expect: "ping", timeoutMs: 10_000 });
  }

  private send(payload: Record<string, unknown>, options: SendOptions = {}): Promise<DerivWsMessage> {
    const expect = options.expect
      ? Array.isArray(options.expect)
        ? options.expect
        : [options.expect]
      : null;
    const timeoutMs = options.timeoutMs ?? 15_000;

    return new Promise((resolve, reject) => {
      const sendOnce = () => {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
          reject(new Error("Deriv WebSocket is not connected"));
          return;
        }

        const reqId = this.reqId++;
        const request = { ...payload, req_id: reqId };

        const timeout = window.setTimeout(() => {
          cleanup();
          reject(new Error("Deriv API request timed out"));
        }, timeoutMs);

        const handler = (message: DerivWsMessage) => {
          // Match by req_id so concurrent requests/subscriptions do not steal replies.
          if (message.req_id != null && message.req_id !== reqId) {
            return;
          }

          if (message.error) {
            cleanup();
            reject(new Error(message.error.message));
            return;
          }

          if (expect && message.msg_type && !expect.includes(message.msg_type)) {
            return;
          }

          if (message.subscription?.id) {
            this.subscriptions.add(message.subscription.id);
          }

          cleanup();
          resolve(message);
        };

        const cleanup = () => {
          window.clearTimeout(timeout);
          this.messageHandlers.delete(handler);
        };

        this.messageHandlers.add(handler);
        this.ws.send(JSON.stringify(request));
      };

      if (this.ws?.readyState === WebSocket.OPEN) {
        sendOnce();
        return;
      }

      void this.connect()
        .then(sendOnce)
        .catch(reject);
    });
  }

  async forgetAll() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.subscriptions.clear();
      return;
    }

    const ids = [...this.subscriptions];
    this.subscriptions.clear();

    await Promise.all(
      ids.map((id) =>
        this.send({ forget: id }).catch(() => {
          /* ignore stale subscription errors */
        }),
      ),
    );
  }

  async getWebsiteStatus() {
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

  /**
   * When Deriv returns no markets, usually the client IP/country is restricted.
   * website_status.clients_country is the best signal for that case.
   */
  async explainEmptyMarkets(): Promise<string> {
    try {
      const status = await this.getWebsiteStatus();
      const country = status?.clients_country?.toUpperCase();
      if (country) {
        return `Deriv returned no tradeable markets for your location (${country}). Live streaming is blocked by Deriv for this region.`;
      }
    } catch {
      /* fall through */
    }
    return "Deriv returned no tradeable markets. Live streaming is unavailable from this network.";
  }

  async getTickHistory(symbol: string, count = TICK_ANALYSIS_COUNT, skipForget = false) {
    await this.connect();
    if (!skipForget) await this.forgetAll();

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

    const prices = response.history?.prices ?? [];
    const times = response.history?.times ?? [];

    return { prices, times };
  }

  async getCandleHistory(symbol: string, granularity: number, count = 500, skipForget = false) {
    await this.connect();
    if (!skipForget) await this.forgetAll();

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

  async getContractQuote(
    symbol: string,
    stake: number,
    spec: DigitContractSpec,
    durationTicks: number,
  ): Promise<ContractQuote> {
    await this.connect();

    const response = await this.send(buildProposalRequest(symbol, stake, spec, durationTicks), {
      expect: "proposal",
      timeoutMs: 12_000,
    });

    if (!response.proposal) {
      throw new Error("Deriv returned no proposal");
    }

    return parseProposalResponse(response.proposal, stake);
  }

  /**
   * Live proposal stream — Deriv pushes updated payouts when stake/barrier/duration/symbol change.
   * Call the returned cleanup before starting a new subscription for the same direction.
   */
  subscribeContractProposal(
    symbol: string,
    stake: number,
    spec: DigitContractSpec,
    durationTicks: number,
    onQuote: (quote: ContractQuote) => void,
    onError?: (message: string) => void,
  ): Promise<() => void> {
    return this.connect().then(async () => {
      let subscriptionId: string | null = null;
      const expectedType = spec.contractType;

      const handler = (message: DerivWsMessage) => {
        if (message.error) {
          onError?.(message.error.message);
          return;
        }
        if (message.msg_type !== "proposal" || !message.proposal) return;

        const echoedType = message.echo_req?.contract_type;
        if (echoedType && echoedType !== expectedType) return;

        if (message.subscription?.id) {
          subscriptionId = message.subscription.id;
          this.subscriptions.add(subscriptionId);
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
          this.subscriptions.add(subscriptionId);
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
        if (subscriptionId) {
          this.subscriptions.delete(subscriptionId);
          await this.send({ forget: subscriptionId }).catch(() => {
            /* stale subscription */
          });
        }
      };
    });
  }

  async subscribeTicks(symbol: string, onTick: (tick: DerivTick) => void) {
    await this.connect();

    let subscriptionId: string | null = null;

    const tickHandler = (message: DerivWsMessage) => {
      if (message.msg_type !== "tick" || !message.tick) return;

      // Ignore ticks from other symbols if multiple streams overlap during reconnect.
      const tickSymbol = message.tick.symbol ?? message.echo_req?.ticks;
      if (typeof tickSymbol === "string" && tickSymbol !== symbol) return;

      if (message.subscription?.id) {
        subscriptionId = message.subscription.id;
        this.subscriptions.add(subscriptionId);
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
      this.subscriptions.add(response.subscription.id);
    }

    return async () => {
      this.messageHandlers.delete(tickHandler);
      if (subscriptionId) {
        this.subscriptions.delete(subscriptionId);
        await this.send({ forget: subscriptionId }).catch(() => {
          /* ignore stale subscription errors */
        });
      }
    };
  }
}
