import { tickerManager } from "../ticker-manager";

export async function startTickerScraper(ticker: string) {
  console.log(`[Temporal Activity] Starting scraper for ${ticker}`);
  tickerManager.startScraper(ticker);
}

export async function stopTickerScraper(ticker: string) {
  console.log(`[Temporal Activity] Stopping scraper for ${ticker}`);
  await tickerManager.stopScraper(ticker);
}
