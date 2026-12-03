import { TickerScraper } from "./ticker-scraper.tsx";
import { temporalTickerLifecycle } from "./temporal/lifecycle";

// A function that will be called with price updates.
export type PriceUpdateCallback = (ticker:string,price: string) => void;

/**
 * Manages all ticker subscriptions and ensures that for any given ticker,
 * only one scraper is active. It fans out the price updates to all
 * subscribed clients for that ticker.
 */
class TickerManager {
  private static instance: TickerManager;

  // Maps a ticker symbol (e.g., "BTCUSD") to its active scraper instance.
  private activeScrapers = new Map<string, TickerScraper>();

  // Maps a ticker symbol to a set of callbacks for its subscribers.
  private subscribers = new Map<string, Set<PriceUpdateCallback>>();

  private constructor() {}

  public static getInstance(): TickerManager {
    if (!TickerManager.instance) {
      TickerManager.instance = new TickerManager();
    }
    return TickerManager.instance;
  }

  /**
   * Subscribes a client to a specific ticker.
   */
  public async subscribe(ticker: string, callback: PriceUpdateCallback) {
    const normalizedTicker = ticker.toUpperCase();
    console.log(`[Manager] New subscription for ${normalizedTicker}`);
    if (!this.subscribers.has(normalizedTicker)) {
      this.subscribers.set(normalizedTicker, new Set());
    }

    const tickerSubscribers = this.subscribers.get(normalizedTicker)!;
    tickerSubscribers.add(callback);

    // If this is the first subscriber for this ticker, create and start a new scraper.
    if (!this.activeScrapers.has(normalizedTicker)) {
      const temporalStarted = await temporalTickerLifecycle.ensureStarted(
        normalizedTicker,
        tickerSubscribers.size
      );

      if (!temporalStarted) {
        this.startScraper(normalizedTicker);
      }
    } else {
      await temporalTickerLifecycle.updateSubscriberCount(
        normalizedTicker,
        tickerSubscribers.size
      );
    }
  }

  /**
   * Unsubscribes a client from a specific ticker.
   */
  public unsubscribe(ticker: string, callback: PriceUpdateCallback) {
    const normalizedTicker = ticker.toUpperCase();
    console.log(`[Manager] Unsubscribing from ${normalizedTicker}`);
    const tickerSubscribers = this.subscribers.get(normalizedTicker);
    if (!tickerSubscribers) return;

    tickerSubscribers.delete(callback);

    // If there are no more subscribers for this ticker, stop and remove the scraper.
    if (tickerSubscribers.size === 0) {
      console.log(`[Manager] No more subscribers for ${normalizedTicker}. Stopping scraper.`);
      this.subscribers.delete(normalizedTicker);
      void temporalTickerLifecycle.stop(normalizedTicker).then((stoppedByTemporal) => {
        if (!stoppedByTemporal) {
          void this.stopScraper(normalizedTicker);
        }
      });
    } else {
      void temporalTickerLifecycle.updateSubscriberCount(
        normalizedTicker,
        tickerSubscribers.size
      );
    }
  }

  public startScraper(ticker: string) {
    const normalizedTicker = ticker.toUpperCase();
    if (this.activeScrapers.has(normalizedTicker)) return;

    console.log(`[Manager] Creating new scraper for ${normalizedTicker}`);
    const scraper = new TickerScraper(normalizedTicker);
    this.activeScrapers.set(normalizedTicker, scraper);

    const priceUpdateHandler = (price: string) => {
      this.subscribers
        .get(normalizedTicker)
        ?.forEach((cb) => cb(normalizedTicker, price));
    };

    void scraper.start(priceUpdateHandler).catch((error) => {
      console.error(`[Manager] Scraper failed for ${normalizedTicker}:`, error);
      this.activeScrapers.delete(normalizedTicker);
    });
  }

  public async stopScraper(ticker: string) {
    const normalizedTicker = ticker.toUpperCase();
    const scraper = this.activeScrapers.get(normalizedTicker);
    if (!scraper) return;

    await scraper.stop();
    this.activeScrapers.delete(normalizedTicker);
  }

  public getSubscriberCount(ticker: string) {
    return this.subscribers.get(ticker.toUpperCase())?.size ?? 0;
  }

  public isScraping(ticker: string) {
    return this.activeScrapers.has(ticker.toUpperCase());
  }
}

export const tickerManager = TickerManager.getInstance();
