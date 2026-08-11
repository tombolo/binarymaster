import { DerivServerSession } from "@/lib/deriv/server-session";
import { corsHeaders, encodeSse, encodeSseComment, sseHeaders } from "@/lib/deriv/proxy-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export async function GET(request: Request) {
  const symbol = new URL(request.url).searchParams.get("symbol")?.trim();
  if (!symbol) {
    return new Response(JSON.stringify({ error: "symbol is required" }), {
      status: 400,
      headers: { ...corsHeaders(request), "Content-Type": "application/json" },
    });
  }

  const session = new DerivServerSession();
  let unsubscribe: (() => Promise<void>) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const close = async () => {
        if (closed) return;
        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        heartbeat = null;
        try {
          await unsubscribe?.();
        } catch {
          /* ignore */
        }
        session.disconnect();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      request.signal.addEventListener("abort", () => {
        void close();
      });

      try {
        await session.connect();
        unsubscribe = await session.subscribeTicks(symbol, (tick) => {
          if (closed || request.signal.aborted) return;
          try {
            controller.enqueue(encodeSse("tick", tick));
          } catch {
            void close();
          }
        });

        heartbeat = setInterval(() => {
          if (closed || request.signal.aborted) return;
          try {
            controller.enqueue(encodeSseComment("ping"));
          } catch {
            void close();
          }
        }, 15_000);
      } catch (err) {
        if (!closed) {
          try {
            controller.enqueue(
              encodeSse("error", {
                message: err instanceof Error ? err.message : "Tick stream failed",
              }),
            );
          } catch {
            /* ignore */
          }
        }
        await close();
      }
    },
    cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      void unsubscribe?.();
      session.disconnect();
    },
  });

  return new Response(stream, { headers: sseHeaders(request) });
}
