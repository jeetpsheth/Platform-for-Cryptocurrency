import React, { useEffect, useState } from "react";
import { PriceUpdate } from "./proto/price/v1/price_pb";
import { startPriceStream } from "./price-stream-service";

// Define the tickers we are interested in watching.
const TICKERS_TO_WATCH = ["BTCUSD", "ETHUSD", "SOLUSD"];

function App() {
  // Use a Map to store the latest price for each ticker.
  const [prices, setPrices] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    // AbortController is the standard web API for cancelling async operations.
    // ConnectRPC integrates with it perfectly.
    const controller = new AbortController();

    // This callback is passed to our service. It updates the component's state.
    const handlePriceUpdate = (update: PriceUpdate) => {
      setPrices((prevPrices) => {
        // Create a new Map to ensure React detects the state change and re-renders.
        const newPrices = new Map(prevPrices);
        newPrices.set(update.ticker, update.price);
        return newPrices;
      });
    };

    // Start the stream when the component mounts.
    startPriceStream(TICKERS_TO_WATCH, handlePriceUpdate, controller.signal);

    // The cleanup function for useEffect is crucial.
    // It will be called when the component unmounts.
    return () => {
      console.log("[UI] Component unmounting. Aborting stream.");
      controller.abort(); // This signals the stream to close.
    };
  }, []); // The empty dependency array ensures this effect runs only once.

  return (
    <div>
      <h1>Project Pluto Price Tracker</h1>
      <ul>
        {TICKERS_TO_WATCH.map((ticker) => (
          <li key={ticker}>
            <strong>{ticker}:</strong> {prices.get(ticker) ?? "Loading..."}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default App;

