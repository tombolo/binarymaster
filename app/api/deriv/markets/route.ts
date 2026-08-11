import { DerivServerSession } from "@/lib/deriv/server-session";
import { corsHeaders, jsonResponse } from "@/lib/deriv/proxy-http";
import { parseVolatilityMarkets } from "@/lib/deriv/symbols";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export async function GET(request: Request) {
  const session = new DerivServerSession();

  try {
    await session.connect();
    const activeSymbols = await session.getActiveSymbols();
    const markets = parseVolatilityMarkets(activeSymbols);

    if (markets.length === 0) {
      const message = await session.explainEmptyMarkets();
      return jsonResponse(request, { markets: [], error: message }, 503);
    }

    const status = await session.getWebsiteStatus().catch(() => null);

    return jsonResponse(request, {
      markets,
      serverCountry: status?.clients_country ?? null,
    });
  } catch (err) {
    return jsonResponse(
      request,
      { error: err instanceof Error ? err.message : "Failed to load markets" },
      502,
    );
  } finally {
    session.disconnect();
  }
}
