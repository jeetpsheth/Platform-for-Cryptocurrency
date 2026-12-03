"use client";

import { useEffect, useState } from "react";
import type { PriceUpdate } from "@/proto/price/v1/price_pb";
import { startPriceStream } from "@/lib/price-stream-service";

const tickers = ["BTCUSD", "ETHUSD", "SOLUSD"].sort();

export default function HomePage() {
  const [prices, setPrices] = useState<Record<string, string>>({});

  useEffect(() => {
    const controller = new AbortController();
    const onUpdate = (update: PriceUpdate) => {
      setPrices((current) => ({ ...current, [update.ticker]: update.price }));
    };

    void startPriceStream(tickers, onUpdate, controller.signal);
    return () => controller.abort();
  }, []);

  return (
    <main>
      <h1>Crypto Price Tracker</h1>
      <ul>
        {tickers.map((ticker) => (
          <li key={ticker}>
            <strong>{ticker}</strong>: {prices[ticker] ?? "Loading..."}
          </li>
        ))}
      </ul>
    </main>
  );
}
