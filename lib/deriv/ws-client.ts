import { DERIV_WS_URL, TICK_ANALYSIS_COUNT } from "./config";
import type { DerivActiveSymbol, DerivTick, DerivWsMessage } from "./types";

type SendOptions = {
  expect?: string | string[];
  timeoutMs?: number;
};

export class DerivWsClient {
  private ws: WebSocket | null = null;
  private reqId = 1;
  private subscriptions = new Set<string>();
  private messageHandlers = new Set<(message: DerivWsMessage) => void>();
  private connectPromise: Promise<void> | null = null;

  onMessage(handler: (message: DerivWsMessage) => void) {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  async connect(): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN) return;
    if (this.connectPromise) return this.connectPromise;

    this.connectPromise = new Promise((resolve, reject) => {
      const ws = new WebSocket(DERIV_WS_URL);

      ws.onopen = () => {
        this.ws = ws;
        resolve();
      };

      ws.onerror = () => {
        reject(new Error("Deriv WebSocket connection failed"));
      };

      ws.onclose = () => {
        this.ws = null;
        this.connectPromise = null;
        this.subscriptions.clear();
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
    this.ws?.close();
    this.ws = null;
    this.connectPromise = null;
    this.subscriptions.clear();
  }

  private send(payload: Record<string, unknown>, options: SendOptions = {}): Promise<DerivWsMessage> {
    const expect = options.expect
      ? Array.isArray(options.expect)
        ? options.expect
        : [options.expect]
      : null;
    const timeoutMs = options.timeoutMs ?? 15000;

    return new Promise((resolve, reject) => {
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

  async getActiveSymbols(): Promise<DerivActiveSymbol[]> {
    await this.connect();
    const response = await this.send(
      {
        active_symbols: "brief",
        product_type: "basic",
      },
      { expect: "active_symbols" },
    );

    return response.active_symbols ?? [];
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

  async subscribeTicks(symbol: string, onTick: (tick: DerivTick) => void) {
    await this.connect();

    let subscriptionId: string | null = null;

    const tickHandler = (message: DerivWsMessage) => {
      if (message.msg_type !== "tick" || !message.tick) return;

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
