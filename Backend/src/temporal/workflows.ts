import {
  condition,
  defineQuery,
  defineSignal,
  proxyActivities,
  setHandler,
  sleep,
} from "@temporalio/workflow";

import type * as activities from "./activities";

const updateSubscriberCountSignal = defineSignal<[number]>("updateSubscriberCount");
const stopTickerSignal = defineSignal("stopTicker");
const stateQuery = defineQuery<TickerWorkflowState>("state");

const { startTickerScraper, stopTickerScraper } = proxyActivities<typeof activities>({
  startToCloseTimeout: "1 minute",
  retry: {
    initialInterval: "1 second",
    maximumInterval: "30 seconds",
    maximumAttempts: 5,
  },
});

export type TickerWorkflowState = {
  ticker: string;
  subscriberCount: number;
  startedAt: number;
  stopRequested: boolean;
};

export async function tickerSubscriptionWorkflow(
  ticker: string,
  initialSubscriberCount = 1
) {
  let subscriberCount = initialSubscriberCount;
  let stopRequested = false;
  const startedAt = Date.now();

  setHandler(updateSubscriberCountSignal, (count) => {
    subscriberCount = count;
  });
  setHandler(stopTickerSignal, () => {
    stopRequested = true;
  });
  setHandler(stateQuery, () => ({
    ticker,
    subscriberCount,
    startedAt,
    stopRequested,
  }));

  await startTickerScraper(ticker);

  try {
    while (!stopRequested) {
      await condition(() => stopRequested || subscriberCount <= 0);

      if (stopRequested) break;

      await sleep("30 seconds");
      if (subscriberCount <= 0) {
        stopRequested = true;
      }
    }
  } finally {
    await stopTickerScraper(ticker);
  }
}
