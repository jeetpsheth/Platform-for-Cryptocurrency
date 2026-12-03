import type { Page } from "playwright";
import { playwrightController } from "./playwright-controller";

const TRADING_VIEW_URL = "https://www.tradingview.com/symbols";
const PRICE_SELECTOR = '[data-qa-id="symbol-last-value"], .js-symbol-last';
const configuredPriceTimeout = Number(process.env.TRADINGVIEW_PRICE_TIMEOUT_MS ?? 60_000);
const PRICE_TIMEOUT_MS =
  Number.isFinite(configuredPriceTimeout) && configuredPriceTimeout > 0
    ? configuredPriceTimeout
    : 60_000;
const RETRY_DELAY_MS = 5_000;

export class TickerScraper {
  private page: Page | null = null;
  private readonly ticker: string;
  private lastPrice: string | null = null;
  private isRunning = false;

  constructor(ticker: string) {
    this.ticker = ticker.toUpperCase();
  }

  public async start(onPriceUpdate: (price: string) => void) {
    this.isRunning = true;
    const url = TRADING_VIEW_URL + "/" + this.ticker + "/?exchange=BINANCE";
    console.log("[Scraper] Navigating to " + url);

    while (this.isRunning) {
      let page: Page | null = null;

      try {
        page = await playwrightController.newPage(url);
        this.page = page;
        if (!this.isRunning) break;

        await page.waitForFunction(
          (selector) =>
            Array.from(document.querySelectorAll(selector)).some(
              (element) =>
                element.getClientRects().length > 0 &&
                /\d/.test(element.textContent?.trim() ?? "")
            ),
          PRICE_SELECTOR,
          { timeout: PRICE_TIMEOUT_MS }
        );
        console.log("[Scraper] Found a populated price for " + this.ticker);

        while (this.isRunning) {
          const currentPrice = await page
            .locator(PRICE_SELECTOR)
            .evaluateAll((elements) =>
              elements
                .map((element) => element.textContent?.trim() ?? "")
                .find((text) => /\d/.test(text)) ?? ""
            );

          if (currentPrice && currentPrice !== this.lastPrice) {
            this.lastPrice = currentPrice;
            console.log("[Scraper] New price for " + this.ticker + ": " + currentPrice);
            onPriceUpdate(currentPrice);
          }

          await new Promise((resolve) => setTimeout(resolve, 250));
        }
      } catch (error) {
        if (this.isRunning) {
          console.error(
            "[Scraper] Error scraping " + this.ticker + "; retrying in " + RETRY_DELAY_MS + "ms:",
            error
          );
        }
      } finally {
        if (this.page === page) this.page = null;
        await page?.close().catch((error) => {
          if (this.isRunning) {
            console.warn("[Scraper] Failed to close page for " + this.ticker + ":", error);
          }
        });
      }

      if (this.isRunning) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      }
    }
  }

  public async stop() {
    this.isRunning = false;
    const page = this.page;
    this.page = null;
    await page?.close().catch((error) => {
      console.warn("[Scraper] Failed to close page for " + this.ticker + ":", error);
    });
    console.log("[Scraper] Closed page for " + this.ticker);
  }
}
