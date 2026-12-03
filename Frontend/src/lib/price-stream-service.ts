import { createClient } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";
import { PriceService } from "@/proto/price/v1/price_pb";
import type { PriceUpdate } from "@/proto/price/v1/price_pb";

const transport = createConnectTransport({
  baseUrl: process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3001",
});
const client = createClient(PriceService, transport);

export async function startPriceStream(
  tickers: string[],
  onUpdate: (update: PriceUpdate) => void,
  signal: AbortSignal
) {
  console.log("[Frontend] Subscribing to " + tickers.join(", "));
  let loggedFirstUpdate = false;
  try {
    for await (const update of client.streamPrices({ tickers }, { signal })) {
      if (!loggedFirstUpdate) {
        loggedFirstUpdate = true;
        console.log("[Frontend] Received first update for " + update.ticker + ": " + update.price);
      }
      onUpdate(update);
    }
  } catch (error) {
    if (!signal.aborted) console.error("[Frontend] Price stream failed:", error);
  }
}
