import "dotenv/config";
import { startTemporalWorker } from "./temporal/worker";
import { startHttpServer } from "./http-server";

async function main() {
  console.log(`[Backend] NODE_ENV=${process.env.NODE_ENV ?? "development"}`);
  await startTemporalWorker();
  const server = startHttpServer();

  const shutdown = () => {
    console.log("[Backend] Shutting down HTTP server");
    server.close(() => process.exit(0));
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("[Backend] Failed to start:", error);
  process.exit(1);
});
