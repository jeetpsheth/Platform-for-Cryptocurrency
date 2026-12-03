import { Client, Connection, WorkflowExecutionAlreadyStartedError } from "@temporalio/client";
import {
  TEMPORAL_ADDRESS,
  TEMPORAL_NAMESPACE,
  TEMPORAL_TASK_QUEUE,
  isTemporalEnabled,
  workflowIdForTicker,
} from "./config";
import { tickerSubscriptionWorkflow } from "./workflows";

class TemporalTickerLifecycle {
  private clientPromise: Promise<Client> | null = null;
  private available = isTemporalEnabled();

  public isEnabled() {
    return this.available;
  }

  public async ensureStarted(ticker: string, subscriberCount: number) {
    if (!this.available) return false;

    try {
      const client = await this.getClient();
      const workflowId = workflowIdForTicker(ticker);

      try {
        await client.workflow.start(tickerSubscriptionWorkflow, {
          taskQueue: TEMPORAL_TASK_QUEUE,
          workflowId,
          args: [ticker, subscriberCount],
        });
      } catch (error) {
        if (!(error instanceof WorkflowExecutionAlreadyStartedError)) {
          throw error;
        }
      }

      await client.workflow
        .getHandle(workflowId)
        .signal("updateSubscriberCount", subscriberCount);

      return true;
    } catch (error) {
      this.available = false;
      console.warn(
        "[Temporal] Lifecycle unavailable; falling back to in-process scraping.",
        error
      );
      return false;
    }
  }

  public async updateSubscriberCount(ticker: string, subscriberCount: number) {
    if (!this.available) return;

    try {
      await (await this.getClient())
        .workflow.getHandle(workflowIdForTicker(ticker))
        .signal("updateSubscriberCount", subscriberCount);
    } catch (error) {
      console.warn(`[Temporal] Failed to update subscriber count for ${ticker}:`, error);
    }
  }

  public async stop(ticker: string) {
    if (!this.available) return false;

    try {
      await (await this.getClient())
        .workflow.getHandle(workflowIdForTicker(ticker))
        .signal("stopTicker");
      return true;
    } catch (error) {
      console.warn(`[Temporal] Failed to stop workflow for ${ticker}:`, error);
      return false;
    }
  }

  private getClient(): Promise<Client> {
    this.clientPromise ??= Connection.connect({
      address: TEMPORAL_ADDRESS,
    }).then(
      (connection) =>
        new Client({
          connection,
          namespace: TEMPORAL_NAMESPACE,
        })
    );

    return this.clientPromise;
  }
}

export const temporalTickerLifecycle = new TemporalTickerLifecycle();
