export const TEMPORAL_TASK_QUEUE = process.env.TEMPORAL_TASK_QUEUE ?? "crypto-price-tickers";
export const TEMPORAL_NAMESPACE = process.env.TEMPORAL_NAMESPACE ?? "default";
export const TEMPORAL_ADDRESS = process.env.TEMPORAL_ADDRESS ?? "localhost:7233";

export function isTemporalEnabled() {
  return process.env.TEMPORAL_ENABLED !== "false";
}

export function workflowIdForTicker(ticker: string) {
  return `price-stream-${ticker.toUpperCase()}`;
}
