import { NativeConnection, Worker } from "@temporalio/worker";
import * as activities from "./activities";
import {
  TEMPORAL_ADDRESS,
  TEMPORAL_NAMESPACE,
  TEMPORAL_TASK_QUEUE,
  isTemporalEnabled,
} from "./config";

export async function startTemporalWorker() {
  if (!isTemporalEnabled()) {
    console.log("[Temporal] Disabled by TEMPORAL_ENABLED=false");
    return;
  }

  try {
    const connection = await NativeConnection.connect({
      address: TEMPORAL_ADDRESS,
    });

    const worker = await Worker.create({
      connection,
      namespace: TEMPORAL_NAMESPACE,
      taskQueue: TEMPORAL_TASK_QUEUE,
      workflowsPath: require.resolve("./workflows"),
      activities,
    });

    void worker.run().catch((error) => {
      console.error("[Temporal] Worker crashed:", error);
    });

    console.log(
      `[Temporal] Worker polling ${TEMPORAL_NAMESPACE}/${TEMPORAL_TASK_QUEUE} at ${TEMPORAL_ADDRESS}`
    );
  } catch (error) {
    console.warn("[Temporal] Worker not started; scraper fallback remains available.", error);
  }
}
