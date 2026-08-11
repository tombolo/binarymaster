import { TICK_ANALYSIS_COUNT } from "@/lib/deriv/config";
import { DerivServerSession } from "@/lib/deriv/server-session";
import { corsHeaders, jsonResponse } from "@/lib/deriv/proxy-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol")?.trim();
  const style = url.searchParams.get("style") === "candles" ? "candles" : "ticks";
  const count = Math.min(
    2000,
    Math.max(1, Number(url.searchParams.get("count") ?? TICK_ANALYSIS_COUNT) || TICK_ANALYSIS_COUNT),
  );
  const granularity = Number(url.searchParams.get("granularity") ?? 0);

  if (!symbol) {
    return jsonResponse(request, { error: "symbol is required" }, 400);
  }

  if (style === "candles" && (!Number.isFinite(granularity) || granularity <= 0)) {
    return jsonResponse(request, { error: "granularity is required for candles" }, 400);
  }

  const session = new DerivServerSession();

  try {
    await session.connect();

    if (style === "candles") {
      const candles = await session.getCandleHistory(symbol, granularity, count);
      return jsonResponse(request, { candles });
    }

    const history = await session.getTickHistory(symbol, count);
    return jsonResponse(request, history);
  } catch (err) {
    return jsonResponse(
      request,
      { error: err instanceof Error ? err.message : "Failed to load history" },
      502,
    );
  } finally {
    session.disconnect();
  }
}
