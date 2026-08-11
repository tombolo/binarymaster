import { clampDigit } from "@/lib/deriv/contracts";
import { DEFAULT_DURATION_TICKS } from "@/lib/deriv/proposal";
import { DerivServerSession } from "@/lib/deriv/server-session";
import { corsHeaders, encodeSse, encodeSseComment, sseHeaders } from "@/lib/deriv/proxy-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

function parseSpec(url: URL) {
  const contractType = url.searchParams.get("contract_type")?.trim();
  const barrierRaw = url.searchParams.get("barrier");
  if (!contractType) return null;

  const barrier =
    barrierRaw != null && barrierRaw !== ""
      ? String(clampDigit(Number(barrierRaw)))
      : undefined;

  return { contractType, barrier };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol")?.trim();
  const stake = Number(url.searchParams.get("stake"));
  const durationTicks = Number(url.searchParams.get("duration") ?? DEFAULT_DURATION_TICKS);
  const spec = parseSpec(url);

  if (!symbol || !spec || !Number.isFinite(stake) || stake <= 0) {
    return new Response(JSON.stringify({ error: "symbol, contract_type, and stake are required" }), {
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
        unsubscribe = await session.subscribeContractProposal(
          symbol,
          stake,
          spec,
          Number.isFinite(durationTicks) && durationTicks > 0 ? durationTicks : DEFAULT_DURATION_TICKS,
          (quote) => {
            if (closed || request.signal.aborted) return;
            try {
              controller.enqueue(encodeSse("quote", quote));
            } catch {
              void close();
            }
          },
          (message) => {
            if (closed || request.signal.aborted) return;
            try {
              controller.enqueue(encodeSse("error", { message }));
            } catch {
              void close();
            }
          },
        );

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
                message: err instanceof Error ? err.message : "Proposal stream failed",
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
