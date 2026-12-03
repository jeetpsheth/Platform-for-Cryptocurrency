import { create } from "@bufbuild/protobuf";
import type { ServiceImpl } from "@connectrpc/connect";
import { PriceService, PriceUpdateSchema } from "./proto/price/v1/price_pb";
import type { PriceUpdate } from "./proto/price/v1/price_pb";
import { tickerManager, PriceUpdateCallback } from "./ticker-manager";

/**
 * Implements the PriceService.
 */
export const priceServiceImpl: ServiceImpl<typeof PriceService> = {
  /**
   * An async generator that streams price updates to a client.
   * It handles client connection, subscription, and disconnection gracefully.
   */
  async *streamPrices(req, context) {
    console.log(`[RPC] Client connected for tickers: ${req.tickers.join(", ")}`);

    // A queue to hold updates that arrive from the TickerManager.
    const updateQueue: PriceUpdate[] = [];
    let loggedFirstUpdate = false;
    // A resolver to unblock the generator's loop when a new update arrives.
    let resolveNext: ((value: PriceUpdate | null) => void) | null = null;
    const abortStream = () => {
      resolveNext?.(null);
      resolveNext = null;
    };
    context.signal.addEventListener("abort", abortStream, { once: true });

    // This single callback instance is used for all subscriptions for this client.
    // When TickerManager calls this, we package the data and push it to the client's stream.
    const priceUpdateCallback: PriceUpdateCallback = (ticker, price) => {
      const update = create(PriceUpdateSchema, {
        ticker,
        price,
        timestamp: BigInt(Date.now()),
      });
      if (!loggedFirstUpdate) {
        loggedFirstUpdate = true;
        console.log("[RPC] Streaming first update for " + ticker + ": " + price);
      }

      // If the generator is waiting for an update, resolve the promise directly.
      // Otherwise, push it to the queue.
      if (resolveNext) {
        resolveNext(update);
        resolveNext = null;
      } else {
        updateQueue.push(update);
      }
    };

    try {
      // Subscribe to all requested tickers using the TickerManager.
      for (const ticker of new Set(req.tickers.map((value) => value.trim().toUpperCase()))) {
        if (ticker) await tickerManager.subscribe(ticker, priceUpdateCallback);
      }

      // Loop indefinitely, yielding price updates to the client.
      while (!context.signal.aborted) {
        if (updateQueue.length > 0) {
          yield updateQueue.shift()!;
        } else {
          // Wait until the priceUpdateCallback is called.
          const nextUpdate = await new Promise<PriceUpdate | null>((resolve) => {
            resolveNext = resolve;
          });
          if (nextUpdate) yield nextUpdate;
        }
      }
    } finally {
      // This block is guaranteed to run when the client disconnects.
      console.log(`[RPC] Client disconnected. Cleaning up subscriptions for: ${req.tickers.join(", ")}`);
      context.signal.removeEventListener("abort", abortStream);
      for (const ticker of new Set(req.tickers.map((value) => value.trim().toUpperCase()))) {
        if (ticker) tickerManager.unsubscribe(ticker, priceUpdateCallback);
      }
    }
  },
};

