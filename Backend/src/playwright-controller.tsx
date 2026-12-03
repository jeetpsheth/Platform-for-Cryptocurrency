import { Browser, chromium, Page } from "playwright";

/**
 * A singleton class to manage a single Playwright browser instance.
 * This ensures that we don't have multiple browsers running, which is resource-intensive.
 */
class PlaywrightController {
  private static instance: PlaywrightController;
  private browser: Browser | null = null;

  private constructor() {}

  public static getInstance(): PlaywrightController {
    if (!PlaywrightController.instance) {
      PlaywrightController.instance = new PlaywrightController();
    }
    return PlaywrightController.instance;
  }

  async launch(): Promise<Browser> {
    if (!this.browser) {
      console.log("Launching new Playwright browser instance...");
      this.browser = await chromium.launch({
        headless: false, // As required by the assessment
      });
      this.browser.on('disconnected', () => {
        console.log("Playwright browser disconnected.");
        this.browser = null;
      });
    }
    return this.browser;
  }

  async newPage(url: string): Promise<Page> {
    const browser = await this.launch();
    const page = await browser.newPage();
    await page.goto(url);
    return page;
  }
}

export const playwrightController = PlaywrightController.getInstance();
